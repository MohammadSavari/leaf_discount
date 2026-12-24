# Deal tracker website

*Working title. The final name must not include the name of the store it tracks.*

A private, phone-first website where the owner and invited friends track prices at an online store: watched items, price history, target prices and drops.

This is an unofficial project. It is not affiliated with or endorsed by the store.

**Status:** planning. There is no website code yet, only the specification, sample data and shared deal rules in [docs/](docs/).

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
| [docs/HANDOFF.md](docs/HANDOFF.md) | Specification: data format, rules, security, decisions. Read this first |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents |
| [docs/sample-data.json](docs/sample-data.json) | Test data for building the pages |
| [docs/deals.js](docs/deals.js) | Discount, alert and history rules shared with the extension |
| [docs/deals.test.js](docs/deals.test.js) | Tests for those rules |
| [docs/store.js](docs/store.js) | The extension's storage code, for reference only |
| [docs/email_send_guidence.md](docs/email_send_guidence.md) | Notes on sending sign-in codes |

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

Personalization comes later. See [the build order](docs/HANDOFF.md#10-build-order).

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
2. Create a second branch named `development`, so local work never touches real data.
3. Open **Connect** and copy both connection strings for each branch: pooled for the website, direct for table changes and backups.
4. Put the `development` strings in the local `.env` and the main branch's strings in Railway's variables.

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
| `DATABASE_URL` | Neon pooled connection string | Step 4 |
| `DATABASE_URL_DIRECT` | Neon direct connection string | Step 4 |
| `EMAIL_API_KEY` | Key from the e-mail service | Step 5 |
| `EMAIL_FROM` | Address that sends the codes | Step 5 |
| `B2_ENDPOINT` | Such as `https://s3.<region>.backblazeb2.com` | Step 6 |
| `B2_BUCKET` | Bucket name | Step 6 |
| `B2_KEY_ID` | Application key ID | Step 6 |
| `B2_APPLICATION_KEY` | Application key | Step 6 |

If a secret is ever committed or shared, replace it at the service. Deleting the file is not enough.

## Development

Run, test and lint commands will be added here once the framework is chosen.

## Privacy

- Watchlists and clothing sizes are personal. Each person can reach only their own data.
- People can export their data or delete their account.
- The site has no third-party scripts or analytics.
- The server's owner can technically read stored data. Friends must be told this.
- Never commit real watchlists, saved store pages or secrets.
