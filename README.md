# Shockmap

India makes a large share of its own medicines, often from ingredients it buys abroad. Shockmap lets you stop shipments from China, or from one Chinese province, and see which of 20 common medicines lose their imported ingredient.

Live: https://shockmap.vercel.app

![The page with all of China stopped](site/og-image.png)

## What is real and what is not

| Part | Status |
| --- | --- |
| China's share and dollar value for 90 import lines | Official. Department of Pharmaceuticals, [PIB release 2237414](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2237414), 10 March 2026. Copied to `data/official/pib_2237414_api_imports.csv`. |
| China's 73.7% share of all bulk drug imports, 2024-25 | Official. [PIB release 2222528](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2222528), 3 February 2026. |
| Which import line belongs to which medicine (8 of the 20) | My matching, written out in `scripts/build_site_data.py`. |
| Shares for the other 12 medicines | Estimates typed in for a hackathon. No source was kept. |
| Which province makes which ingredient | Estimates, same as above. |
| Whether a medicine has a substitute, stock days, resupply time | Assumptions. The page has sliders for them. |

These are shares of imports, not of everything India uses. Losing 90% of the imports of an ingredient does not mean losing 90% of the medicine. The page is a what-if tool. It does not follow the news or predict shortages.

## How the score works

    score = imports lost x (1 - substitute) x e^(-stock days / resupply days)

This keeps the formula from the original backend (`backend/app/services/graph_service.py`) with three changes:

- Imports lost are read straight from the graph. The backend used PageRank and then divided by the highest value in each run, so scores for two provinces could not be compared.
- If two provinces make an ingredient, China's share is split between them. The backend gave the full share to both.
- The boost for being in the same graph cluster is gone, because its size was arbitrary.

Two links in the seed data had the chemistry wrong and are not used: amoxicillin from ampicillin, and penicillin G from 6-APA (6-APA is made from penicillin G).

## Run it

The site is plain HTML, CSS and JavaScript with no build step, no keys and no outside requests.

    python scripts/build_site_data.py
    python -m http.server 8000 --directory site

Then open http://localhost:8000. The first line is only needed after changing the data. To run the tests (Node 20 or newer):

    node --test tests/site.test.mjs

## The hackathon version

`backend/`, `frontend/`, `ingestion/`, `graph/` and `ml/` hold the first version, built for the Google AI Hackathon 2026 with FastAPI, networkx, Gemini, Qdrant, React and CesiumJS. It needs its own API keys and is not what the live site runs. The Cesium globe reads its token from `VITE_CESIUM_ION_TOKEN`.

Its alerts, news items, regulator notices, demo scenarios and COVID backtest are made up for the demo, even where they name real places, companies or agencies. See `backend/data/seed/README.md`. Older notes in this repository describe plans and features that were not all built, and no graph neural network was ever trained.

## Licence

MIT, see `LICENSE`. The Public Sans font is under the SIL Open Font License (`site/fonts/OFL.txt`). The import figures belong to the Government of India.
