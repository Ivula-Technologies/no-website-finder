#!/usr/bin/env bash
# Builds finder-cpanel.zip for cPanel's Setup Node.js App:
#   NEXT_PUBLIC_CONVEX_URL=... NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=... npm run package:cpanel
# Only these two public values go in the package. The mailbox password is entered in cPanel.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${NEXT_PUBLIC_CONVEX_URL:?is missing}" "${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:?is missing}"
env -u CLERK_SECRET_KEY STANDALONE=1 npm run build:web
app=$(mktemp -d)
# In a subfolder, because cPanel wants node_modules in the application root for itself.
mkdir "$app/site"
cp -r apps/web/.next/standalone/. "$app/site"
cp -r apps/web/.next/static "$app/site/apps/web/.next/static"
# HOSTNAME=127.0.0.1 makes Next.js send Clerk's requests round in a loop, so use its default.
echo 'delete process.env.HOSTNAME; require("./site/apps/web/server.js");' > "$app/server.js"
if [ -n "$(find "$app" -name '.env*' -not -path '*/node_modules/*')" ]; then
  echo "Stopped: the build contains an .env file, which may hold secrets." >&2; exit 1
fi
rm -f finder-cpanel.zip
(cd "$app" && zip -qry - .) > finder-cpanel.zip
ls -lh finder-cpanel.zip
