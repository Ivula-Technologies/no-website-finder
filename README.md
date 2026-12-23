# No Website Finder

Finds small US businesses that have no website, with phone, email, social page and address, and exports them to Excel or Google Sheets. Free, with no API key or account.

## Start it

1. Install [Python](https://www.python.org/downloads/) 3.10 or newer.
2. Windows: double-click `start.bat`. Mac: right-click `start.command` and choose Open.
3. The app opens at http://localhost:8765.

**Google Sheets:** click *Copy for Google Sheets*, open a new sheet, click A1 and paste.

**Whole states without the browser** (use `.venv\Scripts\python` on Windows):

    .venv/bin/python bulk.py TN GA
    .venv/bin/python bulk.py ALL

## How it decides a business has no website

Data comes from [Overture Maps](https://overturemaps.org) places, and the app always uses the newest release. A business is kept when no website is listed, or only a profile page such as Facebook or Linktree. It is then removed if:

- another listing with the same phone or name does have a website
- its email uses its own domain (`joe@joesplumbing.com`)
- it looks like a chain, or is a church, park, school, bank, government office or similar
- it is marked closed, or the listing confidence is under 50%

*Double-check for websites* also tries likely addresses such as `joesplumbing.com`, and removes the business if that page shows its phone number, or its name and city. It checks the businesses shown on screen (up to 1,000).

## Limits

- Some businesses will still have a site the data missed. Use the *Google it* link before you contact them.
- The data has business contacts, not owners' names, and nothing about company size. "Small" means chains are filtered out.
- Before cold calling, texting or emailing, check the rules that apply to you: the Do Not Call registry, TCPA and CAN-SPAM.

## Hosting it privately

On Vercel, set `APP_PASSWORD` (12 or more characters) in the project's environment variables, then redeploy. On other servers also set `HOSTED=1`. Every page, search and download then needs the password, and search engines are told not to index it. A hosted copy with no password stays locked. Never commit the password or exported leads.

The Vercel copy handles cities and smaller states. Large states such as California need about 4 GB of memory, so run those on your own computer.
