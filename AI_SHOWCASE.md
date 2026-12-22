# AI-Powered Workflow Showcase: FEARLESS GAMBIT

Submitted for the **Best AI-Powered Workflow Story ($1,000 Bonus)** at the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**.

## 1. Honest Multi-Agent Attribution
This repository was built transparently with two AI tools working in distinct roles:

1. **Google Antigravity (Gemini)** scaffolded the BO5 Hard Fearless Draft war room, Python 3.14 streaming GRID ingestion pipeline (strictly local and gitignored per license), 2-Ply Expectimax + Empirical Bayes engine, SVG macro timeline, browser QA, and demo video pipeline.
2. **JetBrains Junie CLI (`26.12.2`, build `4327.11`)** executed an autonomous edge-case and SVG security audit using our JetBrains AI Ultimate hackathon subscription, directly loading `.junie/guidelines.md` via `--trust-project --log-prompt-usage`, spawning an internal `svg-auditor` check, hardening code, and adding regression tests.

JetBrains `.idea/` run configurations and `.junie/guidelines.md` are committed at the repository root so judges can inspect the exact guardrails Junie followed.

## 2. Live JetBrains Junie CLI Execution Evidence

- **Junie Session ID:** `session-261221-202150-dlh3`
- **Task Name:** `Harden Gambit Edge Cases and Add Tests`
- **Commit SHA:** `6da4c3c` (`Junie CLI audit: harden gambit edge cases, escape SVG text, and add tests`)
- **Diff Summary:** `3 files changed, 126 insertions(+), 10 deletions(-)`
- **Command Flags:** `junie --trust-project --skip-update-check --log-prompt-usage --output-format json`

### What Junie Audited and Fixed
- Spawned an internal `svg-auditor` inspection of `src/ui/macroTimelineSvg.ts`, catching:
  - Unescaped SVG text interpolation (XSS risk if untrusted team names or lane labels contain `<` or `>`).
  - Unicode surrogate-pair truncation when slicing long labels with emoji or multi-byte characters.
- Hardened `src/engine/gambitEngine.ts` for recommendation limits, completed-draft bait advice, empty draft states, late-series Game 5 pool exhaustion, and Flex Shock stress baselines.
- Added focused regression assertions in `tests/gambitEngine.test.ts` covering empty drafts, completed drafts, Flex Shock stress comparisons, Game 5 pool exhaustion, SVG escaping, and Unicode preservation.

### Model Usage & Cost (from Junie `--log-prompt-usage`)
| Model | Calls | Input Tokens | Cache Read | Output Tokens | Cost (USD) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `gpt-6.1-terra` | 17 | 51 | 550,154 | 9,123 | `$0.1533` |
| `gpt-6-luna` | 42 | 24,357 | 0 | 981 | `$0.0041` |
| **Total** | **59** | **24,408** | **550,154** | **10,104** | **`$0.1574`** |

## 3. Verified Quality Gates Before & After Junie
- **Vitest unit tests:** `8/8` passed before -> **`13/13` passed after** (`3` test files, including `copy-guard.test.ts`).
- **Python GRID pipeline tests (`pipeline/test_ingest_grid_lol.py`):** `3/3` passed.
- **Typecheck (`tsc --noEmit`):** exit `0`.
- **Production build (`vite build`):** exit `0` (`dist/` remains strictly `SYNTHETIC DEMO` with zero GRID data).

## 4. Key Takeaway
Running **JetBrains Junie** with committed `.junie/guidelines.md` uncovered real SVG escaping and Unicode-slicing bugs along with subtle Game 5 pool-exhaustion edges that standard happy-path browser QA did not trigger, hardening both engine correctness and UI safety for under `$0.16`.
