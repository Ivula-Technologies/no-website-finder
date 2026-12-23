# No Website Finder

Finds small US businesses that have no website, with phone, email, social page and address. Save the ones you want, track who you've contacted, and export to Excel or Google Sheets. Email each one a website design made for it, and offer to build something closer to their brand. Private: only the people you list can get in. The design pages (`/p/…`) and opt-out page (`/u/…`) are public, but unlisted.

## Stack

| Layer | Tool |
| --- | --- |
| Database and backend | [Convex](https://convex.dev) (`convex/`): the shared list of saved leads |
| Sign-in | [Clerk](https://clerk.com) |
| Website | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui (`apps/web`) |
| Business data | [Overture Maps](https://overturemaps.org) places, read directly by the website's server. Free, no key |
| Hosting | Vercel, or cPanel's Setup Node.js App |

```
convex/          saved leads, statuses and notes, and who has access
packages/core/   search, filtering, website check and exports (+ tests)
apps/web/        Next.js website
```

## Run it

```bash
npm install
npm test
npm run dev:web        # http://localhost:3000
```

With no keys, `dev:web` runs without sign-in and keeps saved leads in your browser. A deployed site with no keys stays locked.

Whole states, straight to Excel files in `exports/`: `npm run state -- TN GA`, or `npm run state -- ALL`.

## Go live

1. **Convex:** run `npx convex dev` once from the repo root. It creates the project and writes `NEXT_PUBLIC_CONVEX_URL`.
2. **Clerk:** create an application and add a JWT template named `convex` (the Convex preset, which includes `email` and `email_verified`). Under Restrictions, turn off public sign-ups.
3. **Convex dashboard > Environment variables:** set `CLERK_JWT_ISSUER_DOMAIN` (from the Clerk template) and `ALLOWED_EMAILS`.
4. **Vercel > Settings:** set Root Directory to `apps/web`, the framework to Next.js, and the variables in `apps/web/.env.example`. Use `cd ../.. && npx convex deploy --cmd 'npm run build:web'` as the build command, and add a production `CONVEX_DEPLOY_KEY` from Convex.
5. **Domain:** add the subdomain in Vercel, and use a Clerk production instance for it.

**Convex from GitHub:** `.github/workflows/convex-deploy.yml` tests and deploys `convex/` on every push to `main`, so `npx convex deploy` never has to be run by hand. Do step 3 in the **production** deployment first, then create a production deploy key there and save it as the repository secret `CONVEX_DEPLOY_KEY`.

`ALLOWED_EMAILS` is needed in both places: Convex uses it to protect saved leads, and the website to protect searching. If either is empty, nobody gets in.

**cPanel instead of Vercel:** skip step 4. Once Convex is deployed, build the package with the production values:

```bash
NEXT_PUBLIC_CONVEX_URL=... NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=... npm run package:cpanel
```

Extract `finder-cpanel.zip` in the application root of a Setup Node.js App (Node 20.9 or newer, startup file `server.js`), add `CLERK_SECRET_KEY`, `ALLOWED_EMAILS` and the email settings from `apps/web/.env.example` as environment variables there, and restart. Don't press *Run NPM Install*: everything is included. Set `MAX_PLACES` lower if the plan has under 1 GB of memory.

`convex/_generated` is committed so the project typechecks before the first `npx convex dev`; that command regenerates it.

## Emailing designs

In *My leads*, tick businesses and choose *Email a design*. You review the message before anything is sent. Each business gets a page designed for its trade from its public listing, marked as a design idea and not its official website.

- Set `SITE_URL`, `SMTP_*` and `OUTREACH_ADDRESS` (see `apps/web/.env.example`) where the website runs. Until then, sending is off.
- Use a mailbox on your own domain. Resend and similar services don't allow cold email.
- 5 emails go out per 24 hours in the first week, 10 in the second, then 20. Set `OUTREACH_DAILY_LIMIT` in Convex to change it, and raise it slowly.
- Set `OUTREACH_WHATSAPP` to give clients a WhatsApp number, in the signature and as a button on each design.
- An address is never emailed twice, and anyone who opts out is never emailed again. `convex/outreach.ts` enforces both.
- Every email says it is an advertisement and includes your postal address and an opt-out link, as US law (CAN-SPAM) requires.
- *Open in WhatsApp* opens your own WhatsApp with the message written, and you press send. It is never automatic, because WhatsApp bans numbers that send cold messages in bulk.
- No email address? *Copy message* gives you the text to paste into their Facebook page or contact form.

## Autopilot

Finds businesses, checks they have no website, and emails each a design, on weekdays during US working hours. You only hear from it when a business presses *I like it* on its design, or when it stops.

1. Set `AUTOPILOT_SECRET` (24 or more random characters) and `SITE_URL` in the Convex dashboard, and the same `AUTOPILOT_SECRET` where the website runs.
2. Turn it on under *Autopilot*, where you choose the places, business types and message.

It sends 5 emails a day in the first week, 10 in the second, then 20. It turns itself off and emails you if 5 of the last 50 businesses opt out, after 3 problems in a row, or when every place has been covered. `convex/autopilot.ts` holds the schedule and rules, and calls the website's `/api/autopilot` to search and send.

## How it decides a business has no website

A business is kept when no website is listed, or only a profile page such as Facebook. It is then removed if another listing with the same phone or name has a website, its email uses its own domain, it looks like a chain, church, park, school, bank or similar, or the listing is closed or under 50% confidence.

*Double-check for websites* also tries likely addresses such as `joesplumbing.com`, and removes the business if that page shows its phone number, or its name and city.

## Limits

- Some businesses will still have a site the data missed. Use *Google it* before you contact them.
- There are no owners' names or company sizes in the data.
- One search on the website covers up to about 600,000 places. Use `npm run state` for large states.
- Before cold calling, texting or emailing, check the Do Not Call registry, TCPA and CAN-SPAM rules.

Town locations in `apps/web/data/cities.json.gz` come from Overture Maps and include data © OpenStreetMap contributors, under the ODbL.
