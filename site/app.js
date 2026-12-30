import { DEFAULTS, lost, score, topFiveCounts } from "./model.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const percent = (x) => (x > 0 && x < 1 ? `${(100 * x).toFixed(1)}%` : `${Math.round(100 * x)}%`);

const { provinces, medicines, lines } = await (await fetch("data.json")).json();
const stopped = new Set(provinces);
const settings = { ...DEFAULTS };
const rows = new Map();

// A strip of ten tablets. `x` turns a share into a position across them, so a
// share of 95% ends halfway through the tenth tablet.
const PITCH = 30, SIZE = 22;
const x = (share) => {
  const n = Math.min(9, Math.floor(share * 10));
  return 4 + n * PITCH + (share * 10 - n) * SIZE;
};
function strip(id, share) {
  const tablets = (cls) => Array.from({ length: 10 }, (_, i) =>
    `<circle class="${cls}" cx="${4 + i * PITCH + SIZE / 2}" cy="15" r="${cls === "hole" ? SIZE / 2 - 1 : SIZE / 2}"/>`).join("");
  return `<svg class="strip" viewBox="0 0 300 30" aria-hidden="true">
    <clipPath id="cn-${id}"><rect class="cut" height="30" width="${x(share)}"/></clipPath>
    <clipPath id="out-${id}"><rect class="cut" height="30" width="0"/></clipPath>
    <rect class="foil" width="300" height="30" rx="3"/>${tablets("ot")}
    <g clip-path="url(#cn-${id})">${tablets("cn")}</g>
    <g clip-path="url(#out-${id})"><rect class="foil" width="300" height="30" rx="3"/>${tablets("hole")}</g></svg>`;
}

function detail(m) {
  const text = [];
  if (m.official) {
    const name = m.madeFrom ?? m.name;
    text.push(`${name[0].toUpperCase()}${name.slice(1)}: ${m.how}.`);
    text.push(`India bought US$${m.usd} million of it from China in 2024-25, ${m.share}% of its imports. The year before it was ${m.before}%. Import code ${m.hs}.`);
  } else {
    text.push(`China's share of ${m.share}% is an estimate with no source.`);
  }
  text.push(`Estimated to come from ${m.provinces.join(" and ")}.`);
  if (m.madeInIndia) text.push(`India now also makes ${m.madeInIndia} under a government incentive scheme.`);
  return text.join(" ");
}

for (const p of provinces) {
  const count = medicines.filter((m) => m.provinces.includes(p)).length;
  const button = el("button", { type: "button", id: `p-${p}` }, p, el("span", {}, `${count} medicines`));
  button.onclick = () => { stopped.has(p) ? stopped.delete(p) : stopped.add(p); update(); };
  $("provinces").append(button);
}
$("all").onclick = () => { provinces.forEach((p) => stopped.add(p)); update(); };
$("none").onclick = () => { stopped.clear(); update(); };

for (const m of medicines) {
  const button = el("button", { type: "button", className: "row" });
  button.innerHTML = `<b></b><span class="from"></span>${strip(m.id, m.share / 100)}<span class="num"></span><span class="more"></span>`;
  button.querySelector("b").textContent = m.name;
  button.querySelector(".from").textContent = m.madeFrom ? `from ${m.madeFrom}` : "imported as the drug itself";
  const more = el("p", { className: "detail", id: `d-${m.id}`, hidden: true, textContent: detail(m) });
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", more.id);
  button.onclick = () => {
    more.hidden = !more.hidden;
    button.setAttribute("aria-expanded", String(!more.hidden));
    drawLinks();
  };
  const look = (on) => () => document.querySelectorAll(`#links [data-m="${m.id}"]`).forEach((p) => p.classList.toggle("look", on));
  button.onmouseenter = button.onfocus = look(true);
  button.onmouseleave = button.onblur = look(false);
  const item = el("li", {}, button, more);
  rows.set(m.id, { item, button });
}

function drawLinks() {
  const svg = $("links"), box = svg.getBoundingClientRect();
  if (!box.width) return;
  svg.innerHTML = medicines.flatMap((m) => m.provinces.map((p) => {
    const a = $(`p-${p}`).getBoundingClientRect(), b = rows.get(m.id).button.getBoundingClientRect();
    const y1 = a.top + a.height / 2 - box.top, y2 = b.top + b.height / 2 - box.top, w = box.width - 6;
    return `<path data-m="${m.id}" class="${stopped.has(p) ? "on" : ""}" d="M0 ${y1}C${w / 2} ${y1} ${w / 2} ${y2} ${w} ${y2}"/>`;
  })).join("");
}

function summary(ranked) {
  if (!stopped.size) return "Nothing is stopped. Press a province, or stop all of China.";
  const names = [...stopped], count = (least) => ranked.filter((m) => lost(m, stopped) > least).length;
  if (names.length === provinces.length) {
    const top = ranked.find((m) => m.official);
    return `With all of China stopped, ${count(0.5)} of these ${medicines.length} medicines lose more than half of their imported ingredient. ${top.name} loses the most among the official figures: ${percent(lost(top, stopped))}.`;
  }
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `With ${who} stopped, ${count(0)} of these ${medicines.length} medicines lose some or all of their Chinese supply. ${ranked[0].name} loses the most: an estimated ${percent(lost(ranked[0], stopped))} of its imports.`;
}

function update() {
  for (const p of provinces) $(`p-${p}`).setAttribute("aria-pressed", String(stopped.has(p)));
  const ranked = [...medicines].sort((a, b) => lost(b, stopped) - lost(a, stopped) || b.share - a.share);
  const focused = document.activeElement;
  for (const m of ranked) {
    const { button } = rows.get(m.id), part = lost(m, stopped);
    button.querySelector(".num").textContent = percent(part);
    button.setAttribute("aria-label", `${m.name}, ${button.querySelector(".from").textContent}: ${percent(part)} of imports lost`);
    button.querySelector(`#out-${m.id} rect`).setAttribute("width", part ? x(part) : 0);
  }
  for (const list of ["official", "estimates"]) {
    const items = ranked.filter((m) => m.official === (list === "official")).map((m) => rows.get(m.id).item);
    // Moving a row cancels its animation, so only move rows when the order changes.
    if (items.some((item, i) => $(list).children[i] !== item)) $(list).append(...items);
  }
  if (focused !== document.activeElement) focused.focus({ preventScroll: true });
  $("official-title").textContent = stopped.size && stopped.size < provinces.length
    ? "China's share is official, the split between provinces is an estimate"
    : "Official import shares, 2024-25";
  $("summary").textContent = summary(ranked);
  drawLinks();
  updateScores();
}

function updateScores() {
  $("stock-out").textContent = `${settings.stock} days`;
  $("resupply-out").textContent = `${settings.resupply} days`;
  $("substitute-out").textContent = `${Math.round(settings.substitute * 100)}%`;
  const counts = topFiveCounts(medicines, stopped, settings);
  const ranked = medicines.map((m) => [m, score(m, stopped, settings)]).sort((a, b) => b[1] - a[1]);
  $("scores").tBodies[0].replaceChildren(...ranked.map(([m, value]) => {
    const bar = el("td", { className: "bar" }, el("span"), value.toFixed(1));
    bar.firstChild.style.width = `${value * 1.3}px`;
    return el("tr", {},
      el("th", { scope: "row" }, m.name),
      el("td", {}, percent(lost(m, stopped)), ...(m.official ? [] : [el("small", {}, " estimate")])),
      el("td", { className: "wide" }, m.substitute ? "yes" : "no"),
      el("td", { className: "wide" }, `${m.tier === 1 ? settings.stock : settings.stock * 2} days`),
      bar,
      el("td", {}, counts[m.id].toLocaleString("en-IN")));
  }));
}

for (const [id, scale] of [["stock", 1], ["resupply", 1], ["substitute", 100]]) {
  $(id).value = settings[id] * scale;
  $(id).oninput = () => { settings[id] = $(id).value / scale; updateScores(); };
}

function updateTable() {
  const words = $("find").value.trim().toLowerCase(), order = $("order").value;
  const value = (l) => (order === "rise" ? l.share25 - l.share24 : l[order]);
  const shown = lines.filter((l) => `${l.name} ${l.hs}`.toLowerCase().includes(words)).sort((a, b) => value(b) - value(a));
  $("count").textContent = shown.length ? `${shown.length} of ${lines.length} lines` : "No line has that name or code. The release uses its own spellings, such as Erthromycin.";
  $("table").tBodies[0].replaceChildren(...shown.map((l) => el("tr", {},
    el("th", { scope: "row" }, l.name), el("td", { className: "wide" }, l.hs), el("td", {}, l.usd25.toFixed(2)),
    el("td", { className: "wide" }, `${l.share24.toFixed(1)}%`), el("td", {}, `${l.share25.toFixed(1)}%`))));
}
$("find").oninput = $("order").onchange = updateTable;

update();
updateTable();
new ResizeObserver(drawLinks).observe($("tool"));
document.fonts.ready.then(drawLinks);
