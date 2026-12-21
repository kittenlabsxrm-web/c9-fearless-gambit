import unittest

from pipeline.ingest_grid_lol import (
    aggregate_metadata,
    assign_five_roles,
    parse_tower_lane,
)


class TestIngestGridLol(unittest.TestCase):
    def test_parse_tower_lane(self) -> None:
        self.assertEqual(parse_tower_lane("blue-turret-top-1"), "TOP")
        self.assertEqual(parse_tower_lane("red-turret-mid-2"), "MID")
        self.assertEqual(parse_tower_lane("blue-turret-bot-1"), "BOT")
        self.assertIsNone(parse_tower_lane("blue-nexus-1"))

    def test_excludes_invalid_sessions(self) -> None:
        games = [
            {
                "title": "lol",
                "game_id": "g1",
                "session_valid": "True",
                "winner_team_id": "t1",
                "started_at": "2026-01-10T00:00:00Z",
                "team1_id": "t1",
                "team1_name": "Cloud9 Kia",
                "team1_side": "blue",
                "team2_id": "t2",
                "team2_name": "Rival",
                "team2_side": "red",
            },
            {
                "title": "lol",
                "game_id": "g_bad",
                "session_valid": "False",
                "winner_team_id": "t2",
                "started_at": "2026-01-11T00:00:00Z",
                "team1_id": "t1",
                "team1_name": "Cloud9 Kia",
                "team1_side": "red",
                "team2_id": "t2",
                "team2_name": "Rival",
                "team2_side": "blue",
            },
        ]
        rosters = [
            {
                "title": "lol",
                "game_id": "g1",
                "team_id": "t1",
                "player_id": "p1",
                "player_name": "TopGuy",
                "character_name": "K'Sante",
            },
            {
                "title": "lol",
                "game_id": "g_bad",
                "team_id": "t1",
                "player_id": "p1",
                "player_name": "TopGuy",
                "character_name": "Rumble",
            },
        ]
        selected, stats = aggregate_metadata(games, rosters, top_teams=5, must_include=("Cloud9 Kia",))
        self.assertEqual(stats["validLolGames"], 1)
        self.assertEqual(stats["excludedInvalidGames"], 1)
        self.assertEqual(stats["rosterRowsAggregated"], 1)
        self.assertEqual(len(selected), 1)
        self.assertEqual(selected[0]["wins"], 1)
        self.assertEqual(selected[0]["games"], 1)
        self.assertNotIn("Rumble", selected[0]["players"]["p1"]["champs"])

    def test_assign_five_unique_roles(self) -> None:
        players = [
            {"id": "1", "name": "A", "gamesPlayed": 10, "championPool": [{"champion": "K'Sante", "games": 8}]},
            {"id": "2", "name": "B", "gamesPlayed": 10, "championPool": [{"champion": "Vi", "games": 7}]},
            {"id": "3", "name": "C", "gamesPlayed": 10, "championPool": [{"champion": "Azir", "games": 9}]},
            {"id": "4", "name": "D", "gamesPlayed": 10, "championPool": [{"champion": "Varus", "games": 6}]},
            {"id": "5", "name": "E", "gamesPlayed": 10, "championPool": [{"champion": "Rell", "games": 7}]},
        ]
        assigned = assign_five_roles(players)
        self.assertEqual({p["role"] for p in assigned}, {"TOP", "JGL", "MID", "BOT", "SUP"})


if __name__ == "__main__":
    unittest.main()
