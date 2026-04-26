# Grove — grovehealth.org

Static marketing and support site for the Grove iOS app, deployed on Vercel.

## Pages

| Path       | Source file    | Purpose                                        |
| ---------- | -------------- | ---------------------------------------------- |
| `/`        | `index.html`   | Landing page (hero, biome, metrics, FAQ, CTA)  |
| `/support` | `support.html` | Getting started, troubleshooting, contact form |
| `/privacy` | `privacy.html` | Privacy policy (App Review requirement)        |
| `/terms`   | `terms.html`   | Terms of service                               |
| 404        | `404.html`     | Not-found fallback                             |

Shared assets live in `assets/` (`tokens.css` and `biome.js`, copied verbatim from the design bundle).

The site is fully static — no build step, no serverless functions, no environment variables. The contact form on `/support` posts directly to [Formspree](https://formspree.io) from the browser.

## Local development

```sh
npx serve .
```

Open `http://localhost:3000`. The contact form will work end-to-end locally as long as the Formspree endpoint is configured (see below).

## Contact form

The form on `/support` posts to Formspree at `https://formspree.io/f/xkokagro`. The recipient address is configured server-side in the Formspree dashboard — it never appears in the page source.

After deploying, submit one test message and confirm the verification email Formspree sends to the configured recipient inbox. Formspree's free tier allows 50 submissions per month.

To change the form ID, edit the `FORMSPREE_ENDPOINT` constant in `support.html`.

## Deployment

Push to your Git provider connected to Vercel, or:

```sh
npx vercel deploy --prod
```

The site is fully static except for `api/contact.js`, which Vercel detects automatically. No build step.

## Things to confirm before launch

- [ ] **Domain mismatch.** The Tempo iOS app's paywall hardcodes `https://grovehealth.app/privacy` (note `.app` TLD) but this site is hosted at `grovehealth.org`. Either update the in-app URL to point at `.org`, or buy `grovehealth.app` and redirect it here.
- [ ] **Lawyer review of `/privacy` and `/terms`.** These pages are written in plain language and reflect what the Tempo codebase actually does, but they are not a substitute for legal counsel. In particular: the governing-law clause in `/terms` has a placeholder ("California, or the state in which Grove Health is registered") that needs to match your actual entity registration.
- [ ] **App Store CTA.** Currently the `Get Grove` and Coming Soon App Store buttons all link to `#download`. Update to the real App Store URL once the app is live.
- [ ] **OG image.** `og:image` meta tags reference `/og.png` — drop a 1200×630 PNG at the repo root when ready.
- [ ] **Formspree verification.** Submit one test message after deploying and click the verification link Formspree sends to your configured recipient inbox.
- [ ] **Subscription pricing in `/terms`.** Reflects the $30/year hardcoded in `Tempo/app/paywall.tsx` line 116. If you add a monthly tier or change pricing, update accordingly.

## Project structure

```
website/
├── index.html
├── support.html
├── privacy.html
├── terms.html
├── 404.html
├── assets/
│   ├── tokens.css        # design tokens (colors, type, spacing, motion)
│   └── biome.js          # Canvas2D forest renderer
├── package.json          # metadata only — no deps; site is fully static
├── vercel.json
├── .gitignore
└── README.md
```

## Editing the design

The pages share visual language through `assets/tokens.css`. To swap the accent color sitewide, edit `--accent-*` variables there, or set `data-accent="dawn|berry|pine|bark"` on `<html>` for one of the pre-built variants.

The hero biome on the landing page is animated by `assets/biome.js`. The vitality slider in the hero is a real demo control — drag it to see how the forest responds to recovery score.
