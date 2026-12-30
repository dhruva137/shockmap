// Run with: node --test tests/site.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULTS, hardToReplace, lost, score, topFiveCounts } from "../site/model.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const { provinces, medicines, lines } = JSON.parse(read("site/data.json"));
const byId = Object.fromEntries(medicines.map((m) => [m.id, m]));
const all = new Set(provinces);

test("official shares are the ones in the release", () => {
  const rows = read("data/official/pib_2237414_api_imports.csv").trim().split("\n").slice(1);
  assert.equal(rows.length, 90);
  assert.equal(lines.length, 90);
  const official = medicines.filter((m) => m.official);
  assert.equal(official.length, 8);
  for (const m of official) {
    const row = rows.find((r) => r.startsWith(m.hs));
    assert.ok(row.endsWith(`,${m.usd.toFixed(2)},${m.share.toFixed(2)}`), m.name);
  }
});

test("stopping every province stops China's whole share, stopping none stops nothing", () => {
  for (const m of medicines) {
    assert.ok(Math.abs(lost(m, all) - m.share / 100) < 1e-12, m.name);
    assert.equal(lost(m, new Set()), 0);
    assert.equal(score(m, new Set()), 0);
  }
});

test("a share is split evenly between two provinces", () => {
  assert.ok(Math.abs(lost(byId.amoxicillin, new Set(["Hebei"])) - 0.9592 / 2) < 1e-12);
});

test("replacement and stock values match the backend graph", () => {
  const source = read("backend/app/services/graph_service.py");
  const returns = (name) => {
    const body = source.split(`def ${name}(`)[1].split("def ")[0];
    return [...body.matchAll(/return ([\d.]+)/g)].map((x) => Number(x[1]));
  };
  const [yes, first, second] = returns("_drug_substitutability");
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12);
  near(hardToReplace({ substitute: true, tier: 1 }), 1 - yes);
  near(hardToReplace({ substitute: false, tier: 1 }), 1 - first);
  near(hardToReplace({ substitute: false, tier: 2 }), 1 - second);
  assert.deepEqual(returns("_estimate_buffer_days").slice(0, 2), [DEFAULTS.stock, DEFAULTS.stock * 2]);
});

test("more stock lowers the score and a longer wait raises it", () => {
  const m = byId.amoxicillin;
  assert.ok(score(m, all, { ...DEFAULTS, stock: 60 }) < score(m, all));
  assert.ok(score(m, all, { ...DEFAULTS, resupply: 90 }) > score(m, all));
});

test("the reruns are repeatable and always fill five places", () => {
  const counts = topFiveCounts(medicines, all);
  assert.deepEqual(counts, topFiveCounts(medicines, all));
  assert.equal(Object.values(counts).reduce((a, b) => a + b), 5000);
});
