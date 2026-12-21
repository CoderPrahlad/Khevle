# KHELV CLUB upgrade · 16 December 2026

The current project uses free practice games. Manual INR verification records remain separate. An approved record changes only the member’s payment summary, review history and notification. No game reads this amount. The legacy wallet and reward endpoints stay retired. REAL_MONEY_ENABLED remains false.

## Phase checklist

| Work | Status | Verification |
| --- | --- | --- |
| Inventory and backup | Completed | Local source snapshot and definitions for 35 existing tables. No row export or environment file in the backup. |
| Compact Home and common payment summary | Completed | Player build and Chrome checks for guest access, signed-in controls, approved total, Wallet, Account and Support. |
| Admin navigation and reporting | Completed | Dark navy responsive workspace, date ranges, status filters, charts, CSV downloads, permission-aware navigation and current system metrics. |
| User administration and records | Completed | Profile, recent logins, practice history, tickets, record reviews, approval audit, notifications, moderation, session revocation and access configuration. |
| Catalogue and site publishing | Completed | Internal game metadata, statuses, category artwork, scheduled banner visibility, announcements, theme, VIP, activity and promotion content. |
| Uploads and provider management | Completed for the internal adapter | PNG, JPEG and WebP decoding, metadata removal, WebP output, in-use deletion check, sandbox test and repeatable catalogue synchronization. |
| Practice automation | Completed | Five games, server time, random draws, five-second cutoff, result paging and grading without financial activity. Running scheduler reported zero consecutive failures. |
| Other provider integrations | Blocked | No external adapter or authorized sandbox credentials were supplied. |
| Production OTP delivery | Blocked | The existing OTP helper is for local development. Production phone delivery requires an SMS service. |
| Production validation | Pending | Real-device accessibility and sound, production load, external security review, SMS delivery and a full browser pass with authorized production-like accounts. |

## What changed

- Player entry points in `frontend/src` include `App.jsx`, `main.jsx` and `index.css`. Pages load on demand. Unnecessary background polling is reduced.
- Player components include `Header.jsx`, `Header.css`, `PaymentTotal.jsx`, `Site.jsx`, `Logo.jsx`, `Member.jsx`, `AnnouncementBar.jsx`, `BannerSlider.jsx`, `CategoryStrip.jsx` and `GameCard.jsx`.
- Updated pages include `Home.jsx`, `Home.css`, `Wallet.jsx`, `Account.jsx`, `Activity.jsx`, `Promotion.jsx`, `Lottery.jsx`, `LotteryFrame.jsx`, `LotteryFrame.css`, `LotteryHistory.jsx`, `WinGo.jsx`, `K3.jsx`, `DemoBetSheet.jsx` and `RoundEffects.jsx`. The winged rocket and ticket show the actual winning prediction. No coin bonus is advertised or posted.
- Admin changes under `admin/src` include `App.jsx`, `api.js`, `Users.jsx`, `Dashboard.css`, `Access.jsx`, `Content.jsx`, `Settings.jsx` and `Lottery.jsx`.
- Backend routes in `backend/src/routes` include `admin.js`, `auth.js`, `games.js`, `club.js`, `content.js`, `operations.js`, `studio.js`, `payments.js`, `paymentSettings.js` and `lottery.js`.
- Infrastructure changes include `backend/server.js`, `backend/providers/sandbox.js`, `backend/database/club.js`, `backend/database/catalogue.json`, `backend/database/upgrade.js`, `backend/package.json`, `backend/package-lock.json` and `.gitignore`. Sharp handles server-side image validation.
- Test files are `backend/club.test.js`, `backend/lottery.test.js` and `frontend/site-check.mjs`.

## Test evidence

The local run passed 9 of 9 club API tests and 2 of 2 lottery tests. Chrome checks passed for 25 administrator views at 375 px, desktop dashboard navigation, player pages at 320 px, a 390 px signed-in view and header centering at 1200 px. These rendering checks do not verify every write action in a browser.

Both applications passed `npm.cmd run build`. The backend health endpoint reported an available database and disabled real money. Anonymous requests to the payment summary and administrator profile returned HTTP 401.

The backend tests use connection-scoped temporary MySQL tables based on the installed schema. Registration uses a test code stored in memory. Tests do not use existing member balances or payment rows. No cash transfer or real provider call was tested.

- `node --test club.test.js` covers OTP attempts, registration, password change, refresh, logout, account suspension, permissions, record ownership, duplicate references, approval and rejection, zero game ledger impact, profiles, support, upload validation, deletion, publishing and sandbox sync.
- `node --test lottery.test.js` covers the five games, server-generated results, duplicate entries, scheduling, grading, cutoff, history retention, page 50 and no ledger activity.
- `node site-check.mjs` runs in the frontend directory after both builds. It uses a local Chrome installation and the public development catalogue. Private account and admin responses are test fixtures. The script checks navigation, responsive widths, the payment formatter, K3 confirmation, the WinGo popup and its timer, plus rendering of the admin modules. It does not submit real records.

The Chrome previews use sample account and dashboard data. See [Home](preview/signed.png), [small phone](preview/small.png), [win popup](preview/win.png), [desktop admin](preview/dashboard.png) and [mobile admin](preview/dashboard-mobile.png).

## Operations and limits

- The existing manual payment tables include a unique UTR index. The summary filters by authenticated user and approved status. The header polls every 15 seconds when visible and refreshes on focus. The Wallet history has a manual refresh. The legacy multi-gateway labels were removed because only manual verification is configured.
- The dashboard date selection changes registrations, daily charts, recent activity and the daily CSV. Snapshot counts show current totals. Record CSV exports cover the filtered page. Login, support, game and audit lists show recent records.
- Owner accounts are protected. The Super Admin can set module permissions for non-owner roles. Reviewers need both records.view and records.review. Support staff need users.view plus support.manage or users.manage to reply. Admin logout invalidates all sessions for that administrator. Member reset advice signs the user out and points to the OTP recovery flow. It does not change a password on the user’s behalf.
- Configure images in the relevant editor. The upload limit is 720 KB on the client and 12 megapixels on the server. Saving publishes the image. Remove all references before deleting an unused image. Banner dates use local browser time converted to UTC. Site content refreshes within one minute on visible pages.
- Internal test and sync use the local database. Optional automatic synchronization checks every 15 minutes and only imports missing catalogue rows once due. Game overrides remain intact. The round scheduler uses a database lease and retries at the next 30-second boundary. Public game results retain up to 500 finalized draws per game and timer. Pending picks remain protected.
- External integrations require official free-play documentation, an authorized sandbox account, a reviewed adapter and a successful integration test. Provider secret storage is disabled until a dedicated 32-byte server key is securely provisioned as `PROVIDER_KEY_BASE64`. No external provider was enabled. Configure `VITE_PLAYER_ORIGIN` for the admin launch shortcut when hosting outside localhost.
- The local backup is in `.khelv-backup-20261216-193301` at the project root. Run `node database/upgrade.js` from the backend directory on the existing installed schema. It was executed twice to check repeatability. It adds nullable or defaulted fields, roles, a job state table and an image table. Existing accounts and payment rows were preserved. For rollback, stop the new worker, restore the saved application sources and dependency manifests, and leave the additive fields and tables in place to preserve data. The schema snapshot contains definitions only.

