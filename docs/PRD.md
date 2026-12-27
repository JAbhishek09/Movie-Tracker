# Movie Tracker: Product Requirements Document

Dec 27, 2026 · @Aarav Mandanya

## 1. Overview

Movie Tracker is a private, social movie and TV tracking app for mobile. People keep a personal library, recommend titles to friends they trust, and collect what to watch together in invite-only groups. Tagline: “Movies worth recommending. Movies worth remembering.”

This PRD is based on 83 mockup screens in four archives, plus earlier scope decisions. Where the mockups and a decision disagree, or a screen is missing, section 7 lists it with a proposed fix. Items marked **(Proposed)** are not shown in the designs.

### 1.1 Problem

- Recommendations from friends arrive in chats and get lost.
- People forget what they watched, when, and what they thought of it.
- Groups have no shared, lasting list of what to watch together.

### 1.2 Product principles

1. **People over algorithms.** Discovery starts from friends and groups.
2. **Private by design.** Groups are never publicly searchable. Recommendations reach only chosen people.
3. **One tap to save.** Adding to the watchlist works from any card.
4. **Tracking, not streaming.** The app never plays films. It shows trailers only.

### 1.3 Goals and success metrics (Proposed targets)

| Goal | Metric | Target, first 90 days |
| --- | --- | --- |
| Activate new users | Sign-ups who add 3 or more titles within 24 hours | 60% |
| Make recommending a habit | Weekly active users who send 1 or more recommendations | 25% |
| Make recommendations useful | Received recommendations added to watchlist or marked watched | 40% |
| Form real circles | Activated users in a group of 3 or more within 7 days | 35% |
| Retain | Week 4 retention of activated users | 25% |

### 1.4 Scope

| In scope (v1) | Deferred | Cut |
| --- | --- | --- |
| Onboarding, auth, library, search, details, recommendations, private groups, profile, settings | Member Picks (ranked group vote), family and parental controls, tablet layout, badges and streaks | Watch parties, group discussions, polls, public group discovery, moderator role, in-app playback |

## 2. Users, roles and structure

### 2.1 Target users (Proposed)

| Persona | Need | Main features |
| --- | --- | --- |
| The Recommender | Pushes favourites to friends and wants to know if they watched | Send recommendation, ratings, reviews |
| The Keeper | Wants a record of everything watched | Watched, history, stats, export |
| The Organiser | Runs the movie night for a circle | Groups, shared watchlist, invite link |
| The Undecided | Has nothing picked for tonight | Home, Discover, Shuffle |

### 2.2 Roles and permissions

| Action | Visitor | User | Group member | Group owner |
| --- | --- | --- | --- | --- |
| Sign up, log in, reset password | Yes | Yes | Yes | Yes |
| Track titles, recommend, rate | No | Yes | Yes | Yes |
| Create a group, join by link | No | Yes | Yes | Yes |
| View group, add titles, share invite link | No | No | Yes | Yes |
| Leave group | No | No | Yes | Only after transferring ownership |
| Edit group, remove members, revoke link, transfer ownership | No | No | No | Yes |

There are two group roles only: Owner and Member. The “Moderator” badge on the Group Members mockup is removed, and “Group Admin” is relabelled “Owner”.

### 2.3 Navigation

| Entry point | Contains |
| --- | --- |
| Home tab | New recommendations, group activity, watchlist preview; header has profile avatar, notifications, search |
| Discover tab | Search, friends’ picks, trending in your groups, genre browse |
| Add Movie (+) | Inside a group: adds to that group. Elsewhere: asks My Movies or a group |
| Groups tab | Group list, invitations, create, join; group detail, members, settings |
| My Movies tab | Overview, Watchlist, Watched, Favorites, History |
| Home avatar | Profile, Edit Profile, Settings |
| “See all” and notifications | Recommendations inbox and detail |

### 2.4 Core loop

![Diagram: Every watch can start the next recommendation (core loop · 5 steps)](core-loop.png)

+ Get a recommendation (highlighted) · friend or group
+ Save to watchlist · one tap
+ Mark as watched · sender is told
+ Rate and review · can be skipped
+ Recommend it on · composer not yet designed
+ Get a recommendation → Save to watchlist
+ Save to watchlist → Mark as watched
+ Mark as watched → Rate and review
+ Rate and review → Recommend it on
+ Recommend it on → Get a recommendation

The loop depends on sending a recommendation, and no send screen exists yet (gap G1 in section 7).

## 3. Requirements: entry, home and discovery

Priority: P0 is needed to launch, P1 should ship in v1, P2 can follow.

### 3.1 Onboarding

Order: Splash, value proposition, sign up, profile, genres, taste calibration, find people, summary. The progress bar must use one step count throughout (mockups show 4 segments, then 9).

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| ONB-1 | P0 | Splash offers Get Started, Log In and Skip. Skip goes to sign up, not past it |
| ONB-2 | P1 | Value screen presents Recommend, Track, Discover |
| ONB-3 | P0 | Sign up with Google or email and password; Terms and Privacy Policy linked |
| ONB-4 | P0 | Profile: photo (optional), name, unique username with live availability check. Username is 3–20 characters: a–z, 0–9, dot, underscore (Proposed) |
| ONB-5 | P1 | 14 genres. Continue is enabled at 3 or more; Skip for now is allowed |
| ONB-6 | P1 | Taste calibration: search plus suggested grid. Picks are saved to Favorites (Proposed). Counter matches the ticks |
| ONB-7 | P1 | Find people: search by username, Add, or share an invite. Empty and populated states. Added people leave the suggestion list |
| ONB-8 | P2 | Summary shows real counts of genres, titles and people |
| ONB-9 | P0 | Onboarding resumes at the last unfinished step after the app is closed (Proposed) |

### 3.2 Authentication and recovery

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| AUTH-1 | P0 | Log in with Google or email. Button is disabled until both fields are filled. Password can be shown or hidden |
| AUTH-2 | P0 | Recovery uses a 6-digit email code: enter email, verify code, new password, success |
| AUTH-3 | P0 | Code expires after 10 minutes; resend after 30 seconds; 5 wrong tries voids it (Proposed) |
| AUTH-4 | P0 | The app gives the same response whether or not the email is registered (Proposed) |
| AUTH-5 | P0 | One password rule everywhere: 8+ characters, one uppercase, one lowercase, one number. The new password must differ from the old |
| AUTH-6 | P0 | New email accounts verify their address with the same code screen (Proposed) |
| AUTH-7 | P0 | Offer Sign in with Apple on iOS beside Google (Proposed, see 6.2) |

The “Check your email / Resend Link” mockup conflicts with the code flow and is dropped.

### 3.3 Home and notifications

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| HOME-1 | P0 | Time-of-day greeting, avatar, notification bell with unread count, search |
| HOME-2 | P0 | New recommendations carousel: poster, sender, note, Add to Watchlist, overflow menu. Button changes state once added |
| HOME-3 | P1 | Latest 3 group activities with title, group and time; link to all |
| HOME-4 | P1 | Watchlist preview, newest first |
| HOME-5 | P0 | New user with no data sees prompts to find people, join a group and add a title (Proposed; no empty Home mockup) |
| NOT-1 | P0 | Notification centre split into New and Earlier, with unread dot and Mark all as read |
| NOT-2 | P0 | Each row opens its target: recommendation, group, title or member |
| NOT-3 | P1 | Several events from one group within a short window are bundled (“3 new activities”) |

### 3.4 Discover and search

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| DIS-1 | P0 | Search titles, actors and directors; results appear within 1 second of typing stopping |
| DIS-2 | P0 | Tabs: All, Movies, People. The Lists tab is removed because custom lists do not exist |
| DIS-3 | P0 | Result shows poster, year, runtime, genres, public score, overview, friends who recommended it, and watchlist state |
| DIS-4 | P1 | Recommended by friends, and Trending in your groups (ranked by group members’ adds and recommendations, last 14 days, Proposed) |
| DIS-5 | P1 | Genre browse with Movies/TV switch, sort (Popular, Rating, Newest), filter and infinite scroll |
| DIS-6 | P1 | Filters: type, genre, year, language, minimum score (Proposed; no filter sheet designed) |
| DIS-7 | P1 | No-results and recent-searches states (Proposed) |

### 3.5 Title details, tracking and rating

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| DET-1 | P0 | Movie: poster, year, runtime, genres, score, synopsis, director, cast, release, language, budget, box office. Missing fields are hidden |
| DET-2 | P0 | Actions: Watchlist, Mark as Watched, Favorite, Share, Watch Trailer, Recommend, Add to Group |
| DET-3 | P1 | Similar titles and a private note with its date, editable and deletable |
| DET-4 | P0 | TV: seasons, episodes, progress (“24 of 62 watched”), Add to Watchlist |
| DET-5 | P1 | “Continue Watching” jumps to the next unwatched episode; it does not play video |
| DET-6 | P1 | Mockup locks an episode until the previous one is watched. Proposed: no lock; offer “mark all earlier episodes watched” |
| RATE-1 | P0 | Marking watched opens a bottom sheet: 1–5 whole stars, optional review (500 characters, Proposed), Save or Skip |
| RATE-2 | P0 | Own ratings use stars out of 5; public scores use numbers out of 10. They are never mixed in one control |

## 4. Requirements: social, library and account

### 4.1 Recommendations

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| REC-1 | P0 | Send (Proposed screen): pick a title, one or more connections or a group, note up to 200 characters, up to 3 reason tags |
| REC-2 | P0 | Inbox tabs: Inbox (with count), Accepted, Watched, Dismissed. Mark all as read. Empty state offers Discover and Find People |
| REC-3 | P0 | Card actions: Add to Watchlist (moves to Accepted), Mark as Watched (to Watched), Dismiss (to Dismissed, with undo) |
| REC-4 | P0 | Detail shows sender, note, reason tags, others who recommended it with their ratings, title facts, and “Recommend to someone else” |
| REC-5 | P1 | Sender is notified when the recipient watches it, never when they dismiss it (Proposed) |
| REC-6 | P0 | The same sender cannot send one person the same title twice while it is unanswered |

### 4.2 My Movies

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| LIB-1 | P0 | Tabs: Overview, Watchlist, Watched, Favorites, History, each with an empty state and a Discover button |
| LIB-2 | P0 | Overview: counts, average rating, recently added with source (friend, group or you), full watchlist |
| LIB-3 | P0 | Watchlist: All, Movies, TV, Upcoming; sort; search; row menu |
| LIB-4 | P2 | Shuffle picks one unwatched watchlist title |
| LIB-5 | P0 | Watched: type filter, total watched, average rating, watch time, this year, search, sort, Favorite, Rewatch |
| LIB-6 | P0 | Favorites: independent of watched state; All, Movies, TV; sort |
| LIB-7 | P0 | History: one entry per viewing, grouped Today, Yesterday, This Week, Earlier, with date and time |
| LIB-8 | P2 | Optional “Cinema or Home” on each viewing (needs an input in the rating sheet); longest streak |
| LIB-9 | P0 | Removing from a list offers undo |

A title leaves the Watchlist when marked watched (Proposed). Rewatch adds a History entry and does not raise the unique watched count. The play buttons on library rows open the trailer.

### 4.3 Groups

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| GRP-1 | P0 | List shows photo, name, member and title counts, latest highlight, avatars; empty state offers Create and Join |
| GRP-2 | P0 | Create on one page: photo upload or template, name (30), description (150, optional). Always private |
| GRP-3 | P0 | Success screen: copy and share invite link, Open Group, Share later |
| GRP-4 | P0 | Join: opening a link shows a group preview (photo, name, inviter, member count), then Join, then success. Handle expired, revoked, already-member, signed-out and not-installed cases (screens missing) |
| GRP-5 | P1 | Invitations list with Accept and Decline, for invites sent in-app to a connection |
| GRP-6 | P0 | Detail tabs: Overview (invite, stats, recent activity), Watchlist, Activity (filterable, grouped by date) |
| GRP-7 | P0 | Add Movie: search, add several in a row, “Already shared” for duplicates, Done with count |
| GRP-8 | P0 | Watchlist entry shows who added it. Adder or owner can remove it (Proposed) |
| GRP-9 | P0 | Members list and member detail (movies added, watched, recommendations, shared titles, activity). Stats cover this group only |
| GRP-10 | P0 | Owner can edit group, copy, share, revoke and regenerate the link |
| GRP-11 | P0 | Remove member: consequences screen, checkbox, confirm, success. Their added titles stay, with their name |
| GRP-12 | P0 | Transfer ownership: checkbox and confirm; old owner becomes Member |
| GRP-13 | P0 | Leave group: confirm sheet. Owner must transfer first |
| GRP-14 | P0 | Delete group (Proposed; no screen). Needed when the owner is the only member |

### 4.4 Safety

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| SAFE-1 | P0 | Block from member or profile menu. Blocked people cannot recommend, invite or add you, and their activity is hidden from you. They are not told |
| SAFE-2 | P0 | Report in 2 steps: reason (Spam, Harassment, Inappropriate content, Fake profile, Other), then details (1,000 characters) and optional screenshot; status “Under review”; offer to block |
| SAFE-3 | P0 | Blocked Users list with date, Unblock with confirm, and an empty state |
| SAFE-4 | P0 | An internal queue to review reports and act on them (Proposed) |

### 4.5 Profile, settings and system states

| ID | P | Requirement and acceptance criteria |
| --- | --- | --- |
| PRO-1 | P0 | Profile: photo, name, username, bio, join date, stats, preferred genres, languages, content filters |
| PRO-2 | P0 | Edit: photo, name, username, bio (150). Save is enabled only after a change |
| PRO-3 | P2 | Activity totals and badges |
| SET-1 | P0 | Account: name, username, email (re-verified on change), optional phone, password, delete |
| SET-2 | P0 | Delete account: list of what goes, checkbox, type DELETE, success. Blocked while the user owns a group with other members |
| SET-3 | P0 | Change password; other sessions are signed out |
| SET-4 | P1 | Notification toggles (see 5.4) |
| SET-5 | P2 | Language, theme (Dark, Light, System), default tab, autoplay trailers. v1 ships English and dark only (Proposed) |
| SET-6 | P2 | Two-factor login by authenticator app, with recovery codes and login challenge (screens missing) |
| SET-7 | P1 | Active sessions: list, log out one, log out all others |
| SET-8 | P1 | Profile visibility: Everyone, Connections, Only me. Default Connections (Proposed; mockup shows Public) |
| SET-9 | P1 | Export watch history, ratings, watchlist and reviews as CSV or JSON by emailed link; link lasts 7 days (Proposed) |
| SET-10 | P1 | Help Center, Contact Support, Send Feedback (type, 1,000 characters, screenshot), About, legal links, Log Out with confirm |
| SYS-1 | P0 | No connection: Try Again, Continue Offline, last-updated time. Offline is read-only for cached library (Proposed) |
| SYS-2 | P0 | Loading, server error, not found and session-expired states (Proposed) |

Backup and Sync has a menu row but an empty design folder. Sync is automatic with an account, so remove the row.

## 5. Data, rules and integrations

### 5.1 Core data model (Proposed)

| Entity | Key fields | Notes |
| --- | --- | --- |
| User | id, email, username, name, photo, bio, visibility, preferences | Username unique, case-insensitive |
| Session | user, device, platform, last active | Revocable |
| Title | tmdb id, type, metadata, cached at | Cached from provider |
| Season, Episode | title, number, name, runtime | TV only |
| LibraryEntry | user, title, in watchlist, favorite, added at, source | Unique per user and title |
| Viewing | user, title or episode, watched at, place | One per watch |
| Rating | user, title, stars, review, updated at | One per user and title |
| Note | user, title, text | Never shared |
| Connection | requester, addressee, status | pending, accepted |
| Recommendation | sender, recipient, title, note, tags, status | new, accepted, watched, dismissed |
| Group | name, description, photo, owner | Always private |
| Membership | group, user, role, joined at | Exactly one owner per group |
| InviteLink | group, token, state, created by | One active link per group |
| GroupTitle | group, title, added by | Unique per group and title |
| Activity | group, actor, verb, title, time | Feeds group and Home |
| Notification | user, type, target, read at |  |
| Block, Report | actors, reason, evidence, status |  |

### 5.2 Business rules

- **Connections (Proposed):** Add sends a request; acceptance is needed before either side can recommend. A requests list screen is needed.
- **Invite links:** any member can copy and share the active link; only the owner can revoke or regenerate it.
- **Removed members:** the mockup says they can rejoin only with a new link, but they may still hold the old one. Removal therefore bans that user from the link until a member invites them again.
- **Leaving:** membership and access end at once; contributed titles remain.
- **Account deletion:** personal data is erased; group contributions show “Deleted user” (Proposed).
- **Group stats (Proposed):** a group title counts as watched when any member marks it watched after it was added. Watch time sums those runtimes once each.
- **Watch time:** runtime of every viewing, including rewatches.
- **Visibility (Proposed):** members see each other’s group actions and ratings of group titles only. Watch history and notes stay private.

### 5.3 Group role states

A group always has exactly one owner. Ownership moves only by transfer, and the group ends only by deletion.

### 5.4 Notifications

| Toggle | Default | Triggers |
| --- | --- | --- |
| Recommendations | On | Recommendation received or watched |
| Group activity | On | Titles added, ratings |
| Members and invites | On | Joins, leaves, invitations |
| Watchlist reminders | Off | Saved title unwatched for 14 days (Proposed) |
| Activity reminders | Off | Unseen group activity |
| Push | On | Delivery channel |
| Email | On | Account updates; security mail cannot be turned off |

The mockup has overlapping toggles (Group Activity, New Group Activity, Movie Ratings); this table merges them.

### 5.5 Integrations

| Need | Choice (Proposed) | Constraint |
| --- | --- | --- |
| Titles, posters, trailers | TMDB API | [Free for non-commercial use with attribution](https://developer.themoviedb.org/docs/faq); commercial use needs a licence. Show the logo and required notice on About |
| Public score | TMDB score | Mockups show IMDb scores and logo. Use them only with a data licence from IMDb |
| Sign-in | Google, Apple, email |  |
| Push and email | Firebase Cloud Messaging, a transactional email service |  |
| Invite links | Universal Links and Android App Links | Web fallback page for people without the app |

Mockup posters and faces appear to be generated art. Do not ship them.

### 5.6 Suggested stack (Proposed)

React Native with Expo and TypeScript, Supabase (Postgres, Auth, Storage, Realtime) with row-level security for group access, and edge functions for TMDB caching, exports and notifications.

## 6. Quality, compliance and design

### 6.1 Non-functional requirements (Proposed)

| Area | Requirement |
| --- | --- |
| Platforms | iOS 16+ and Android 10+, phone, portrait |
| Speed | Cold start under 2.5 s; screen data under 1 s at the 95th percentile on 4G |
| Feedback | Save, favorite and dismiss update instantly and roll back on failure |
| Availability | 99.5% monthly |
| Security | TLS; hashed passwords; rate limits on login, codes, search and invites; random unguessable invite tokens |
| Privacy | Server-side permission checks on every group read and write |
| Accessibility | WCAG 2.1 AA contrast, 44 pt touch targets, screen-reader labels, text scaling |
| Reliability | Crash-free sessions 99.5% or higher |

### 6.2 Compliance

- **Apple:** apps with user content need [filtering, reporting, blocking and published contact details](https://developer.apple.com/APP-store/review/guidelines/). Filtering of review and note text is not designed yet.
- **Apple:** offering Google sign-in requires an equivalent privacy-preserving option, and account creation requires in-app deletion ([same guidelines](https://developer.apple.com/APP-store/review/guidelines/)).
- **India DPDP:** children’s data duties, including verifiable parental consent for under-18s, are [scheduled from 13 May 2027](https://bestmediainfo.com/mediainfo/mediainfo-digital/dpdp-rules-targeted-ads-children-under-18-may-2027-brands-12916938). Onboarding has no age check. Proposed: 18+ at v1. Confirm with a legal adviser.

### 6.3 Analytics events (Proposed)

`signup_completed`, `onboarding_step`, `title_added`, `viewing_logged`, `rating_saved`, `recommendation_sent`, `recommendation_actioned`, `group_created`, `invite_shared`, `group_joined`, `member_removed`, `report_submitted`. Do not log note or review text.

### 6.4 Design system

| Element | Rule |
| --- | --- |
| Theme | Near-black background, raised dark cards, single red accent |
| Status colours | Green success; red also marks destructive actions, so pair them with an icon and a confirm step |
| Type | Geometric sans, large bold headings with one accented phrase |
| Components | Poster card, list row, stat strip, segmented tabs, bottom sheet, confirm modal, empty state |
| Bottom bar | Home, Discover, raised Add, Groups, My Movies, with one icon set and labels on every screen |

Before build: remove screen numbers from titles (“11. My Movies”, “19. Group Detail”), use one Discover icon and one My Movies icon, and fix misspelled poster text.

## 7. Delivery, gaps and risks

### 7.1 Release plan (Proposed)

| Milestone | Delivers | Exit test |
| --- | --- | --- |
| M1 Foundation | Auth, onboarding, TMDB search and details | A new user signs up and finds any title |
| M2 Library | Watchlist, watched, favorites, history, rating, TV progress | A user tracks a film and a season end to end |
| M3 Social | Connections, recommendations, notifications | The core loop works between two accounts |
| M4 Groups | Create, join, watchlist, activity, admin | Three people share one list; access rules pass tests |
| M5 Launch | Safety, settings, export, system states, store review | Report, block and delete work on real devices |

### 7.2 Missing screens to design

| ID | P | Screen |
| --- | --- | --- |
| G1 | P0 | Send recommendation composer and recipient picker |
| G2 | P0 | Join-by-link preview, success and failure states |
| G3 | P0 | Add (+) chooser and add-to-My-Movies search |
| G4 | P0 | Friend requests, friends list, another user’s profile |
| G5 | P0 | Populated group watchlist (the file with that name shows Activity) |
| G6 | P0 | Delete group |
| G7 | P0 | Sign-up email verification and age check |
| G8 | P1 | Empty Home, filter sheet, search with no results, loading and error states |
| G9 | P1 | Genre, language and content-filter pickers; profile visibility; change email |
| G10 | P2 | 2FA setup code, recovery codes and login challenge |

### 7.3 Conflicts to resolve

| Mockups show | Proposed resolution |
| --- | --- |
| Moderator role; “Group Admin” label | Owner and Member only |
| Online presence (“3 online”) | Remove from v1 |
| Public “Join Group” discovery screen in MVP2 | Do not build; it breaks private-only |
| Tablet movie detail in MVP2 | Defer |
| Reset link and reset code | Code only |
| Custom lists count and Lists tab | Remove |
| Badges and streaks | Defer |
| Half stars in some places, whole stars in the rating sheet | Whole stars for user ratings |
| Home “See all” recommendations page with a menu icon | Use a back arrow |

The mockups use Overview, Watchlist and Activity tabs in Group Detail. An earlier decision named Shared, Recommendations and Activity. This PRD follows the mockups.

### 7.4 Risks

| Risk | Effect | Response |
| --- | --- | --- |
| Empty network at first use | The social loop never starts | Invite link in onboarding; library is useful alone |
| IMDb branding without a licence | Takedown or store rejection | Use TMDB scores |
| Commercial use of TMDB | Breaks terms | Get a licence before ads or payment |
| Group data leak | Loss of trust | Row-level rules with automated tests |
| Scope too large for a small team | Late launch | Ship P0 first |

### 7.5 Open questions

- [ ] Should recommending need an accepted friend request, or only a shared group?
- [ ] Is v1 18+ only?
- [ ] Who reviews reports, and how fast?
- [ ] Will the app ever earn money? This decides the data licence.
- [ ] Should Group Detail gain a Recommendations tab?
