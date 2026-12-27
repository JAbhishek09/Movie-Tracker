# Working rules

1. Order of authority: docs/DECISIONS.md, then docs/PRD.md, then the mockups.
2. Build one milestone at a time. Plan, get approval, build, test, stop.
3. Expo + TypeScript strict. No `any` without a comment saying why.
4. Every table has row-level security and a test for who can NOT read or write it.
5. Secrets never go in the app or in git. TMDB is called only from an Edge Function.
6. Every screen has loading, empty and error states. No dead buttons, no fake data.
7. Use theme tokens and shared components; no one-off colours or sizes.
8. Before calling a milestone done, run type check, lint and tests.
9. Never copy Letterboxd or Moctale names, text, logos, labels or designs, and never scrape them.
