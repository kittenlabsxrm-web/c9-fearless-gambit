# FEARLESS GAMBIT (c9-fearless-gambit)

A BO5 **Hard Fearless Draft** war room, **Champion Pool Cliff** visualizer, and **0-15 minute Macro Script** synthesizer built for **Category 2: League of Legends Macro Scouting & Draft Management** of the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**.

## What Makes It Different From Single-Game Draft Simulators
- **Hard Fearless Vault across Games 1-5**: Every champion picked by either side is permanently locked out for the rest of the series (10 locked after G1, 20 after G2, 30 after G3, 40 after G4).
- **BO5 Bait & Pinch Gambit Engine**: Scores every ban/pick across immediate strength, **Pool Cliff Pinch Pressure**, **Flex Shield**, and projected **BO5 Series Leverage Delta (%)**.
- **Bait & Trade Line**: Identifies concrete cross-game trap options where letting a rival burn a top anchor early collapses their reserve pool in Games 3-5.
- **30-Second Flex Shock What-If Sandbox**: Simulate a surprise flex pick (`Aurora`, `Poppy`, `Neeko`, `Jayce`, `Gragas`, etc.) and see instant stress deltas plus top two counter responses.
- **0-15 Min Macro Script**: Connects drafted champion power curves with team scouting rates (Voidgrubs, First Drake, Rift Herald, First-Tower lane bias) into one cohesive coaching callout.
- **1-Click Coach Brief Export (`.md`)** and **`F9` Structured Telemetry Drawer (`logs/app.jsonl`)**.

## Strict Dual-Mode GRID Data Compliance
Per the official GRID Hackathon Data License, **zero raw GRID data or derived GRID files are committed to this repository or bundled into the public build (`dist/`)**:
- **Local Dev Mode (`LOCAL GRID LIVE`)**: Run `python pipeline/ingest_grid_lol.py --max-feeds 60` against your external `STL_DATA_DIR`. Output writes only to gitignored `data/grid/lol_profiles.json` and audit logs write to gitignored `logs/pipeline.jsonl`. Vite dev middleware serves it locally via `GET /__local-grid-profiles`.
- **Public Demo Mode (`SYNTHETIC DEMO`)**: When deployed publicly, the app launches seamlessly with 100% synthetic demo rosters and lets coaches import a local profile JSON client-side without uploading anything to a server.

## JetBrains Workflow Story (WebStorm + PyCharm + Junie)
- Committed `.idea/` project configuration with run configurations for `Dev Server`, `Unit Tests`, `Production Build`, and `GRID Ingest Pipeline`.
- Committed `.junie/guidelines.md` documenting strict `session_valid` filtering, dual-mode GRID isolation, and zero-em-dash rules.
- Python 3.14 stdlib (`compression.zstd`) streaming pipeline handles multi-session feed resets and records exact valid vs excluded denominators in `logs/pipeline.jsonl`.

## Local Commands & Tests
```bash
# 1. Optional: generate local gitignored GRID profiles (requires external STL_DATA_DIR)
python -m unittest pipeline/test_ingest_grid_lol.py
python pipeline/ingest_grid_lol.py --max-feeds 60

# 2. Frontend typecheck, unit tests, production build, and dev server
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

## Deployment (Cloudflare Workers Static Assets)
```bash
npm run build
npx wrangler deploy
```

## License
MIT License (see `LICENSE`). All public demo data in `src/data/syntheticTeams.ts` is synthetic.
