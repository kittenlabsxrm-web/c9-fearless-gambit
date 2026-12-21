# Debug Logging Convention

All runtime, pipeline, and build logs stay local inside `logs/` (gitignored) and are never committed to Git.

## Standard Files
- `logs/app.jsonl` - Structured application/UI runtime events (JSON Lines).
- `logs/pipeline.jsonl` - Data ingestion, parsing, and validation events (JSON Lines).
- `logs/build.log` - Build, test, and local verification stdout/stderr output.

## Recommended JSONL Event Shape
```json
{"ts":"2026-12-20T23:59:00.000Z","level":"info","scope":"parser","event":"series_loaded","data":{"seriesId":"0000000","durationMs":42}}
```

## Rules
1. Never log raw GRID match event payloads or secret tokens/license codes.
2. Log exact denominators, skipped/malformed record counts, and timing metrics for easy debugging.
3. Workspace-level audit logs live in `../_logs/` (outside all git repositories).