# Kya Dekhu

A private app for tracking movies and TV and recommending them to friends.

Status: M1 to M4 are live at https://kyadekhu.expo.app (friends-only test). M5 (reports, settings, data download, account deletion and store preparation) is live too. M6A (booking buttons and movie nights) is live. Suggestions by actor and director are built. Next are Google Play's closed test and M6B: upcoming calendar, stats, year recap and Letterboxd import.

**Start here: [docs/SETUP.md](docs/SETUP.md)**

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app; scan the code with Expo Go |
| `npm test` | Runs the app and movie-data tests |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks code style |

- [Product requirements](docs/PRD.md)
- [Decisions that override the PRD](docs/DECISIONS.md)
- [M1 plan and what changed](docs/M1-PLAN.md)
- [M2 plan](docs/M2-PLAN.md)
- [M3 plan](docs/M3-PLAN.md)
- [M4 plan](docs/M4-PLAN.md)
- [M5 plan](docs/M5-PLAN.md)
- [M6A plan](docs/M6A-PLAN.md)
- [Google Play guide](docs/STORE.md)

`supabase/tests` holds the database access tests. On an empty Postgres database, run `stub_supabase.sql`, then the migration, then `access_rules.sql`. Never run `stub_supabase.sql` on a real Supabase project.

This product uses the TMDB API but is not endorsed or certified by TMDB.
