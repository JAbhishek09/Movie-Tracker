# Movie Tracker

A private app for tracking movies and TV and recommending them to friends.

Status: M1 and M2A are live at https://kyadekhu.expo.app (friends-only test). M2B (TV episodes, lists, tags, where to watch) is built. Next is M3: friends and recommendations.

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

`supabase/tests` holds the database access tests. On an empty Postgres database, run `stub_supabase.sql`, then the migration, then `access_rules.sql`. Never run `stub_supabase.sql` on a real Supabase project.

This product uses the TMDB API but is not endorsed or certified by TMDB.
