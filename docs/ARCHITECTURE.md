# Architecture Overview: FEARLESS GAMBIT

## Data Boundary & Pipeline
- `pipeline/ingest_grid_lol.py` streams `.jsonl.zst` series files using Python 3.14 stdlib `compression.zstd`.
- Enforces `session_valid == "True"` before aggregating games, blue/red win rates, and player champion pools.
- Tracks feed session restarts (`sequenceNumber == 1` after `> 1`).
- Writes compact derived team profiles strictly to gitignored `data/grid/lol_profiles.json` and structured audit logs to `logs/pipeline.jsonl`.

## Pure TypeScript Draft & Gambit Engine
- `src/engine/champions.ts`: Curated catalog with flex roles, power curves, synergies, and counters plus deterministic fallback for unseen champion names.
- `src/engine/draftState.ts`: 20-step authentic draft state machine with Hard Fearless Vault lockouts, undo, side swap, and multi-game switching.
- `src/engine/poolCliff.ts`: 5-role comfort depletion tracker (`SAFE`, `WARNING`, `CLIFF`).
- `src/engine/gambitEngine.ts`: Transparent scoring across immediate value, Pool Cliff pinch pressure, flex ambiguity, Bait & Trade options, and 30s Flex Shock simulation.
- `src/engine/macroScript.ts`: Merges team scouting objective rates with current drafted power curves into a 0-15 minute game plan.

## Observability
- `logs/pipeline.jsonl`: Python ingestion denominators, valid/excluded game counts, feed errors, and timings.
- `logs/app.jsonl`: Live browser telemetry posted via dev-only `POST /__devlog`, inspectable anytime via `F9`.
