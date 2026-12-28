# M4 plan: Groups

**Status: approved. Both parts are built and ship together.**

**Done when:** three people share one group watchlist, everyone sees what the others added and watched, and nobody outside the group can see any of it.

The owner asked for both parts at once, so they ship together.

| Part | What people get |
| --- | --- |
| **M4A: Groups** | Create, invite, join, shared watchlist, activity, leave, delete |
| **M4B: Running a group** | Members' pages and stats, edit the group, new invite link, remove a member, hand over ownership, group picks on Home and Discover |

## 1. M4A: Groups

| Screen | Mockup | What it does | PRD |
| --- | --- | --- | --- |
| Groups tab | Groups list | Your groups with member and title counts and the latest activity; invitations with Accept and Decline | GRP-1, GRP-5 |
| Create | Create group | Name (30), description (150), your own photo or a ready-made picture. Always private | GRP-2 |
| Invite | Group created | Share a private link, or pick friends to invite inside the app | GRP-3, GRP-5 |
| Join | New | The link shows the group's name, picture, who invited you and how many members, then Join. It survives signing up first | GRP-4 |
| Overview | Group detail | Members, titles watched together, watch time, latest activity | GRP-6 |
| Watchlist | Group detail | Shared titles with who added them, and which members have watched each. Add several in a row | GRP-7, GRP-8 |
| Activity | Group detail | Added, watched and rated, grouped by date, with a filter | GRP-6 |
| Leave or delete | Leave group | Members can leave. The owner can delete the group after typing its name | GRP-13, GRP-14 |

## 2. M4B: Running a group

| Feature | What it does | PRD |
| --- | --- | --- |
| Members | List and each member's page, with stats for this group only | GRP-9 |
| Settings | Owner edits the group, and replaces or turns off the invite link | GRP-10 |
| Remove a member | They lose access at once and cannot rejoin with the link unless invited again. What they added stays | GRP-11 |
| Hand over ownership | The new owner takes over and the old one becomes a member | GRP-12 |
| Home and Discover | Latest group activity, and titles popular in your groups | HOME-3, DIS-4 |
| Recommend to a group | Sends one recommendation that every member sees in the group | REC-1 |

**Changes from the mockups:** no Moderator role, no "online" status, no public groups to browse, verdicts lead instead of stars, TMDB scores replace IMDb, and ready-made pictures are drawn for this app, not the generated art in the mockups.

## 3. Database

| Table | Main fields | Part |
| --- | --- | --- |
| `groups` | name, description, picture | M4A |
| `group_members` | group, person, role, joined | M4A |
| `group_invites` | group, person, invited by | M4A |
| `group_links` | group, secret code, on or off | M4A |
| `group_titles` | group, title, added by | M4A |
| `group_posts` | group, title, person, note, reasons | M4B |
| `group_bans` | group, person | M4B |

### Access rules and tests
- Only members can see a group, its people, titles or activity. The join page shows only the name, picture, inviter and number of members.
- **What the group learns about you:** what you added, and whether you watched or rated a title *that is in the group*, from the day it was added or you joined, whichever is later. Nothing else from your diary, notes, tags or watchlist.
- "Only me" verdicts are never shown to a group. "Friends" verdicts are shown in a group only to your friends in it.
- Members need not be friends. Two people who blocked each other can be in the same group but do not see each other's activity.
- The invite code is long and random, so it cannot be guessed, and repeated wrong tries are slowed down.
- There is always exactly one owner. The database enforces it.
- **Limits:** 50 members and 500 titles in a group, 20 groups for each person.
- Tests cover the owner, a member, an invited person, someone who left, a stranger and a signed-out visitor.

## 4. What the owner needs to do

1. The same release steps as M3 (part 8 of `SETUP.md`).
2. Three accounts to try it properly.

## 5. Left out of M4

- Group chat, polls and public groups.
- Reporting a group or a member (M5).
- Phone push notifications.

## 6. Changes made while building

- **Activity is not stored.** It is worked out from members' own records each time, so making a verdict "Only me", undoing a viewing or leaving takes effect at once. There is no `group_activity` table.
- **What a member watched** before a title was shared, or before they joined, is not shown.
- **Someone who leaves:** titles they added stay with their name. What they watched and rated disappears.
- **Recommending to a group** also adds the title to its watchlist. It is kept in `group_posts`.
- **New titles** are bundled into one notification for each group until it is read.
- **A removed member** can be invited back only by the owner. The link shows them nothing.
- **Group photos** are stored in the uploader's own photo folder.
- **Verdicts show only between friends**, so two members can see different activity.

## 7. Choices confirmed by the owner

| # | Question | Chosen | Other option |
| --- | --- | --- | --- |
| 1 | Two parts? | Both at once, at the owner's request | M4A first, then M4B |
| 2 | Who can invite? | Any member can share the link and invite friends. Only the owner can turn it off (M4B) | Owner only |
| 3 | Does "watched" show in the group? | Yes, but only for titles in the group | Never show it |
| 4 | If the owner deletes their account | The longest-standing member becomes owner. With no one left, the group is deleted | Delete the group |
