# M3 plan: Friends

**Status: approved. M3A is live. M3B is built.**

**Done when:** two friends can connect, recommend a title to each other, see it in an inbox, act on it, and see each other's verdicts. Either one can block the other.

Like M2, it ships in two parts. Each is tested and deployed before the next one starts.

| Part | What people get |
| --- | --- |
| **M3A: Friends and recommendations** | Friend requests, friends list, profiles, sending and receiving recommendations, notifications in the app, blocking |
| **M3B: Friends' opinions** | Friends' verdicts and reviews, likes and comments, sharing a list with friends |

## 1. M3A: Friends and recommendations

| Screen | Mockup | What it does | PRD |
| --- | --- | --- | --- |
| Friends | New | Search by username, requests received and sent, friends list. Accept, decline, cancel, remove | Gap G4 |
| Friend's profile | New | Photo, name, bio, join date, Recommend button, and a menu to remove or block | Gap G4 |
| Invite | 01_Onboarding/07 | Shares a link to the site with your username | 3.1 |
| Send a recommendation | New | From any title: pick friends, a note up to 200 characters, up to 3 reasons | REC-1, REC-6 |
| Recommendations | 06/01 | Tabs: Inbox, Accepted, Watched, Dismissed. Add to Watchlist, Mark as Watched, Dismiss with Undo | REC-2, REC-3 |
| Recommendation details | 06/02 | Who sent it, note, reasons, who else recommended it, title facts, "Recommend to someone else" | REC-4 |
| Home | 03_Home | New recommendations, continue watching, your watchlist, bell with unread count | HOME-1, 2, 4, 5 |
| Notifications | 03_Home | New and Earlier, tap to open, "Mark all as read" | NOT-1, NOT-2 |
| Blocked people | 12/04, 05 | List with dates, unblock with a confirm step | SAFE-1, SAFE-3 |

- The sender is told when a friend accepts their request or watches what they recommended. They are never told about a decline, a dismissal or a block.
- You cannot send the same title to the same friend again while it is unanswered.
- Marking a title watched anywhere in the app also updates its recommendation.
- Titles show which friends recommended them.

## 2. M3B: Friends' opinions

| Feature | What it does |
| --- | --- |
| Friends' verdicts | On a title: which friends saw it, their verdict, stars and review. Spoilers stay hidden until tapped |
| Friend's profile | Their verdicts and reviews that are set to "Friends" |
| Likes and comments | On a friend's review. Comments are up to 300 characters, and you can delete yours or any on your own review |
| Shared lists | Each list can be "Only me" or "Friends". Friends can view it, not edit it |

**Changes from the mockups:** verdicts lead instead of stars, TMDB scores replace IMDb, and "From your groups" on Home arrives with groups in M4.

## 3. Database

| Table | Main fields | Part |
| --- | --- | --- |
| `connections` (exists) | requester, addressee, status | M3A |
| `recommendations` | sender, recipient, title, note, reasons, status, read time | M3A |
| `notifications` | person, kind, who, what, read time | M3A |
| `blocks` | blocker, blocked, date | M3A |
| `likes`, `comments` | review, person, text | M3B |
| `lists` (exists) | gains visibility | M3B |

### Access rules and tests
- Only accepted friends can recommend to each other. The database enforces this, not just the app.
- Only the sender and the recipient can read a recommendation. The sender does not see that it was dismissed.
- Diary, notes, tags, watchlist and services stay private, even from friends.
- "Only me" verdicts are never shown to anyone.
- Blocking ends the friendship, hides each person from the other's search, and stops requests, recommendations, likes and comments. Unblocking does not bring the friendship back.
- Limits against spam: 30 friend requests an hour, and 50 recommendations a day.
- Each table gets tests for a friend, a stranger, a blocked person and a signed-out visitor.

## 4. What the owner needs to do

1. **Before friends join:** connect the email service (part 5 of `SETUP.md`).
2. **For testing:** two accounts, so one can recommend to the other.
3. **To release each part:** the same steps as M2 (part 8 of `SETUP.md`).

## 5. Left out of M3

- Phone push notifications. Android needs a Firebase account and iPhone needs the paid Apple membership. Notifications inside the app come first.
- Groups (M4). Reports to the owner, name and photo editing, account deletion (M5).

## 6. Changes made while building M3A

- **Home "See all"** opens the recommendations page. The Groups tab points to Friends until M4.
- **Undoing "watched"** also takes back the message the sender got.
- **Unblocking** shows older recommendations between the two people again, but not the friendship.
- **Profiles of people who are not friends** show only name, username and photo.
- **Invite links** (`/u/username`) are remembered on the device while someone signs up.
- **New data** arrives within a minute while the app is open. There is no phone notification yet.

**While building M3B**

- **Likes and comments** work on any shared verdict, with or without a written review.
- **Comments** can be seen by all friends of the review's author, even if they are not friends with each other. A person's comments are hidden once they are no longer friends with the author, and from anyone they blocked or who blocked them.
- **The author's answer** is announced to every friend who commented.
- **Removing a verdict** also removes its likes and comments, and Undo does not bring those back. Switching it to "Only me" hides them instead.
- **Lists** start as "Only me". Sharing one also shows the notes in it.
- **Limits:** 100 comments and 300 likes a day.

## 7. Choices confirmed by the owner

| # | Question | Chosen | Other option |
| --- | --- | --- | --- |
| 1 | Two parts? | M3A first, then M3B | All at once |
| 2 | Verdicts already saved as "Friends" | Become visible to accepted friends when M3B goes live. The app has said so since M2 | Set all old ones to "Only me" |
| 3 | Likes and comments | Friends' reviews only, friends only | Leave them out |
| 4 | Push notifications | Later | Add Android push in M3B |
