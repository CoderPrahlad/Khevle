# Khelv Club ko ek service par deploy karein

User website, admin aur API ek hi Node server par chalte hain. Repository ka root folder select karein jahan package.json, render.yaml, admin, frontend, backend, database aur shared hain.

| Address | Kya khulega |
| --- | --- |
| https://your-domain.com/ | User website |
| https://your-domain.com/login | Login |
| https://your-domain.com/register | Register |
| https://your-domain.com/coder | Admin login |
| https://your-domain.com/api/health | API aur database status |

## 1. Database aur ENV taiyar karein

Existing initialized MySQL database use karein. Render se database host, port aur user accessible hone chahiye. Agar MySQL laptop par hai to pehle complete schema aur data ka backup lekar hosted MySQL par restore karein. Render par localhost aapka laptop nahi hai. Build koi database create, reset ya migrate nahi karta.

### Existing backend/.env se private file

Project root mein PowerShell ya terminal se ye command chalayein. Agar .env.render pehle se hai to seedha us file ko use karein.

```sh
node backend/scripts/render-env.js
```

Is helper ko backend ki dotenv dependency chahiye. Fresh checkout par zarurat ho to pehle npm --prefix backend ci chalayein. Helper backend/.env ko read karke root mein **.env.render** banata hai. Ye terminal par passwords print nahi karta aur existing file overwrite nahi karta. Agar local secrets badle hain to private file ki values bhi update karein.

**.env.render aur backend/.env private hain.** Inhe GitHub, screenshots, public ZIP ya frontend mein share na karein. Sirf hosting dashboard ke Environment section mein import karein. Import se pehle DB_HOST, DB_PORT aur REAL_MONEY_ENABLED check karein. Helper local game mode copy karta hai. Demo deployment ke liye false rakhein. Live DB ke saath doosra test server ya scheduler na chalayein. Staging ke liye separate database use karein.

### Manual copy-paste template

Yehi template render.env.example file mein hai. Placeholder values ko backend/.env ya hosting provider ki actual values se replace karein.

```dotenv
NODE_ENV=production
DB_HOST=YOUR_MYSQL_HOST
DB_PORT=3306
DB_USER=YOUR_MYSQL_USER
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=YOUR_MYSQL_DATABASE
JWT_ACCESS_SECRET=YOUR_ACCESS_SECRET
JWT_REFRESH_SECRET=YOUR_DIFFERENT_REFRESH_SECRET
PROVIDER_KEY_BASE64=YOUR_EXISTING_PROVIDER_KEY
REAL_MONEY_ENABLED=false
```

- JWT_ACCESS_SECRET aur JWT_REFRESH_SECRET alag hone chahiye. Keys badalne par existing sessions dobara login maang sakte hain.
- Existing encrypted provider settings ke liye wahi PROVIDER_KEY_BASE64 rakhein. Fresh installation mein nayi signing keys aur provider key ke liye neeche wali command har value ke liye alag chalayein.
- Agar configured hain to GAME_GATEWAY_URL, GAME_LAUNCH_ORIGINS aur APPROVED_LIVE_PAYMENT_PROVIDER ki existing values bhi rakhein.
- Render PORT khud deta hai. Same origin deployment mein backend URL, VITE_API_URL ya CORS_ORIGINS dene ki zarurat nahi hai.
- DB password mein # ya spaces hon to import ke baad value verify karein.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## 2. Render par deploy karein

### Option A — Web Service aur ENV import

1. Project root ko private Git repository mein push karein. .env files, uploads, backups, dist aur node_modules commit na karein.
2. Render Dashboard mein New → Web Service select karein. Repository aur branch connect karein.
3. Neeche ki settings use karein.

| Setting | Value |
| --- | --- |
| Language | Node |
| Root Directory | Khali chhodein |
| Build Command | npm run build:deploy |
| Start Command | npm start |
| Health Check Path | /api/health |
| Node version | NODE_VERSION ko 22.22.0 set karein |
| Instances | 1 |

4. Environment mein Add variable → Import from .env chunein. Private .env.render ka content import karein. Agar option creation screen par na mile to variables individually add karein. Existing service mein Environment → Edit se bhi import kar sakte hain.
5. Continuously running plan chunein. Round scheduler isi Node process mein chalta hai. Deploy karein aur build logs check karein.
6. Custom domain ke liye Settings → Custom Domains mein domain add karein. Render ke diye hue DNS records domain provider par lagayein. HTTPS active hone ke baad /coder aur /login check karein.

### Option B — Blueprint

Render Dashboard mein New → Blueprint chunein aur same repo ka render.yaml select karein. Is file mein paid Starter plan aur ek instance configured hai. Charges review karein. DB details, provider key aur game mode fill karein. Default DB_PORT 3306 hai. Blueprint JWT keys automatically generate karta hai. Existing keys preserve karni hain to Option A use karein. Ek hi project ke liye dono options deploy na karein.

[Render Environment Variables](https://render.com/docs/configure-environment-variables) · [Blueprint reference](https://render.com/docs/blueprint-spec) · [Web Services](https://render.com/docs/web-services)

## 3. Railway, VPS ya doosri Node hosting

Node 22.12+ ya Node 24 aur npm use karein. Static-only hosting par backend nahi chalega. Hosting dashboard ke variables mein section 1 ki values add karein. VPS par private values backend/.env mein bhi rakh sakte hain. Root ki .env.render sirf import ke liye hai.

```sh
npm run build:deploy
npm run test:web
npm start
```

Host ka PORT use hota hai. Agar PORT set nahi hai to default 5000 hai. VPS par process manager se ek instance run karein aur HTTPS reverse proxy se poore domain ko usi port par forward karein. /coder aur /api prefixes preserve karein. Production mein alag Vite servers start na karein.

## 4. Deployment check

- /api/health mein db ka value up hona chahiye. Sirf status ok se database connectivity confirm nahi hoti.
- /login, /register, /coder aur /wallet refresh karke verify karein. Existing admin credentials use karein.
- DB down ho to host, port, access rules, password aur database name check karein.
- Missing build error ho to root directory aur npm run build:deploy command check karein.
- Android APK uploads ke liye persistent storage path CLUB_APK_DIR aur Android build tools configure karein. Blueprint inhe automatically install nahi karta.
- Local test ke liye installed dependencies ke saath npm run build, npm run test:web aur npm start use karein. Pehle se chal rahe backend aur scheduler ko duplicate na karein.
 

 live testing 
 # Khevle Club --- Complete Live Deployment Guide

GitHub: https://github.com/CoderPrahlad/Khevle

यह guide project की उपलब्ध DEPLOY.md configuration पर आधारित है। Actual repository scripts और hosted database की connectivity independently verify नहीं की गई है। पहले demo mode में deploy करें।

## 1. GitHub और security

Repository root: `D:\PROCESS\khelv-club`। GitHub Settings → Danger Zone में repository Private रखें। `.gitignore` में निम्न entries verify करें:

``` gitignore
node_modules/
.env
.env.*
!.env.example
dist/
build/
*.log
uploads/
backups/
```

PowerShell में `git ls-files` से जांचें कि `.env.render`, `backend/.env`, database backups या credentials tracked नहीं हैं। यदि secrets पहले public repository में push हुए हैं, उन्हें rotate करें; सिर्फ file delete करना पर्याप्त नहीं है।

Code update:

``` sh
git add .
git commit -m "Update Khevle deployment"
git push origin main
```

## 2. Hosted MySQL database

Render Web Service स्वयं MySQL database नहीं बनाती। Aiven (https://aiven.io/) जैसे hosted MySQL provider या अपने VPS पर MySQL इस्तेमाल करें। Provider की current pricing, TLS requirements और connection limits check करें।

1.  Existing local database का schema और data backup लें (MySQL Workbench/phpMyAdmin export या mysqldump)। Backup private रखें।
2.  Hosted MySQL में database बनाकर backup import करें। उदाहरण:

``` sh
mysql -h HOST -P PORT -u USER -p DATABASE
```

MySQL shell में `SOURCE path/to/backup.sql;` चलाएं। Provider की TLS settings लागू करें। Database user को आवश्यक permissions ही दें। Render से database reachable होना चाहिए।

3.  Host, port, username, password और database name सुरक्षित रखें। `localhost` या `127.0.0.1` Render से आपके laptop को refer नहीं करता।
4.  Demo के लिए separate database रखें; एक ही database पर duplicate round scheduler न चलाएं। Build command database migration नहीं करती।

## 3. Environment variables

Project root में `.env.render` पहले से मौजूद है तो उसे इस्तेमाल करें। अन्यथा:

``` sh
npm --prefix backend ci
node backend/scripts/render-env.js
```

Helper existing backend/.env पढ़ता है और private .env.render बनाता है; existing file overwrite नहीं करता। Hosted database की actual details update करें।

``` dotenv
NNODE_ENV=production

DB_HOST=your_mysql_host
DB_PORT=3306
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=your_database_name

JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
PROVIDER_KEY_BASE64=your_provider_key

REAL_MONEY_ENABLED=true
```

DB_PORT को provider के actual port से बदलें। JWT secrets अलग रखें। Fresh installation में प्रत्येक नई key के लिए अलग command चलाएं:

``` sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Existing encrypted provider settings के लिए original PROVIDER_KEY_BASE64 preserve करें। Existing configured GAME_GATEWAY_URL, GAME_LAUNCH_ORIGINS और APPROVED_LIVE_PAYMENT_PROVIDER values जरूरत अनुसार preserve करें। Demo mode में real-money transactions disabled रखें। Render PORT स्वयं देता है। Same-origin setup में VITE_API_URL या CORS_ORIGINS की जरूरत नहीं बताई गई है। Secrets screenshots या GitHub में share न करें।

## 4. Render Web Service create करें

https://dashboard.render.com/ → New → Web Service → GitHub → CoderPrahlad/Khevle → Connect.

  -------------------------------------------------------------------------------------------------------
  Field                               Value
  ----------------------------------- -------------------------------------------------------------------
  Name                                khevle (यदि उपलब्ध हो)

  Language                            Node

  Branch                              main

  Region                              Oregon (US West), या database के नजदीक उपलब्ध region

  Root Directory                      खाली

  Build Command                       npm run build:deploy

  Start Command                       npm start

  Compute                             Free for demo, continuously running plan for continuous scheduler

  Instances                           1
  -------------------------------------------------------------------------------------------------------

Environment Variables → Add from .env / Import from .env → private `.env.render` content paste करें। NODE_VERSION सहित ऊपर की values verify करें। Secret Files अलग से जोड़ने की जरूरत नहीं है।

### Advanced settings

  Field                Value
  -------------------- -------------
  Secret Files         खाली
  Health Check Path    /api/health
  Pre-Deploy Command   खाली
  Auto-Deploy          On Commit
  Included Paths       खाली
  Ignored Paths        खाली

Deploy web service पर क्लिक करें। Logs में build और startup देखें। Free plan inactivity में sleep कर सकता है; scheduler uninterrupted नहीं रहेगा। Free service का local filesystem persistent नहीं मानें। Paid plan के charges पहले review करें।

Alternative: render.yaml के जरिए Blueprint deploy कर सकते हैं, लेकिन project guide के अनुसार उसमें paid Starter configured है। Manual Web Service और Blueprint दोनों एक साथ न चलाएं।

## 5. Live URLs और testing

Render द्वारा दिया गया actual URL इस्तेमाल करें। उदाहरण (यह verified live URL नहीं है):

  Page           URL
  -------------- ----------------------------------------
  User website   https://khevle.onrender.com/
  Login          https://khevle.onrender.com/login
  Register       https://khevle.onrender.com/register
  Admin          https://khevle.onrender.com/coder
  Wallet         https://khevle.onrender.com/wallet
  Health         https://khevle.onrender.com/api/health

Health response में `db` का value `up` होना चाहिए। सिर्फ status ok पर्याप्त नहीं है। Existing admin credentials से login करें। सभी routes refresh करके जांचें। Demo account से testing करें।

## 6. Hostinger custom domain

Render service → Settings → Custom Domains → Add Custom Domain. अपना domain enter करें। Hostinger → Domains → DNS / Nameservers में Render द्वारा दिए गए exact DNS records add करें। Subdomain के लिए सामान्यतः CNAME होता है; root domain के लिए Render द्वारा दिखाया गया A/ALIAS विकल्प इस्तेमाल करें। Target guess न करें। Conflicting records केवल संबंधित hostname के लिए हटाएं; email MX/TXT records न हटाएं। Render में Verify करें और HTTPS certificate active होने का इंतजार करें। फिर /login, /coder और /api/health check करें।

## 7. Common errors

  ------------------------------------------------------------------------------------------------
  Error                               क्या check करें
  ----------------------------------- ------------------------------------------------------------
  Missing script build:deploy         Root Directory blank और root package.json में script

  npm ci failed                       Build logs, lockfile और dependency versions

  Unsupported Node version            NODE_VERSION=22.22.0

  No open ports detected              Server Render के process.env.PORT पर 0.0.0.0 से listen करे

  ECONNREFUSED / ETIMEDOUT            Hosted DB host, port, firewall, TLS

  Access denied for user              DB username/password/permissions

  Unknown database / table missing    Correct database और schema import

  Health check failed                 Startup logs और /api/health

  404 on /coder or refresh            Production frontend/admin build और server routing

  Out of memory                       Build/runtime logs; जरूरत होने पर larger plan

  Uploads disappear                   Persistent storage या external object storage configure करें
  ------------------------------------------------------------------------------------------------

APK uploads के लिए project guide के अनुसार CLUB_APK_DIR persistent path और Android build tools चाहिए; Blueprint इन्हें install नहीं करता।

## 8. Local production testing / VPS alternative

Node 22.12+ या Node 24 और npm के साथ project root में:

``` sh
npm run build:deploy
npm run test:web
npm start
```

Existing backend/scheduler पहले बंद करें। VPS पर private backend/.env या process environment इस्तेमाल करें। Default port 5000 है यदि PORT नहीं दिया गया। HTTPS reverse proxy से पूरे domain को उसी Node server पर forward करें, /coder और /api paths preserve करें। केवल एक process instance चलाएं। Static-only hosting इस backend के लिए पर्याप्त नहीं है।

## 9. Final checklist

-   [ ] GitHub private और secrets untracked
-   [ ] Hosted MySQL initialized और reachable
-   [ ] Environment variables imported
-   [ ] REAL_MONEY_ENABLED=false
-   [ ] Root directory blank; correct build/start commands
-   [ ] Render deployment successful
-   [ ] /api/health में db up
-   [ ] User और admin login verified
-   [ ] HTTPS और custom domain verified (यदि उपयोग किया है)
-   [ ] Database backups और persistent storage requirements reviewed

Official references: https://render.com/docs/web-services ; https://render.com/docs/configure-environment-variables ; https://render.com/docs/blueprint-spec ; https://render.com/docs/custom-domains
