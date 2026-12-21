# KHELV CLUB handover

**16/12/2026 · Local workspace · D:\PROCESS\khelv-club**

Yeh report latest targeted fixes aur admin ke ☰ menu ke kaam ko cover karti hai. Pehle wale upgrade ka record [UPGRADE.md](UPGRADE.md) mein hai. Dono reports mein antar ho toh latest fixes ke liye yeh file dekhein.

**Stop point** — Wallet footer ki spacing aur final browser check complete hue. Is report ke baad koi additional implementation ya deployment nahi kiya gaya.

## Local links

- [Website](http://localhost:5173/) · [Account](http://localhost:5173/account) · [Wallet](http://localhost:5173/wallet) · [WinGo](http://localhost:5173/game/wingo)
- [Admin panel on the screenshot port](http://localhost:5175/) · [Admin on the default port](http://localhost:5174/) · [Backend health](http://localhost:5000/api/health)

Local check ke waqt dono admin ports par updated admin app mil rahi thi. Protected screens ke liye apna existing login use karein. Is file mein credentials, tokens ya payment details nahi hain.

## Completed changes

| Area | Kya badla |
| --- | --- |
| Admin ☰ menu | Sidebar hide hone par main panel zero-width grid column mein chala jata tha. Ab desktop par available width use karta hai. Mobile drawer bahar tap karne, Escape dabane ya module select karne par band hota hai. |
| Date aur time | MySQL session aur Node driver ko UTC par align kiya. Shared formatter Asia/Kolkata mein DD/MM/YYYY aur hh:mm:ss AM/PM dikhata hai. Account, payment history, login activity, game history, reports, logs aur publishing dates update kiye. Dashboard daily counts IST midnight se calculate hote hain. |
| Account | Saved profile available ho toh turant dikhta hai. Profile, inbox aur verified total alag refresh hote hain. Practice details history ya statistics kholne par load hoti hain. Duplicate initial loading messages hata diye. |
| Round loading | Initial skeleton, request timeout, retry aur background refresh add kiye. Current round load karne ke liye har request ko poori settlement job ka wait nahi karna padta. Timer server time se sync hota hai aur tab visible hone par refresh hota hai. |
| Practice entries | Ek round mein alag options confirm kar sakte hain. Same choice dobara save nahi hoti. Last 5 seconds mein entry band hoti hai. Failed submission ke baad doosri choice select kar sakte hain. History aur winning popup mein har choice ki alag identity hai. |
| Game header | WinGo, K3, 5D, TRX WinGo aur Moto Racing par title, back, rules, history aur practice points hain. Ek correct free pick ko ek practice point maana hai. Score us game ke correct free picks se calculate hota hai. |
| Wallet | Reference ke hisaab se gradient amount card, UPI-QR aur UPI app selection, amount presets, clear button, instructions, history aur sticky action bar update ki. Existing manual verification aur UTR flow preserve kiya. Website par verified total authenticated payment summary se aata hai. |
| Admin login | Dark blue KHELV CLUB card, email, password visibility, validation, pending state aur error messages. Existing admin authentication aur permissions use hote hain. |
| Lottery monitoring | Admin mein **Lottery demos** kholkar game tab aur duration select karein. Live round ID, start/end, countdown, unique participants, entry count, option-wise counts aur scheduler status dikhte hain. UID, nickname ya choice search kar sakte hain. Participant row expand karne par submission time milta hai. Completed rounds mein date range, pagination aur View round available hain. |
| Automation | Round scheduling, restart par pending batches, duplicate protection, settings save par enabled durations ka initialization aur transient errors par retry. Results secure server randomness se generate hote hain. |

## Data aur migration

- **REAL_MONEY_ENABLED=false** unchanged hai. Practice points ka cash value nahi hai. Approved payment records practice entries ko fund nahi karte. Legacy coin wallet restore nahi kiya.
- Existing database par `backend/database/practice.js` apply hua. Dobara run karne par **Practice schema current** mila. Database reset nahi kiya. Payment settings overwrite nahi ki.
- `demo_picks` mein nullable `submitted_at DATETIME(3)`, `round_entries` index aur `unique_choice(user_id, game, seconds, closes_at, choice)` add hue. Purana `one_pick` index replace hua. Fresh installations ke liye `database/lottery.sql` bhi update hua.
- Purani entries ka exact submission time pehle store nahi hota tha. Isliye missing time ko unavailable dikhaya hai ya draw time ko alag label diya hai. Purane timestamps ko shift ya backfill nahi kiya.
- `--rollback` purani one-pick restriction tabhi restore karta hai jab multiple entries ki wajah se conflict na ho. Conflict ho toh script rukti hai. Timestamp data aur reporting index preserve rehte hain.
- Existing public result history ki limit har game aur timer ke liye 10 rows × 50 pages hai. Is handover mein koi manual data cleanup nahi kiya gaya.

## Actual test results

| Check | Result |
| --- | --- |
| Frontend production build | PASS |
| Admin production build | PASS |
| Shared IST tests | 2/2 PASS. Midnight, noon, UTC conversion aur publishing round-trip |
| Club API tests | 9/9 PASS. Login, registration, admin access, profile, scoped history, payment ownership, duplicate UTR, approval aur audit |
| Lottery API tests | 2/2 PASS. Paanchon games, multiple choices, duplicates, cutoff, automatic grading, next round, pause, monitor permission, participant counts, date filter aur page 50 |
| Chrome browser checks | PASS. Final run exit code 0. Player pages 320px par aur 25 admin modules 375px par check hue |
| Desktop ☰ regression | PASS. 1380px viewport par expanded content 1148px aur collapsed content 1380px. 1920px par collapsed Lottery demos content 1920px tha |
| Browser interaction | PASS. Account IST with Los Angeles browser timezone, Wallet footer alignment, history, retry after failed round load, visible board on failed refresh, TRX rollover, K3 multiple picks, 5D failed submission recovery, admin login visibility toggle aur five game tabs |
| Backend aur scheduler | Health check par DB up aur real money disabled. Read-only snapshot mein 5 games × 5 open timers, 0 overdue rounds aur 0 consecutive scheduler failures |

Backend integration tests connection-scoped temporary MySQL tables par chale. Chrome mein private player aur admin responses ke liye sample data use hua. Screenshots mein dikhne wale amounts aur participant counts test examples hain. Live dashboard ki queries database se records leti hain.

## Screenshots

[Admin sidebar collapsed](preview/collapsed.png) · [Lottery desktop](preview/lottery-admin.png) · [Lottery mobile](preview/lottery-mobile.png) · [Admin login](preview/admin-login.png) · [Wallet](preview/wallet.png) · [WinGo](preview/practice.png) · [Win popup](preview/win.png)

## Changed files in this step

| Folder | Files |
| --- | --- |
| shared | `ist.mjs`, `ist.test.mjs` |
| backend | `config/db.js`, `database/practice.js`, `services/club.js`, `club.test.js`, `lottery.test.js` |
| backend/src/routes | `club.js`, `content.js`, `lottery.js`, `operations.js`, `roundMonitor.js` |
| database | `lottery.sql` |
| frontend | `vite.config.js`, `site-check.mjs`, `src/App.jsx`, `src/api/client.js`, `src/layouts/AppLayout.jsx` |
| frontend/src/components | `Member.jsx`, `PaymentTotal.jsx` |
| frontend/src/pages | `Account.jsx`, `Account.css`, `Wallet.jsx`, `Wallet.css`, `DemoBetSheet.jsx`, `K3.jsx`, `WinGo.jsx`, `Lottery.jsx`, `Lottery.css`, `LotteryFrame.jsx`, `LotteryFrame.css`, `LotteryHistory.jsx`, `RoundEffects.jsx` |
| admin | `vite.config.js` |
| admin/src | `Access.jsx`, `api.js`, `App.jsx`, `Content.jsx`, `Dashboard.css`, `Login.css`, `Lottery.css`, `Lottery.jsx`, `Settings.jsx`, `Users.jsx`, `WalletPanel.jsx` |
| documentation | `KHELV-HANDOVER.md` and browser screenshots in `preview/` |

## Re-run checks from the project root in PowerShell

```powershell
node --test shared/ist.test.mjs
Push-Location backend
node --test club.test.js
node --test lottery.test.js
Pop-Location
Push-Location admin
npm.cmd run build
Pop-Location
Push-Location frontend
npm.cmd run build
node site-check.mjs
Pop-Location
```

Browser check ko local Chrome, dono production builds aur port 5000 par running backend chahiye. MySQL integration tests ko installed schema aur temporary table access chahiye.

## Verification still open

- Physical phone par sound, touch aur slow-network behaviour manually verify nahi hua.
- Real player/admin accounts ke saath complete end-to-end browser flow, live UPI transfer, production load testing aur deployment nahi kiye gaye.
- Reference mein dikhne wale extra payment providers add nahi kiye. Configured manual verification hi use hota hai.
- External provider integrations aur production SMS OTP ka purana status [UPGRADE.md](UPGRADE.md) mein documented hai. Is targeted pass mein un par kaam nahi kiya.
