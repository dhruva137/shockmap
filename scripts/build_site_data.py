"""Build site/data.json from the project's seed files and the official import table.

Standard library only:  python scripts/build_site_data.py

What is official: China's share and dollar value for each import line, from the
Department of Pharmaceuticals (data/official).
What is an estimate: the shares and provinces in backend/data/seed. They were
typed in for a 2026 hackathon and no source was kept for them.
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "backend" / "data" / "seed"
OFFICIAL = ROOT / "data" / "official" / "pib_2237414_api_imports.csv"
OUT = ROOT / "site" / "data.json"

# Medicine -> (import line, starting material or None, how the line leads to the medicine).
# Only links that are ordinary, well documented chemistry are listed.
OFFICIAL_LINE = {
    "gentamicin": ("29419040", None, "the drug itself"),
    "ciprofloxacin": ("29419030", None, "the drug itself"),
    "metformin": ("29262000", "dicyandiamide", "reacted with dimethylamine to make metformin"),
    "azithromycin": ("29415000", "erythromycin", "azithromycin is made from it"),
    "aspirin": ("29182110", "salicylic acid", "treated with acetic anhydride to make aspirin"),
    "amoxicillin": ("29411050", "6-APA", "the core that amoxicillin is built on"),
    "penicillin_g": ("29411010", None, "the drug itself, listed with other penicillins"),
    "ibuprofen": ("29420012", None, "the drug itself"),
}

# The two estimated ingredients that are a starting material, not the drug itself.
STARTING_MATERIAL = {"para_aminophenol": "para-aminophenol", "7_aca": "7-ACA"}

# Products now made in India under the government's incentive scheme, from
# Annexure II of the same release, matched to the medicines here.
MADE_IN_INDIA = {
    "paracetamol": "para-aminophenol", "aspirin": "aspirin", "diclofenac": "diclofenac sodium",
    "losartan": "losartan", "atorvastatin": "atorvastatin", "levofloxacin": "levofloxacin",
    "penicillin_g": "penicillin G",
}


def seed(name):
    return json.loads((SEED / name).read_text(encoding="utf-8"))


def official_lines():
    with OFFICIAL.open(encoding="utf-8", newline="") as f:
        return [{
            "hs": r["hs_code"],
            "name": r["description"],
            "usd24": float(r["china_usd_mn_2023_24"]), "share24": float(r["china_share_pct_2023_24"]),
            "usd25": float(r["china_usd_mn_2024_25"]), "share25": float(r["china_share_pct_2024_25"]),
        } for r in csv.DictReader(f)]


def main():
    lines = official_lines()
    by_code = {line["hs"]: line for line in lines}
    apis = {a["id"]: a for a in seed("apis.json")}

    medicines = []
    for drug in seed("drugs.json"):
        # The first listed ingredient is the main one. The seed graph also ties
        # amoxicillin to ampicillin and penicillin G to 6-APA. Both are wrong
        # (6-APA is made from penicillin G), so those two links are not used.
        api = apis["penicillin_g_potassium" if drug["id"] == "penicillin_g" else drug["primary_apis"][0]]
        entry = {
            "id": drug["id"], "name": drug["name"], "use": drug["therapeutic_class"],
            "provinces": api["primary_provinces"],
            # Same two inputs the backend graph gives each drug (graph_service.py).
            "substitute": drug["has_substitute"],
            "tier": 1 if drug["nlem_tier"] == "TIER_1" else 2,
            "madeInIndia": MADE_IN_INDIA.get(drug["id"]),
        }
        if drug["id"] in OFFICIAL_LINE:
            code, name, how = OFFICIAL_LINE[drug["id"]]
            line = by_code[code]
            entry.update(official=True, madeFrom=name, how=how, hs=code,
                         share=line["share25"], before=line["share24"], usd=line["usd25"])
        else:
            entry.update(official=False, madeFrom=STARTING_MATERIAL.get(api["id"]), share=round(api["china_share"] * 100))
        medicines.append(entry)

    medicines.sort(key=lambda m: (not m["official"], -m["share"], m["name"]))
    provinces = sorted({p for m in medicines for p in m["provinces"]},
                       key=lambda p: -sum(p in m["provinces"] for m in medicines))
    data = {"provinces": provinces, "medicines": medicines, "lines": lines}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for m in medicines:
        print(f'{m["name"]:15}{m["madeFrom"] or "itself":32}{m["share"]:>7} {"official" if m["official"] else "estimate"}  {m["provinces"]}')
    print(f"{len(lines)} official lines, {OUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
