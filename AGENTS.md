# AI Skills for small businesses

Free, ready-made Agent Skills (SKILL.md folders) that take repetitive work off a small business owner: brand kit, flyer, customer reply and promo video. They work with Claude and other assistants that read SKILL.md. This folder also holds the public site.

- **Live:** https://skills.brightkumedzro.com
- **Code:** https://github.com/bright-kumedzro/ai-skills (public; the local folder is `skills/`)
- **Status:** Live · last updated 2026-12-12

## Run it
- `npm install`
- `npm run build` — `scripts/build.mjs` checks each skill's frontmatter and writes `site/downloads/*.zip`
- `npm run dev` — builds, then `npx serve site`
- `node scripts/count-test.mjs` — tests the visit counter.
- Deploy: `vercel deploy --prod` from this folder (Vercel project `ai-skills`). It is not linked to git pushes. Region `lhr1`.
- Env var names (Vercel project env): `DATABASE_URL` or `POSTGRES_URL` (the shared Neon database `nglo-counts`).

## Where things live
- `skills/{brand-kit,flyer,customer-reply,product-promo-video}/` — one folder per skill with `SKILL.md`, plus templates, scripts and references.
- `skills/flyer/scripts/render.mjs` — zero-dependency flyer renderer (Chrome or Edge CLI to PNG/PDF).
- `site/` — the static site: `index.html`, `examples/`, `stats.html`, `theme.css` and `theme.js`, `track.js`.
- `proof/` — real runs of each skill, shown on the "See it work" pages. Large video and frame files are gitignored.
- `api/count.js` — anonymous counter (visits, downloads, examples opened, GitHub clicks). Tables `skills_counts` and `skills_sources`.
- `scripts/` — `build.mjs`, `examples.mjs`, `optimize-proof.mjs`, `og-card.html`.
- `/stats` — usage page (noindex).

## Rules for this project
- Audience is small businesses. Keep skills simple and plain.
- brand-kit writes `brand.md`; flyer and customer-reply read it but must still work without it.
- The "Sunrise Bakes" examples are invented. Claude wrote the owner messages and the pages say so; keep that disclosure.
- The promo-video proof uses music by Kevin MacLeod (CC BY); keep the credit.
- The feedback widget is on every page (public site key `QkFZ-pPLeHtiURwR`).

House rules (apply to everything Bright builds):
- Plain language everywhere: UI text, docs, commit messages. No jargon or AI-sounding phrases.
- Light and dark themes using the portfolio's colour tokens (see portfolio/src/app/globals.css); follow the system setting until the visitor toggles; remember the choice in localStorage key `theme`.
- No native browser dropdowns (`<select>`) and no `alert()` / `confirm()` / `prompt()`. Use custom, keyboard-accessible components.
- Style scrollbars (thin, themed, light and dark). Keep native scrolling; no scroll hijacking.
- Empty and error states use Storyset illustrations recoloured to the accent, with an "Illustrations by Storyset" credit link.
- Security first: escape user content, validate input, check auth and ownership on every route, secrets only on the server, keep dependencies patched. Get an independent security review before shipping anything that holds user data.
- Never commit secrets (.env files, tokens).

## Progress
### Done
- Four skills, static site and downloadable zips (2026-11-26).
- "See it work" proof pages for all four skills.
- Anonymous counter and /stats (2026-11-28).
- Light and dark mode, feedback widget on every page (2026-11-28).

### Next
- More skills (not scoped yet).

### Known issues
- `render.mjs` is untested on macOS and Linux.

## Keep this file current
When you finish a piece of work here, update **Progress** and the date in **Status**. Keep it short; old detail belongs in git history.
