# M6A plan: Tickets and movie nights

**Status: approved with all five recommended choices, and built.**

**Done when:** you can go from a movie that is in cinemas to a booking site in one tap, and a group can pick a show together at the best price anyone found.

The rest of M6 (upcoming calendar, stats, year recap, Letterboxd import) comes after this as M6B.

## 1. Book tickets

| Feature | What it does |
| --- | --- |
| In cinemas label | Shows on a movie released in Indian cinemas in the last 8 weeks, or coming within 2 weeks |
| Book tickets card | Two buttons, **BookMyShow** and **District**. Each opens that site or its app |
| Your city | Asked once and saved, so the buttons open movies in your city. Can be changed on the card and in Settings |
| In cinemas now | A row on Discover with movies playing in India |

- The buttons open the **city's movie list**, not the exact movie. Neither site gives other apps a way to look up a movie's own page.
- The card says: "Kya Dekhu is not connected to these sites. You book and pay there."
- We use their names as plain text, not their logos.
- TMDB's cinema dates for India are sometimes missing. If a date is missing, the card does not show, but a movie night can still be planned.

## 2. Movie night in a group

| Feature | What it does |
| --- | --- |
| Plan a movie night | Pick a movie from the group watchlist or search, then add the first show |
| Show option | Cinema, date and time, price for one ticket with all fees, booking link (optional) and a short note (100 characters) |
| Found a better price? | Any member can add another option. Up to 10 for each plan |
| Best price | The cheapest gets a **Lowest price** label and comes first. Sort by price or by time |
| Vote | Tap the options that work for you. You can pick more than one |
| Going or can't go | Everyone answers once the show is chosen |
| Choose the show | The person who made the plan, or the group owner, locks one option |
| Booked | Mark it as booked, with who booked. The app does not handle money |
| After the show | The plan moves to Past, and people who went are asked for a verdict |

- Each price shows who added it and when, because prices change.
- Members get a notice under the bell for a new plan, a chosen show, a change and a cancellation. This follows the Groups switch in Settings.
- Phone push notifications are not part of this.

## 3. Database

| Table | Purpose |
| --- | --- |
| `group_plans` | The movie, who made the plan, its status (open, chosen, booked, cancelled) and the chosen option |
| `plan_options` | Cinema, time, price, link, note and who added it |
| `plan_votes` | Which options work for whom |
| `plan_answers` | Going or can't go |
| `profiles.city` | The city for the booking buttons. Only you can see it |

### Access rules and tests
- Only members of the group can see a plan or anything in it. Leaving the group removes that person's votes and answers.
- An option can be changed or removed by the person who added it. The plan's maker and the group owner can also remove it.
- Changing the time or price of a chosen show asks everyone to answer again.
- Links must be `https` and lead to a known booking site: BookMyShow, District, PVR INOX or Cinepolis. This stops scam links.
- The word filter, reporting, blocking and suspension from M5 also cover plans.
- Download my data and Delete account cover the new tables, and the tests prove it.
- Limits: 5 open plans in each group and 20 options a day for each person.

## 4. Left out

- **Live prices, showtimes and seats.** I found no public way for other apps to get them from BookMyShow or District, and we do not copy data from their sites.
- **Booking or paying in the app, and commission.** Both need a business deal. Commission would also end TMDB's free non-commercial use.
- **Splitting the cost.** The app shows a price but never tracks who owes whom.

A paid showtimes service could be added later. Its price and its coverage of India need checking first.

## 5. What the owner needs to do

The usual release steps: database, the `tmdb` server function, the website and a new Android build. Nothing new to pay for.

## 6. Choices to confirm

| # | Question | Recommended | Other option |
| --- | --- | --- | --- |
| 1 | Which booking sites? | BookMyShow and District buttons. Links to PVR INOX and Cinepolis are also accepted in plans | BookMyShow only |
| 2 | Who can start a movie night? | Any member | Only the group owner |
| 3 | Who picks the final show? | The plan's maker or the group owner | The option with the most votes wins by itself |
| 4 | Can everyone see who voted? | Yes, names are shown | Only the number of votes |
| 5 | Which cities? | A list of about 40 big Indian cities, plus "Other", which opens the site's main page | Type any city |

## Changes made while building

- The city list has 53 cities, plus “Another city”.
- BookMyShow opens on the city's page only for the ten biggest cities. The others open its front page, which asks for the city.
- “Plan with a group” is on every movie, because TMDB does not know every Indian release date.
- Show times are always Indian time, whatever the phone is set to.
- Old plans stay in the group under Past. After the show, people who went are asked for their verdict.
