# Deal tracker website

*Working title. The final name must not include the name of the store it tracks.*

A private, phone-first website where the owner and invited friends track prices at an online store: watched items, price history, target prices and drops.

This is an unofficial project. It is not affiliated with or endorsed by the store.

**Status:** the watchlist and item pages are online with sample data. The database tables exist, but the pages do not use them yet. There is no sign-in or sync.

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
| E-mail service, not chosen | Sends the 6-digit sign-in codes |

- **Backblaze is not needed for the first pages.** It becomes useful once there is real data, because Neon's free plan can only restore the last 6 hours. Do not use it to keep the store's product pictures without permission.
- **Use an e-mail service with an HTTPS API.** Railway blocks ordinary e-mail sending (SMTP) below its Pro plan.

Plans and limits were checked in December 2026. Check them again before relying on them.

## Files

| File | Contents |
|---|---|
| `docs/HANDOFF.md` (not on GitHub) | Specification: data format, rules, security, decisions. Read this first |
| `AGENTS.md` (not on GitHub) | Rules for AI coding agents |
| [src/data/sample-data.json](src/data/sample-data.json) | Test data the pages show for now |
| [src/lib/data.ts](src/lib/data.ts) | The one place pages load data from |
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
4. Copy the key straight away, because it is shown only once. Save it in Railway's variables.

## Environment variables

Keep local values in a file named `.env`, which Git ignores. Put live values in Railway's **Variables** tab. Never put them in code, chat messages or screenshots.

These names are provisional until the code exists.

| Variable | Value | Needed from |
|---|---|---|
| `STORE_NAME` | The store's name, shown in the "unofficial project" line. Optional | Step 3 |
| `STORE_URL` | The store's address, such as `https://www.example.com`. Product links work only with it | Step 3 |
| `DATABASE_URL` | Neon pooled connection string | Step 4 |
| `DATABASE_URL_DIRECT` | Neon direct connection string | Step 4 |
| `EMAIL_API_KEY` | Key from the e-mail service | Step 5 |
| `EMAIL_FROM` | Address that sends the codes | Step 5 |
| `B2_ENDPOINT` | Such as `https://s3.<region>.backblazeb2.com` | Step 6 |
| `B2_BUCKET` | Bucket name | Step 6 |
| `B2_KEY_ID` | Application key ID | Step 6 |
| `B2_APPLICATION_KEY` | Application key | Step 6 |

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

Set `SAMPLE_DATA=empty` to see the pages with no data.

## Privacy

- Watchlists and clothing sizes are personal. Each person can reach only their own data.
- People can export their data or delete their account.
- The site has no third-party scripts or analytics.
- The server's owner can technically read stored data. Friends must be told this.
- Never commit real watchlists, saved store pages or secrets.
