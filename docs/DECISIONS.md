# Decisions

These override the PRD wherever they differ. Items marked * are defaults Claude chose; the owner can change them.

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Money * | Non-commercial: no ads or payments. Revisit the TMDB licence before earning anything |
| 2 | Age * | 18+ only. Date of birth is checked at sign-up and not stored; only the time of the check is kept |
| 3 | Friends * | A request must be accepted before one person can recommend to another. Group members can recommend to their group |
| 4 | Reports * | Go to an admin-only queue reviewed by the owner |
| 5 | Rating * | Main rating is a verdict: Must Watch, Worth It, One Time, Skip. 1-5 whole stars are optional |
| 6 | Privacy * | Reviews, diary and lists are never public. Each can be seen by only me, friends, or (lists) a group |
| 7 | All-user verdicts | Shown only as totals, and only after 5 votes, so no individual vote is exposed |
| 8 | Custom lists | Included. This reverses the PRD, which removed them |
| 9 | Title data | TMDB, with its logo and notice. No IMDb scores or logos |
| 10 | Letterboxd | Only through an export file that the user uploads. No API calls or scraping |
| 11 | Group roles | Owner and Member only |
| 12 | Password reset | 6-digit code only |
| 13 | Not building | Backup & Sync, public groups, tablet layout, online status, badges, streaks |
| 14 | Sensitive actions | Account deletion, data export, and changing the email or password ask for the password again |
| 15 | Web layout | Screens 900px and wider get a side menu, wider pages and more columns. Phones keep the original layout. This changes the PRD's phone-only rule for web; tablet apps are still not supported |
| 16 | Name | Kya Dekhu, with the app ID `app.kyadekhu.mobile`. Chosen before the first store upload, because the ID can never change |
| 17 | Moderation | One owner reviews reports, within 24 hours. Suspended people keep access to their own data |
| 18 | Tickets | Kya Dekhu links to BookMyShow and District, and never sells, scrapes or handles money. Prices are typed in by group members |
| 19 | Movie nights | Any group member can start one. Its maker or the group's owner picks the show. Votes show names |
| 20 | Suggestions | Chosen from titles marked Favorite, Must Watch or Worth It, by shared directors, creators and actors, then similar titles. Movies and shows are kept in separate rows. Shown on title pages, under a search and on Home. Worked out when needed, never stored or shown to friends |
| 21 | New look | Real posters lead and colour the page around them. The main button is cream, red is only for the brand, and verdicts are stamps. Discover is now the Search tab |
