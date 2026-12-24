# Deal tracker website

*Working title. The final name must not include the name of the store it tracks.*

A private, phone-first website where the owner and invited friends track prices at an online store: watched items, price history, target prices and drops.

This is an unofficial project. It is not affiliated with or endorsed by the store.

**Status:** the site is locked behind sign-in and ready to receive watchlists, deals, prices and pictures from the extension.

## How it works

```text
Browser extension            Website (Railway)              Phone or any browser
collects prices      --->    pages and API          <--->   views and edits
                                  |
                                  +--> Neon: accounts, watchlists, price history
                                  +--> Backblaze B2: database backups
```

**The website never fetches the store's site.** Prices come only from the companion browser extension or an imported file. They are as fresh as the extension's last visit, so every price shows when it was last seen.

## Services

| Service | Used for |
|---|---|
| [Railway](https://railway.com) | Runs the website and its API |
| [Neon](https://neon.com) | Postgres database |
| [Backblaze B2](https://www.backblaze.com/cloud-storage) | Private storage for database backups |
| ProxyNova | Sends the 6-digit sign-in codes. For personal use only, see [Access](#access) |

- **Backblaze is not needed for the first pages.** It becomes useful once there is real data, because Neon's free plan can only restore the last 6 hours. Product pictures are kept in Neon, not here.

Plans and limits were checked in December 2026. Check them again before relying on them.

## Access

Nothing but the sign-in page is visible without signing in.

- **Admin:** signs in with the code in `ADMIN_CODE`. No e-mail is involved.
- **Everyone else:** signs in with a 6-digit code sent by e-mail. The admin page decides who may: only registered addresses (the default), or anyone who signs up.
- **To sign everyone out,** change `AUTH_SECRET`. Do this, and change `ADMIN_CODE`, if the admin code ever leaks.

**ProxyNova can read every code it sends,** so it could sign in as that person. It is also often busy, and messages may land in spam or never arrive. Before inviting friends, replace it with a regular e-mail service: only [src/lib/mail.ts](src/lib/mail.ts) has to change.

## Files

| File | Contents |
|---|---|
| `docs/HANDOFF.md` (not on GitHub) | Specification: data format, rules, security, decisions. Read this first |
| `docs/EXTENSION_SYNC.md` (not on GitHub) | How the extension connects and sends its data |
| `AGENTS.md` (not on GitHub) | Rules for AI coding agents |
| [src/data/sample-data.json](src/data/sample-data.json) | Made-up test data, shown only with `SAMPLE_DATA=1` |
| [src/lib/accounts.ts](src/lib/accounts.ts) | Rules for sign-in codes, sessions and who may enter |
| [src/lib/data.ts](src/lib/data.ts) | The one place pages load data from |
| [src/lib/sync.ts](src/lib/sync.ts) | Rules for connected extensions, synced data and pictures |
| [src/lib/found-deals.ts](src/lib/found-deals.ts) | Rules for the deals the extension saw while browsing |
| [src/lib/filters.ts](src/lib/filters.ts) | Filters and orders for the watchlist and the deals |
| [src/lib/change-filters.ts](src/lib/change-filters.ts) | Filters and orders for the price changes |
| [src/lib/price-changes.ts](src/lib/price-changes.ts) | Finds changes in a price history |
| [src/lib/categories.ts](src/lib/categories.ts) | Reads categories from product links |
| [src/lib/sync-data.ts](src/lib/sync-data.ts) | Checks everything the extension sends |
| [src/lib/watchlist.ts](src/lib/watchlist.ts) | Checks and cleans imported data |
| [src/lib/deals.ts](src/lib/deals.ts) | Discount, alert and link rules, the same as the extension's |
| [src/lib/store.ts](src/lib/store.ts) | Reads which store is tracked from the environment variables |
| [tests/deals.test.ts](tests/deals.test.ts) | Tests for the deal rules |
| [db/](db/) | Database tables, and the script that creates them |
| `docs/store.js` (not on GitHub) | The extension's storage code, for reference only |
| `docs/email_send_guidence.md` (not on GitHub) | Notes on sending sign-in codes |

## Roadmap

Finish and check each step before starting the next.

- [ ] **1. Prepare:** choose the framework, put the project on GitHub
- [ ] **2. First pages:** watchlist and item pages from the sample data, running locally
- [ ] **3. Go online:** deploy those pages to Railway, still with sample data only
- [ ] **4. Database:** connect Neon and create the tables
- [ ] **5. Accounts:** e-mailed sign-in codes, sessions, account deletion
- [ ] **6. Backups:** back up Neon to Backblaze daily and test a restore
- [ ] **7. Sync:** settings screen, then sync with the extension
- [ ] **8. Friends:** invite one, fix what comes up, then invite the others

Personalization comes later. See the build order in `docs/HANDOFF.md`.

## Service setup

Do each part when the roadmap reaches it. Menu names may change.

### Railway (step 3)

1. Sign in at [railway.com](https://railway.com) with GitHub.
2. Create a project, choose to deploy from a GitHub repository, and select this one.
3. In the service's settings, under networking, generate a public domain.
4. Open that address on a phone and check the pages.

After this, each push to the main branch deploys automatically.

### Neon (step 4)

1. Create a project at [neon.com](https://neon.com), in the region closest to the Railway service.
2. Open **Connect** and copy both connection strings: pooled for the website, direct for table changes and backups.
3. Put them in the local `.env` and in Railway's variables. **Both use the same database, so local work touches the live data.**
4. In Railway, set the service's pre-deploy command to `npm run migrate`. Each deployment then updates the tables first, and stops if that fails.

To change the tables, add a new numbered file to [db/migrations/](db/migrations/). Never edit one that has been applied.

### Backblaze B2 (step 6)

1. Create an account at [backblaze.com](https://www.backblaze.com). **Choose the region carefully:** an account's buckets all stay in its region.
2. Create a bucket and set it to **Private**.
3. Create an application key limited to that bucket. Do not use the master key.
4. Copy the key straight away, because it is shown only once. Save it in the local `.env`.
5. In the Railway project, add a second service from the same repository, named `backup`:
   - **Variables:** `DATABASE_URL_DIRECT` and the four `B2_` ones
   - **Start command:** `npm run backup`
   - **Cron schedule:** `0 8 * * *` (daily at 08:00 UTC)
   - No public domain and no pre-deploy command

Backups older than 30 days are deleted, but only after a new one has been saved and checked. Sessions, codes and pictures are not saved. After a restore, people sign in and connect the extension again, and it sends the pictures again.

**To restore:**

1. Create a new, empty database in Neon. The script refuses one that already has tables.
2. Put its direct connection string in `.env` as `RESTORE_DATABASE_URL`.
3. Run `npm run restore` to list the backups, then `npm run restore -- <name>`.
4. Check the data, then point `DATABASE_URL` and `DATABASE_URL_DIRECT` at the new database.

## Environment variables

Keep local values in a file named `.env`, which Git ignores. Put live values in Railway's **Variables** tab. Never put them in code, chat messages or screenshots.

These names are provisional until the code exists.

| Variable | Value | Needed from |
|---|---|---|
| `STORE_NAME` | The store's name, shown in the "unofficial project" line. Optional | Step 3 |
| `STORE_URL` | The store's address, such as `https://www.example.com`. Product links work only with it | Step 3 |
| `DATABASE_URL` | Neon pooled connection string | Step 4 |
| `DATABASE_URL_DIRECT` | Neon direct connection string | Step 4 |
| `ADMIN_CODE` | The admin's sign-in code: long and random, at least 16 characters | Step 5 |
| `AUTH_SECRET` | A random value of at least 32 characters that protects codes and sessions | Step 5 |
| `B2_ENDPOINT` | Such as `https://s3.<region>.backblazeb2.com` | Step 6 |
| `B2_BUCKET` | Bucket name | Step 6 |
| `B2_KEY_ID` | Application key ID | Step 6 |
| `B2_APPLICATION_KEY` | Application key | Step 6 |
| `RESTORE_DATABASE_URL` | An empty database to restore into. Local only | When restoring |

**The code never names the store.** Keep its name, address, real products and house brands out of code, tests, sample data and commit messages.

If a secret is ever committed or shared, replace it at the service. Deleting the file is not enough.

## Development

The website uses [Next.js](https://nextjs.org) with TypeScript for both pages and API.

| Command | Does |
|---|---|
| `npm install` | Install dependencies (Node 22.18 or newer) |
| `npm run dev` | Run locally at http://localhost:3000 |
| `npm test` | Run the tests |
| `npm run lint` | Check code style |
| `npm run typecheck` | Check types |
| `npm run build` | Build for production, including the type check |
| `npm start` | Run the production build |
| `npm run migrate` | Create or update the database tables |
| `npm run backup` | Save the database to Backblaze and delete backups older than 30 days |
| `npm run restore` | List the backups, or restore one into an empty database |

Set `SAMPLE_DATA=1` to show the made-up items instead of the signed-in person's own.

## Privacy

- Watchlists, clothing sizes and the deals someone came across are personal. Each person can reach only their own data.
- People can export their data or delete their account.
- The site has no third-party scripts or analytics.
- The server's owner can technically read stored data. Friends must be told this.
- Never commit real watchlists, saved store pages or secrets.
