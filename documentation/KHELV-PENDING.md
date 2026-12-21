# KHELV CLUB — Baaki kaam

**16/12/2026 · Local project handover**

Sabse pehle **production SMS OTP** ka setup baaki hai. Uske baad authorized test accounts ke saath player aur admin ka poora browser flow verify karna hai. Neeche diye gaye testing items ko confirmed bugs na samjhein. Inki final verification baaki hai.

## 1. Production SMS OTP — external setup chahiye

- [ ] SMS provider ka authorized account, API documentation aur server-side credentials arrange karein.
- [ ] Registration aur Forgot Password ke liye SMS delivery connect karein. Abhi production mode mein dono OTP requests HTTP 503 return karti hain.
- [ ] Test phone par OTP delivery, expiry, wrong OTP, resend limit aur password reset verify karein.

Relevant files — [auth.js](../backend/src/routes/auth.js) aur [otp.js](../backend/src/utils/otp.js). Credentials ko Markdown, frontend ya screenshots mein na rakhein.

## 2. Player aur admin ki end-to-end testing — pending

Pichhle Chrome checks mein private account aur admin responses ke liye sample data tha. API tests temporary MySQL tables par chale the. Neeche ke checks staging par authorized test accounts ke saath karein.

- [ ] **Player account** — Registration, login, refresh, logout, profile edit aur password reset ka poora flow check karein. Do accounts switch karke confirm karein ki purane user ka data nahi dikhta.
- [ ] **Wallet** — Test payment record submit karke admin se approve aur reject dono cases verify karein. Home, Wallet aur Account mein sirf approved total match hona chahiye. Duplicate UTR reject ho aur practice points par koi asar na pade. Is check ke liye actual money transfer ki zaroorat nahi hai.
- [ ] **Practice games** — WinGo, K3, 5D, TRX WinGo aur Moto Racing mein do test users se alag picks submit karein. Duplicate choice, final 5-second lock, result, correct-pick points aur next round check karein.
- [ ] **Admin monitoring** — Lottery demos mein same round kholkar unique participants, total entries, option counts, UID, submission time aur result ko player history se match karein. Date filters aur pagination bhi check karein.
- [ ] **Admin permissions** — Authorized test roles se sign in karke settings save, read-only access, restricted actions aur audit logs verify karein. Test content ko refresh ke baad player site par check karein.
- [ ] **IST** — Login, notification, payment review, game history aur admin reports mein ek hi event ka time compare karein. IST midnight ke aas-paas date filter bhi check karein.

## 3. Physical phone aur slow network — pending

- [ ] Real phone par countdown sound, mute, touch controls, K3 dice animation, winning popup aur auto-close check karein.
- [ ] Slow network, offline se reconnect, app background se resume aur timer change ke baad board, countdown aur Retry verify karein.
- [ ] Chhoti screen par Wallet footer, keyboard, admin ☰ drawer, text zoom aur accessibility check karein.

## 4. Production release — pending

- [ ] Staging par concurrent users aur round close ke waqt API latency, MySQL connections, duplicate processing aur scheduler restart recovery test karein.
- [ ] Deployment se pehle security review karein. Login sessions, admin permissions, image uploads, CORS aur secret storage cover karein.
- [ ] Target database ka backup aur restore verify karein. Local schema snapshot mein user data ka backup nahi hai. Multiple picks save hone ke baad purani one-pick restriction ka rollback conflict kar sakta hai.
- [ ] Hosting par frontend, admin, backend, HTTPS, API routing aur allowed origins configure karein. Admin game shortcut ke liye `VITE_PLAYER_ORIGIN` set karein.
- [ ] Deploy ke baad health endpoint, database connectivity, scheduler, login aur protected routes verify karein. Production deployment abhi nahi hua hai.

## 5. External game providers — sirf agar add karne hain

Abhi internal sandbox ka connection aur catalogue sync test hua hai. JILI, SPRIBE, PG Soft, Evolution, Pragmatic Play aur CQ9 ke external integrations verified nahi hain.

- [ ] Har selected provider ki official free-play documentation aur authorized sandbox access lein.
- [ ] Provider secrets store karne se pehle dedicated 32-byte backend key `PROVIDER_KEY_BASE64` securely configure karein.
- [ ] Provider-specific adapter implement karke connection, repeat sync, demo launch aur error handling verify karein. Successful test ke baad hi provider enable karein.

## Current limits aur optional features

| Feature | Current status |
| --- | --- |
| Player email login | Disabled hai. Admin email login alag hai. |
| Language | Abhi English configured hai. |
| Top-up coupons | Account screen par option hai, backend support available nahi hai. |
| Extra payment providers | Reference wale extra channels integrate nahi kiye gaye. Existing manual verification use hota hai. |
| Purani practice entries | Exact submission time pehle store nahi hota tha. Missing time ko guess karke backfill na karein. |

**Project ki existing boundary** — `REAL_MONEY_ENABLED=false` rakhein. Practice points aur verified payment records alag hain. Legacy coin wallet, paid wagering, withdrawals aur monetary payouts pending features nahi hain.

Pehle complete hue changes, test commands aur screenshots [KHELV-HANDOVER.md](KHELV-HANDOVER.md) mein hain. Provider aur deployment setup ki details [UPGRADE.md](UPGRADE.md) mein hain.
