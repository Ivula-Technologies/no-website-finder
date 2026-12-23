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

Every hosted copy needs `APP_PASSWORD` (12 or more characters). Every page, search and download then asks for it, and search engines are told not to index the site. A hosted copy with no password stays locked. Never commit the password or exported leads.

### cPanel

Needs **Setup Python App** with Python 3.10 or newer, and about 1 GB of memory for the account.

1. **Domains**: create `finder.ivulatechnologies.com`. Keep its document root separate from the app folder below.
2. **File Manager**: in your home folder, not `public_html`, create `finder-app` and extract the package into it.
3. **Setup Python App > Create Application**: application root `finder-app`, application URL `finder.ivulatechnologies.com`, startup file `passenger_wsgi.py`, entry point `application`.
4. Under **Environment variables**, add `APP_PASSWORD`, then save.
5. Under **Configuration files**, add `requirements.txt`, then **Run Pip Install**.
6. **Restart** the app. In **SSL/TLS Status** run AutoSSL, and in **Domains** turn on **Force HTTPS Redirect**. Signing in only works over https.

Searches are limited to areas of about 530,000 places, which covers 10 miles around almost any city (5 miles for New York) and uses roughly 620 MB. If your plan has more memory, raise `MAX_PLACES`; if searches fail with a 503 or 508 error, lower it.

### Other servers

On Vercel, set `APP_PASSWORD` and redeploy. Elsewhere, also set `HOSTED=1`.

## Data

Business listings and town locations: Overture Maps Foundation. Town data in `data/cities.json.gz` includes data © OpenStreetMap contributors, under the ODbL. `python build_cities.py` refreshes it.
