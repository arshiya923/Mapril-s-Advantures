# Mapril’s Advantures

A couple’s bucket list for GitHub Pages. The public site unlocks a private list using a separate phone number and password for each partner. No separate server or database is needed.

## First visit

Each partner sees **Choose your theme** on their first successful sign-in, including an existing account opening this version for the first time. Select any of 28 illustrated themes. Use **Light**, **Dark**, or **Romantic** to narrow the gallery. Eight romantic options have patterned backgrounds. Use **Preview** to see the app behind the picker, then the arrows to compare themes. **Use theme** saves your choice. Closing without saving leaves the previous appearance unchanged.

To change it later, open **… → Preferences → Change theme**. Theme changes save separately from the language and calendar settings. Your selection follows your signed-in profile across devices without changing your partner’s theme. Local-only profiles keep separate choices on this browser. For an offline shared copy, the normal synchronization and conflict rules apply.

This upgrade uses the same six repository secrets. Deploy the complete folder including `themes.js` and `themes.css`. Close tabs running earlier releases before editing, because an old client may omit the new profile field.

Open **… → Our profiles** and choose your name, nickname, avatar and color. Set the anniversary and preferred currency once for the couple. In shared mode your identity follows your login slot, so keep each person in the same USER_1 or USER_2 slot when rotating secrets. In local mode you can switch between the two profiles manually.

| Section | What to try |
| --- | --- |
| List | Type a title and press Enter. The pencil opens a detailed adventure. Tap the heart beside a plan and use **♥ Both** to find mutual favorites. The star is shared. Search titles, tags, descriptions, people and places. Filter by category, status, season, priority, author or your own likes. |
| Home | Choose a date in the monthly calendar and use **Plan this day** to add an adventure. View upcoming dates, overdue plans, long-term dreams under **Future us**, both savings contributions, funding progress, anniversary countdowns, memories from this day and statistics. The totals use the amounts and distances you enter. Changing the currency label does not convert existing amounts. |
| Date jar | Set optional limits for time, cost and distance. Narrow by setting, mood or mutual favorites. Missing values are excluded when you set a limit. Spin, reroll or schedule the suggestion for today. |
| Map | Enter latitude and longitude in **Place & cover**. Zoom, scroll, filter by year, category, travel wishlist or visited status and select a pin to open the adventure. A bundled world outline keeps coordinates off external map servers. |
| Memories | Check an adventure off, then edit its date, expenses, before and after photos, favorite moment, ratings and reflections. Browse firsts or select **Year in review** for a printable recap with photos and monthly statistics. **Plan again** keeps the original memory. |
| Us | Write a note, set a future reveal date, add a monthly category challenge, create custom badges by category or tag, and view badges and the last 60 changes. The 52 dates challenge counts seven-day periods in the last 364 days. |

In **Planning**, write one checklist item per line. Add a target date and save, then reopen the adventure to download a calendar event. Use **Comments** to add to a dated conversation. Each partner has their own contribution, rating, notes and reflection. All are shared.

In **… → Preferences**, choose a light or dark theme, change the language, or enable Jalali dates. The calendar, date entry, monthly challenges, map years and yearly recaps support Jalali dates. Enter full Jalali dates like `1405/01/01` and challenge months like `1405/01`. The journal keeps individual dates in ISO format for compatibility. Some technical messages remain in English.

## Five-year sessions

**Stay signed in for 5 years** is checked by default. Each browser profile on each device remembers its last successful sign-in independently. The app reopens that partner’s list after a reload or browser restart. The five calendar years run from sign-in and do not restart with each visit. Open **Shared** to see the expiry date.

- Anyone using that browser profile can access the journal. On a borrowed or shared device, uncheck the option before signing in. To switch partners, use **Shared → Sign out**. This removes the remembered session for that browser and closes the shared list in its other tabs. Other devices remain signed in.
- The browser saves a non-exportable Web Crypto key in IndexedDB, the partner slot, a session identifier, an expiry time and, if enabled, an offline key. These keys grant access and must be protected like credentials. The app does not store a plaintext password, phone number or GitHub token in the session. Use a trusted Pages origin and keep other sites on that origin secure.
- The expiry is enforced by the client. Clearing site data, losing browser storage, using private browsing, changing the phone or password, or moving the site can require signing in earlier. A password change takes effect for an online restore after redeploying. If you need to revoke access, change the affected credentials **and** revoke the token and redeploy with a new token. Existing offline copies cannot be remotely erased.
- The GitHub token has its own expiry. Renew it and redeploy before it expires. With unchanged partner credentials and the same website repository ID, replacing the token preserves remembered sessions on the next reload. No additional Actions secrets are required.

## Offline use

1. Open the deployed HTTPS page while connected and install it through a supporting browser's app or home screen menu. Allow the page to finish loading. The public app files and your separate local list work offline.
2. For offline access to the **shared** journal, select **Keep an encrypted offline copy on this device** during a successful online sign-in. Only do this on a device you trust. The browser stores a separately encrypted copy including photos in IndexedDB for that partner. The offline record contains no password or GitHub token. Allow enough storage for your photos.
3. A remembered session opens its saved copy automatically when you reopen offline. Otherwise, choose **Shared list** and sign in with the same phone number and password. Offline edits stay on this device. When connectivity returns, an existing online session checks for pending changes automatically. A remembered offline session reconnects automatically. If needed, reload when online or sign out and sign in again to sync.
4. If GitHub changed too, the app preserves both versions. Use **Export my version** first. **Use GitHub version** replaces your pending draft. Import your exported backup to recover new adventures and manually reconcile edits to existing entries. Keep backups private.
5. To stop offline access, first sync pending changes, then use **Shared → Remove offline copy** while signed in online. Signing out keeps the encrypted record. Remove it before changing credentials or switching data repositories. Removing a GitHub credential cannot erase copies already saved on another device. Clearing site data deletes both offline and local lists, including pending changes.

## Before publishing

Each partner can unlock the same GitHub token. Both partners can extract it and use all its permissions outside this app. Only grant access to a dedicated data repository.

The public vault can be downloaded and password guesses can be tried offline. Generate two different random passwords of at least 20 characters each with a password manager. Never reuse an existing password. The number identifies a partner and is not verified by SMS. Neither phone ownership nor a second factor is verified.

Surprises and time capsules are hidden only in the interface until the chosen date. Both partners can see all content in GitHub and exported backups. The shared login identifies a profile within the app and cannot enforce separate permissions on the underlying files.

## Upgrading the two-login version

Keep all six existing secrets. Export a backup first and close older tabs before deployment. Previous lists and version 1 JSON backups are read automatically and saved in version 2 on the next change. Older adventures show **Together** as author because neither person was recorded. Avoid running old versions after upgrading.

## Upgrading from the shared passphrase

Keep the same private data repository. If you published a shared-passphrase vault, revoke its token and replace it before redeploying. Remove `MAPRIL_PASSWORD` and configure both pairs of credentials below. Previously downloaded vaults cannot be invalidated by changing a password alone.

## Setup

1. Create a **private** GitHub repository for just the data, for example `mapril-data`. Initialize it with a README. Keep it private, allow direct commits to its default branch, and leave unrelated files and workflows out of it.
2. [Create a fine-grained personal access token](https://github.com/settings/personal-access-tokens/new). Set an expiration. Select only the private data repository. Give it **Contents → Read and write** permission, plus the automatic metadata permission. Do not give it access to the website repository.
3. Create a separate website repository with a `main` branch. In **Settings → Pages → Build and deployment**, select **GitHub Actions**. Do not publish directly from the branch.
4. In the website repository, go to **Settings → Secrets and variables → Actions → New repository secret**. Add these six secrets without surrounding quotes.

| Secret | Value |
| --- | --- |
| `MAPRIL_TOKEN` | The fine-grained token from step 2 |
| `USER_1_PHONE` | First partner’s international phone number including country code, e.g. `+12025550123` |
| `USER_1_PASSWORD` | First partner’s generated password |
| `USER_2_PHONE` | Second partner’s distinct international phone number |
| `USER_2_PASSWORD` | Second partner’s distinct generated password |
| `DATA_REPO` | The private repository name in the form `owner/mapril-data` |

5. Push this project's files to the root of the website repository on `main`. Include the hidden `.github/workflows/pages.yml` file. If working from the ZIP, extract it first. Do not upload the ZIP itself, credentials, or JSON backups.
6. Open **Actions → Publish Mapril**. A push to main starts deployment. If you added secrets later, select **Run workflow** on main. Open the HTTPS URL shown by the deployment and enter your own international phone number and password.
7. Add an adventure. Confirm that `mapril.json` appears in the private repository. Open the same Pages URL on your other device and unlock with the other partner’s phone and password.

Only trusted maintainers should be able to change the website or deployment workflow. Protect the main branch. The build only publishes the interface and an encrypted vault. Each phone and password pair derives an independent key with PBKDF2-HMAC-SHA512 (600,000 iterations, stable 16-byte salts scoped to the website repository ID and partner slot). The build encrypts the same token and repository name twice with AES-256-GCM and fresh 12-byte IVs. The public vault has no phone lookup hashes. The browser tries both entries locally. Numbers may contain spaces, parentheses, dashes, Persian or Arabic numerals. Use the country code with + or 00.

## Using the list

- The browser uses the unlocked credential in memory. Open **Shared → Sign out** to end access in this browser. The local list stays separate. A device with an open, unlocked tab can read and edit the list.
- Opening index.html directly gives you local mode. To move old entries, export a backup from the original browser and import it after unlocking the deployed shared list. Backups are plaintext.
- While online and visible, the shared list refreshes every 30 seconds. Open **Shared → Refresh** for an immediate check. If another device saved first, check the latest list before retrying your change.
- GitHub records each save as a commit. Earlier versions, including deleted items, remain in private Git history. The list is limited to 950,000 UTF-8 bytes.
- To revoke access or change the password, **revoke the old token**, issue a new one, update MAPRIL_TOKEN and the affected credentials, and run the deployment again. Renew the token before it expires.

## Storage and recovery

- Compressed JPEGs up to 640 pixels on the longest side are stored under `photos/` in the private data repository. Keep original photos separately. Removing a photo from an adventure leaves the repository file intact. Large collections take longer to open as each image is retrieved separately.
- Git history provides previous shared versions. The menu also lets you export the full journal, including photos. Store exports privately. Importing into a new empty list restores profiles and journal data. Importing into an existing journal adds adventures with new IDs and preserves existing rows and profiles.
- In local mode **Previous local backup** downloads the state before your most recent change. Clearing browser storage deletes local entries and that backup.
- The bundled [Natural Earth land outline](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) is public domain. The app uses no external map tiles, fonts or analytics.

## Local verification

With Node.js 22+, Python, Playwright and Chromium installed, run `python tests/browser.py`. The test builds a temporary site with disposable credentials and simulates GitHub responses. It exercises both logins, matched hearts, scheduling, maps, photos, legacy data, conflict handling, encrypted offline access, local backup, Jalali dates, badges, savings, comments, independent theme selection, offline theme changes, browser restarts, the five-year expiry boundary, opt-out, cross-tab sign-out, credential changes and GitHub token rotation. No live repository or real secret is needed.
