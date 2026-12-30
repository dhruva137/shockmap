# Seed data

Nothing in this folder has a recorded source. It was written by hand for a hackathon demo. The same goes for the copies in `data/seed` and for `data/shocks.json`.

- Estimates: `drugs.json`, `apis.json`, `dependencies.json` and the other files that describe drugs, ingredients, minerals, provinces and links. Shares, import values and patient numbers are guesses.
- Made up: alerts, live shocks, demo scenarios, regulator notices and similar event files. The events did not happen as written, many of their links do not exist, and naming a real company or agency in them is not a claim about it.
- Unchecked: `historical_disruptions.json` mixes known events with citations that were not verified.

The live site uses only `drugs.json` and `apis.json` from here, and marks what it takes as an estimate. Its official figures are in `data/official`.
