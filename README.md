# Skills for small businesses

Free, ready-made [Agent Skills](https://agentskills.io) that take repetitive work off a small business owner's plate. They work with Claude and other AI assistants that support `SKILL.md` skills.

Site: https://skills.brightkumedzro.com

## The skills

| Skill | What it does |
| --- | --- |
| [brand-kit](skills/brand-kit) | Asks a few questions and writes one `brand.md` with your colours, fonts, voice, contact details, policies and offers. |
| [flyer](skills/flyer) | Turns an offer or event into a flyer (Instagram post, square, story, A4, A5) exported as PNG or PDF. |
| [customer-reply](skills/customer-reply) | Drafts replies to customer messages and reviews in your voice and within your real policies. |
| [product-promo-video](skills/product-promo-video) | Makes a keynote-style teaser ad for a software product from footage of the real app. |

## Install

- **Claude apps:** download a skill's .zip from the site and upload it under Skills in Settings.
- **Claude Code:** unzip into `~/.claude/skills/`, so you have `~/.claude/skills/flyer/SKILL.md`.
- **Other assistants:** put the skill folder in that tool's skills folder.

Each skill is also a plain folder in `skills/`, so you can copy it straight from this repo.

## How they work together

Run **brand-kit** once. It writes `brand.md`. **flyer** and **customer-reply** read that file for colours, fonts, voice, contact details and policies, so everything they make is on-brand and factually right. Both still work without it. They just ask for the basics.

## The SKILL.md format

A skill is a folder with a `SKILL.md` file, plus optional `templates/`, `scripts/` and `references/`:

```
flyer/
  SKILL.md          # frontmatter (name, description) + instructions
  templates/
  scripts/
```

```yaml
---
name: flyer                # same as the folder name; lowercase letters, digits, hyphens; max 64 characters
description: What it does and when to use it. Max 1024 characters.
---
```

## Develop

```
npm run build      # validates every SKILL.md and writes site/downloads/<name>.zip
npm run dev        # build, then serve site/ locally
```

The build needs Node 18 or later and has no dependencies. The flyer renderer (`skills/flyer/scripts/render.mjs`) needs Chrome, Edge or Chromium.

## Licence

MIT, 2026 Bright Kumedzro. See [LICENSE](LICENSE).
