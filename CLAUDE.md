# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server
npm run build    # Production build (output: dist/)
npm run preview  # Preview built site
```

No lint or test commands are configured.

## Architecture

**Astro 5 static site** (SSG) deployed to Cloudflare Pages. All pages pre-render to static HTML at build time — there is no server-side runtime.

- [src/pages/](src/pages/) — File-based routing. Each `.astro` file becomes a route. Blog posts are individual static `.astro` files (no CMS or dynamic routing).
- [src/layouts/BaseLayout.astro](src/layouts/BaseLayout.astro) — Single shared layout wrapping every page. Handles `<head>`, SEO meta tags, JSON-LD schema, Nav, and Footer.
- [src/components/](src/components/) — Nav, Footer, Icons (inline SVG library).
- [src/styles/global.css](src/styles/global.css) — Tailwind base imports + global overrides.

**External integrations (client-side only):**
- Contact form → Formspree (`https://formspree.io/f/xjgpvgle`) via `fetch`
- QA Check tool (`/qa-check`) → Google PageSpeed Insights API (no API key, public endpoint)

## Design System

Defined in [tailwind.config.mjs](tailwind.config.mjs). Brutalist aesthetic — thick borders, high contrast.

| Token | Value | Use |
|-------|-------|-----|
| `ink` | `#111111` | Primary text/dark bg |
| `cream` | `#f0ede6` | Light background |
| `paper` | `#e8e4dc` | Secondary bg |
| `yellow` | `#f5e642` | Primary CTA accent |
| `yellow-dark` | `#d4c30a` | Hover state |
| `muted` | `#777777` | Secondary text |

Fonts: **Space Grotesk** (body) and **Space Mono** (labels/metadata), loaded from Google Fonts via BaseLayout.

## Content & Language

The site has been pivoted to **English**, targeting the **EU market** (CTOs, tech leads, startup founders). Primary service: **QA & API Automation** freelancing. Old Bulgarian pages still exist under `/blog/` but are not linked and will be deprecated over time.

Blog posts are standalone static `.astro` files — no CMS, no dynamic routing.

## Blog Articles (EN — active)

8 EN articles under `/blog/` covering QA automation topics:
- `playwright-api-testing-gitlab-ci` — technical deep dive
- `why-api-breaks-in-production-passes-manual-testing` — failure analysis
- `when-does-your-startup-need-qa-automation` — hiring signal checklist
- `qa-automation-cost-in-house-vs-freelancer-vs-agency` — cost comparison
- `api-test-automation-without-qa-engineer` — practical guide
- `qa-automation-saas-startup-minimum` — minimum viable QA
- `test-automation-roi-when-does-it-pay-off` — business case with numbers
- `how-to-hire-qa-automation-freelancer` — hiring guide (written as freelancer)

Blog index at `/blog/` pulls from `src/data/posts.ts` — add new posts there first.

## Cloudflare Worker

`worker.js` runs at the edge (deployed via `npx wrangler deploy`). Handles:
- `/api/chat` — AI assistant (OpenAI)
- `/api/view` — Blog view counter (Cloudflare KV, binding: `BUILDIFY_VIEWS`)

View counter: POST `{ slug }` → increments KV key `views:{slug}` → returns `{ views: N }`. Displayed via `<span id="view-count">` in each blog article header, populated by JS in BaseLayout.astro.

## SEO Tooling

`seo-check.mjs` in project root pulls GSC + GA4 metrics via OAuth2. Run with:
```bash
node seo-check.mjs
```
OAuth token stored in `oauth-token.json` (not committed). One-time auth via `node seo-auth.mjs`.
