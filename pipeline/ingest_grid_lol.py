"""Streaming GRID League of Legends scouting profile pipeline (Python 3.14 stdlib).

Reads official GRID starter data from an external STL_DATA_DIR, strictly filters
to session_valid == "True", streams compressed .jsonl.zst series line-by-line,
and outputs derived local team profiles into gitignored data/grid/lol_profiles.json.

Never writes raw match event feeds into output or logs.
"""

from __future__ import annotations

import argparse
import collections
import csv
import datetime as dt
import json
import os
import pathlib
import sys
import time
from compression import zstd


DEFAULT_DATA_DIR = r"C:\Users\yefan\devpost-cloud9-jetbrains\stl-hackathon-2026-grid-starter"
REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = REPO_ROOT / "data" / "grid" / "lol_profiles.json"
PIPELINE_LOG = REPO_ROOT / "logs" / "pipeline.jsonl"

ROLES = ("TOP", "JGL", "MID", "BOT", "SUP")

# Anchor champion-to-role map for deterministic role assignment of pro rosters
CHAMPION_ROLE_HINTS: dict[str, str] = {
    "K'Sante": "TOP", "Rumble": "TOP", "Jax": "TOP", "Ambessa": "TOP", "Renekton": "TOP",
    "Gnar": "TOP", "Jayce": "TOP", "Gragas": "TOP", "Aatrox": "TOP", "Gwen": "TOP",
    "Ornn": "TOP", "Sion": "TOP", "Camille": "TOP", "Yorick": "TOP", "Mordekaiser": "TOP",
    "Vi": "JGL", "Sejuani": "JGL", "Skarner": "JGL", "Xin Zhao": "JGL", "Viego": "JGL",
    "Nocturne": "JGL", "Lee Sin": "JGL", "Nidalee": "JGL", "Zyra": "JGL", "Maokai": "JGL",
    "Wukong": "JGL", "Jarvan IV": "JGL", "Ivern": "JGL", "Brand": "JGL", "Pantheon": "JGL",
    "Azir": "MID", "Orianna": "MID", "Ahri": "MID", "Corki": "MID", "Taliyah": "MID",
    "Sylas": "MID", "Yone": "MID", "Syndra": "MID", "Akali": "MID", "Viktor": "MID",
    "Aurora": "MID", "Galio": "MID", "Hwei": "MID", "Ryze": "MID", "LeBlanc": "MID",
    "Varus": "BOT", "Kai'Sa": "BOT", "Ezreal": "BOT", "Kalista": "BOT", "Jhin": "BOT",
    "Ashe": "BOT", "Xayah": "BOT", "Caitlyn": "BOT", "Lucian": "BOT", "Zeri": "BOT",
    "Miss Fortune": "BOT", "Jinx": "BOT", "Aphelios": "BOT", "Sivir": "BOT", "Ziggs": "BOT",
    "Rell": "SUP", "Nautilus": "SUP", "Alistar": "SUP", "Rakan": "SUP", "Leona": "SUP",
    "Braum": "SUP", "Renata Glasc": "SUP", "Poppy": "SUP", "Neeko": "SUP", "Bard": "SUP",
    "Tahm Kench": "SUP", "Lulu": "SUP", "Karma": "SUP", "Milio": "SUP", "Blitzcrank": "SUP",
}


def log_event(level: str, scope: str, event: str, data: dict | None = None) -> None:
    PIPELINE_LOG.parent.mkdir(parents=True, exist_ok=True)
    record: dict = {
        "ts": dt.datetime.now(dt.timezone.utc).isoformat(),
        "level": level,
        "scope": scope,
        "event": event,
    }
    if data:
        record["data"] = data
    with PIPELINE_LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record) + "\n")


def parse_tower_lane(target_id: str) -> str | None:
    low = (target_id or "").lower()
    if "-top-" in low or low.endswith("-top"):
        return "TOP"
    if "-mid-" in low or low.endswith("-mid"):
        return "MID"
    if "-bot-" in low or low.endswith("-bot"):
        return "BOT"
    return None


def infer_player_role(champ_counts: dict[str, int]) -> str:
    scores = collections.Counter()
    for champ, games in champ_counts.items():
        hint = CHAMPION_ROLE_HINTS.get(champ)
        if hint:
            scores[hint] += games
    if not scores:
        return "MID"
    return scores.most_common(1)[0][0]


def assign_five_roles(players: list[dict]) -> list[dict]:
    """Assign each of the top 5 active players uniquely to TOP/JGL/MID/BOT/SUP."""
    assigned: dict[str, dict] = {}
    unassigned: list[dict] = []

    for player in players:
        scores = {r: 0 for r in ROLES}
        for entry in player["championPool"]:
            hint = CHAMPION_ROLE_HINTS.get(entry["champion"])
            if hint:
                scores[hint] += entry["games"]
        player["_role_scores"] = scores

    # Greedy best-score assignment across remaining roles
    remaining_roles = set(ROLES)
    remaining_players = list(players[:5])
    while remaining_roles and remaining_players:
        best = None
        for p in remaining_players:
            for r in remaining_roles:
                score = p["_role_scores"][r]
                cand = (score, p["gamesPlayed"], r, p)
                if best is None or cand[:2] > best[:2]:
                    best = cand
        if best is None:
            break
        _, _, role, winner = best
        winner["role"] = role
        assigned[role] = winner
        remaining_roles.remove(role)
        remaining_players.remove(winner)

    for p in remaining_players:
        unassigned.append(p)

    out: list[dict] = []
    for role in ROLES:
        if role in assigned:
            entry = assigned[role]
            entry.pop("_role_scores", None)
            out.append(entry)
    return out


def aggregate_metadata(
    games_rows: list[dict],
    rosters_rows: list[dict],
    top_teams: int = 16,
    must_include: tuple[str, ...] = ("Cloud9 Kia",),
) -> tuple[list[dict], dict]:
    valid_games: dict[str, dict] = {}
    excluded_invalid_games = 0
    total_lol_games = 0

    team_meta: dict[str, dict] = {}

    def ensure_team(team_id: str, team_name: str) -> dict:
        if team_id not in team_meta:
            team_meta[team_id] = {
                "id": team_id,
                "name": team_name,
                "games": 0,
                "wins": 0,
                "blue_games": 0,
                "blue_wins": 0,
                "red_games": 0,
                "red_wins": 0,
                "latest_at": "",
                "players": {},
                "bans": collections.Counter(),
                "voidgrubs": 0,
                "voidgrub_opps": 0,
                "drakes": 0,
                "drake_opps": 0,
                "heralds": 0,
                "herald_opps": 0,
                "tower_lanes": collections.Counter(),
                "feeds_scanned": 0,
            }
        return team_meta[team_id]

    for row in games_rows:
        if row.get("title") != "lol":
            continue
        total_lol_games += 1
        if str(row.get("session_valid", "")).strip().lower() != "true":
            excluded_invalid_games += 1
            continue
        game_id = row.get("game_id", "")
        if not game_id:
            continue
        valid_games[game_id] = row

        winner_id = row.get("winner_team_id", "")
        started_at = row.get("started_at", "")
        for side_prefix in ("team1", "team2"):
            tid = row.get(f"{side_prefix}_id", "")
            tname = row.get(f"{side_prefix}_name", "")
            side = (row.get(f"{side_prefix}_side", "") or "").lower()
            if not tid:
                continue
            tm = ensure_team(tid, tname)
            tm["games"] += 1
            if started_at > tm["latest_at"]:
                tm["latest_at"] = started_at
                tm["name"] = tname
            won = tid == winner_id
            if won:
                tm["wins"] += 1
            if side == "blue":
                tm["blue_games"] += 1
                if won:
                    tm["blue_wins"] += 1
            elif side == "red":
                tm["red_games"] += 1
                if won:
                    tm["red_wins"] += 1

    # Aggregate player champion pools strictly on valid games
    roster_rows_used = 0
    for row in rosters_rows:
        if row.get("title") != "lol":
            continue
        game_id = row.get("game_id", "")
        g = valid_games.get(game_id)
        if not g:
            continue
        tid = row.get("team_id", "")
        pid = row.get("player_id", "")
        pname = row.get("player_name", "")
        cname = row.get("character_name", "")
        if not tid or not pid or not cname or tid not in team_meta:
            continue
        roster_rows_used += 1
        tm = team_meta[tid]
        players = tm["players"]
        if pid not in players:
            players[pid] = {
                "id": pid,
                "name": pname,
                "games": 0,
                "wins": 0,
                "last_seen": "",
                "champs": collections.Counter(),
                "champ_wins": collections.Counter(),
            }
        p = players[pid]
        p["games"] += 1
        p["champs"][cname] += 1
        won = tid == g.get("winner_team_id", "")
        if won:
            p["wins"] += 1
            p["champ_wins"][cname] += 1
        if g.get("started_at", "") >= p["last_seen"]:
            p["last_seen"] = g.get("started_at", "")
            p["name"] = pname

    # Choose top teams (always retaining must_include teams such as Cloud9 Kia)
    all_teams = sorted(team_meta.values(), key=lambda t: t["games"], reverse=True)
    selected_ids: set[str] = set()
    selected: list[dict] = []
    for t in all_teams:
        if t["name"] in must_include and t["id"] not in selected_ids:
            selected.append(t)
            selected_ids.add(t["id"])
    for t in all_teams:
        if len(selected) >= top_teams:
            break
        if t["id"] not in selected_ids and t["games"] >= 10:
            selected.append(t)
            selected_ids.add(t["id"])

    stats = {
        "totalLolGamesInMeta": total_lol_games,
        "validLolGames": len(valid_games),
        "excludedInvalidGames": excluded_invalid_games,
        "rosterRowsAggregated": roster_rows_used,
        "totalTeamsFound": len(team_meta),
        "selectedTeams": len(selected),
    }
    return selected, stats


def stream_feed_metrics(
    data_dir: pathlib.Path,
    series_rows: list[dict],
    selected_teams: list[dict],
    max_feeds: int,
) -> dict:
    team_by_id = {t["id"]: t for t in selected_teams}
    team_names = {t["name"] for t in selected_teams}

    # Prioritize Cloud9 Kia series first, then most recent series matching selected teams
    matching_series: list[dict] = []
    for row in series_rows:
        teams_field = row.get("teams", "")
        parts = [p.split("(")[0].strip() for p in teams_field.replace(" vs ", "|").split("|")]
        if any(p in team_names for p in parts):
            matching_series.append(row)

    def sort_key(row: dict) -> tuple[int, str]:
        has_c9 = 1 if "Cloud9 Kia" in row.get("teams", "") else 0
        return (has_c9, row.get("scheduled_start", ""))

    matching_series.sort(key=sort_key, reverse=True)
    if max_feeds > 0:
        to_scan = matching_series[:max_feeds]
    else:
        to_scan = matching_series

    scanned = 0
    errors = 0
    multi_session_resets = 0
    events_seen = 0

    for row in to_scan:
        rel = row.get("file", "")
        if not rel:
            continue
        feed_path = data_dir / rel
        if not feed_path.exists():
            continue
        series_teams_seen: set[str] = set()
        series_first_tower_recorded = False
        series_voidgrubs: dict[str, int] = collections.Counter()
        series_drakes: dict[str, int] = collections.Counter()
        series_heralds: dict[str, int] = collections.Counter()
        last_seq = 0
        try:
            with zstd.open(feed_path, "rt", encoding="utf-8") as f:
                for line in f:
                    if not line.strip():
                        continue
                    env = json.loads(line)
                    seq = int(env.get("sequenceNumber", 0) or 0)
                    if seq == 1 and last_seq > 1:
                        multi_session_resets += 1
                    last_seq = seq
                    for ev in env.get("events", []):
                        events_seen += 1
                        etype = ev.get("type", "")
                        if etype == "series-started-game":
                            series_first_tower_recorded = False
                            continue
                        if etype == "team-banned-character":
                            actor = ev.get("actor") or {}
                            tid = str(actor.get("id", ""))
                            cname = str(((ev.get("target") or {}).get("state") or {}).get("name", ""))
                            if tid in team_by_id and cname:
                                team_by_id[tid]["bans"][cname] += 1
                                series_teams_seen.add(tid)
                        elif etype == "player-completed-slayVoidGrub":
                            tid = str(((ev.get("actor") or {}).get("state") or {}).get("teamId", ""))
                            if tid:
                                series_voidgrubs[tid] += 1
                                series_teams_seen.add(tid)
                        elif etype == "player-completed-slayRiftHerald":
                            tid = str(((ev.get("actor") or {}).get("state") or {}).get("teamId", ""))
                            if tid:
                                series_heralds[tid] += 1
                                series_teams_seen.add(tid)
                        elif etype.startswith("player-completed-slay") and etype.endswith("Drake"):
                            tid = str(((ev.get("actor") or {}).get("state") or {}).get("teamId", ""))
                            if tid:
                                series_drakes[tid] += 1
                                series_teams_seen.add(tid)
                        elif etype == "player-destroyed-tower" and not series_first_tower_recorded:
                            tid = str(((ev.get("actor") or {}).get("state") or {}).get("teamId", ""))
                            lane = parse_tower_lane(str((ev.get("target") or {}).get("id", "")))
                            if lane:
                                series_first_tower_recorded = True
                                if tid in team_by_id:
                                    team_by_id[tid]["tower_lanes"][lane] += 1
                                    series_teams_seen.add(tid)
            scanned += 1
            total_vg = sum(series_voidgrubs.values())
            total_dr = sum(series_drakes.values())
            total_hr = sum(series_heralds.values())
            for tid in series_teams_seen:
                if tid in team_by_id:
                    tm = team_by_id[tid]
                    tm["feeds_scanned"] += 1
                    tm["voidgrubs"] += series_voidgrubs.get(tid, 0)
                    tm["voidgrub_opps"] += total_vg
                    tm["drakes"] += series_drakes.get(tid, 0)
                    tm["drake_opps"] += total_dr
                    tm["heralds"] += series_heralds.get(tid, 0)
                    tm["herald_opps"] += total_hr
        except Exception as exc:
            errors += 1
            log_event("warn", "stream", "feed_read_error", {"seriesId": row.get("series_id"), "error": str(exc)})

    return {
        "feedsAvailableForSelected": len(matching_series),
        "feedsScanned": scanned,
        "feedErrors": errors,
        "multiSessionResets": multi_session_resets,
        "eventsStreamed": events_seen,
    }


def format_team_output(tm: dict) -> dict:
    # Sort players by recency then total games to capture current active core 5
    raw_players = sorted(
        tm["players"].values(),
        key=lambda p: (p["games"], p["last_seen"]),
        reverse=True,
    )
    formatted_players: list[dict] = []
    for p in raw_players[:5]:
        top_champs = p["champs"].most_common(12)
        pool = []
        for cname, cgames in top_champs:
            cwins = p["champ_wins"].get(cname, 0)
            pool.append({
                "champion": cname,
                "games": cgames,
                "winRate": round(cwins / cgames, 3) if cgames > 0 else 0.5,
            })
        formatted_players.append({
            "id": p["id"],
            "name": p["name"],
            "role": infer_player_role(dict(p["champs"])),
            "gamesPlayed": p["games"],
            "championPool": pool,
        })

    assigned_players = assign_five_roles(formatted_players)

    def safe_rate(num: int, den: int, fallback: float) -> float:
        return round(num / den, 3) if den > 0 else fallback

    tower_total = sum(tm["tower_lanes"].values())
    if tower_total > 0:
        tower_bias = {
            "TOP": round(tm["tower_lanes"].get("TOP", 0) / tower_total, 3),
            "MID": round(tm["tower_lanes"].get("MID", 0) / tower_total, 3),
            "BOT": round(tm["tower_lanes"].get("BOT", 0) / tower_total, 3),
        }
    else:
        tower_bias = {"TOP": 0.34, "MID": 0.28, "BOT": 0.38}

    return {
        "id": tm["id"],
        "name": tm["name"],
        "region": "PRO",
        "source": "LOCAL_GRID",
        "games": tm["games"],
        "winRate": safe_rate(tm["wins"], tm["games"], 0.5),
        "blueWinRate": safe_rate(tm["blue_wins"], tm["blue_games"], 0.52),
        "redWinRate": safe_rate(tm["red_wins"], tm["red_games"], 0.48),
        "macro": {
            "voidgrubRate": safe_rate(tm["voidgrubs"], tm["voidgrub_opps"], 0.5),
            "drakeRate": safe_rate(tm["drakes"], tm["drake_opps"], 0.5),
            "heraldRate": safe_rate(tm["heralds"], tm["herald_opps"], 0.5),
            "firstTowerBias": tower_bias,
            "feedsSampled": tm["feeds_scanned"],
        },
        "priorityBans": [name for name, _ in tm["bans"].most_common(6)],
        "players": assigned_players,
    }


def main() -> int:
    t0 = time.perf_counter()
    parser = argparse.ArgumentParser(description="Ingest local GRID LoL data into gitignored team profiles.")
    parser.add_argument("--data-dir", default=os.environ.get("STL_DATA_DIR", DEFAULT_DATA_DIR))
    parser.add_argument("--output", default=str(DEFAULT_OUTPUT))
    parser.add_argument("--max-feeds", type=int, default=60)
    parser.add_argument("--top-teams", type=int, default=16)
    args = parser.parse_args()

    data_dir = pathlib.Path(args.data_dir)
    out_path = pathlib.Path(args.output)
    log_event("info", "ingest", "started", {"dataDir": str(data_dir), "maxFeeds": args.max_feeds, "topTeams": args.top_teams})

    games_csv = data_dir / "meta" / "games.csv"
    rosters_csv = data_dir / "meta" / "rosters.csv"
    series_csv = data_dir / "lol" / "series.csv"

    for req in (games_csv, rosters_csv, series_csv):
        if not req.exists():
            log_event("error", "ingest", "missing_file", {"path": str(req)})
            print(f"ERROR: Missing required file: {req}", file=sys.stderr)
            return 1

    with games_csv.open("r", encoding="utf-8-sig", newline="") as f:
        games_rows = list(csv.DictReader(f))
    with rosters_csv.open("r", encoding="utf-8-sig", newline="") as f:
        rosters_rows = list(csv.DictReader(f))
    with series_csv.open("r", encoding="utf-8-sig", newline="") as f:
        series_rows = list(csv.DictReader(f))

    selected_teams, meta_stats = aggregate_metadata(games_rows, rosters_rows, top_teams=args.top_teams)
    log_event("info", "ingest", "meta_aggregated", meta_stats)

    stream_stats = stream_feed_metrics(data_dir, series_rows, selected_teams, args.max_feeds)
    log_event("info", "ingest", "feeds_streamed", stream_stats)

    teams_out = [format_team_output(tm) for tm in selected_teams]
    bundle = {
        "source": "LOCAL_GRID",
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "note": "Locally derived summary only. Never commit or publish this file.",
        "corpusStats": {**meta_stats, **stream_stats},
        "teams": teams_out,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(bundle, indent=2), encoding="utf-8")

    duration_ms = round((time.perf_counter() - t0) * 1000, 1)
    summary = {
        "output": str(out_path),
        "teams": len(teams_out),
        "durationMs": duration_ms,
        "hasCloud9Kia": any(t["name"] == "Cloud9 Kia" for t in teams_out),
    }
    log_event("info", "ingest", "completed", summary)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
