# FEARLESS GAMBIT (c9-fearless-gambit) - Junie Engineering Guidelines

## Architecture
- `pipeline/ingest_grid_lol.py`: Python 3.14 stdlib (`compression.zstd`) streaming GRID LoL ingestion script. Reads external `STL_DATA_DIR`, filters strictly to `session_valid == "True"`, writes local derived profiles to gitignored `data/grid/lol_profiles.json` and audit logs to `logs/pipeline.jsonl`.
- `src/engine/champions.ts`: Curated catalog of pro League of Legends champions with flex roles, archetypes, power curves, synergies, and counters plus fallback synthesis for unseen GRID names.
- `src/engine/draftState.ts`: Authentic 20-step draft state machine with Hard Fearless Vault lockouts across Bo3/Bo5 series, undo, side swap, and instant AI game completion.
- `src/engine/poolCliff.ts`: 5-role champion pool stress and cliff detector (`SAFE | WARNING | CLIFF`).
- `src/engine/gambitEngine.ts`: Cross-game Bait & Pinch leverage recommender, Bait & Trade advisor, and 30-second Flex Shock what-if simulator.
- `src/engine/macroScript.ts`: 0-15 minute macro script synthesizer merging team scouting stats with drafted champion power curves.
- `src/data/syntheticTeams.ts`: Clearly labeled synthetic demo profiles shipped in the public bundle (zero GRID redistribution).
- `src/data/profileLoader.ts`: Loads local GRID profiles via dev-only `GET /__local-grid-profiles` when present, else falls back to synthetic demo or client-side JSON import.
- `src/ui/warRoomApp.ts`: Broadcast-style coaching war room UI with F9 structured debug telemetry drawer.

## Hard Rules
1. **GRID License Compliance**: NEVER commit `data/grid/`, `*.zst`, `*_grid.jsonl*`, or any raw GRID rows into Git or `src/`.
2. **Zero Em-Dashes**: Never use `\u2014` in English copy, UI strings, README, or docs. Use `:`, `-`, or `.` instead.
3. **Exact Denominators**: Always report valid vs excluded `session_valid` counts in `logs/pipeline.jsonl`.
4. **Dual-Mode Public Safety**: Public `dist/` must run seamlessly without any backend or bundled GRID data.

## Verification Commands
```bash
python -m unittest pipeline/test_ingest_grid_lol.py
npm run typecheck
npm test
npm run build
```
