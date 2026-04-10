# EMA Terminal v3 — Complete Fix & Deployment Guide

## Root Causes of All 5 Reported Issues

### Issue 1 — "Network Error" on Scanner
**Root cause:** Vercel serverless functions must export `module.exports = handler`.
Your original Express `app.listen()` server doesn't work as a Vercel function.
Every API call returned a 404 or 502, which the browser shows as "Network Error".

**Fix applied:**
- Rewrote all endpoints as `/api/*.js` Vercel serverless functions
- Each file exports `module.exports = allowCors(handler)`
- Added proper OPTIONS preflight response (was causing CORS block)
- Added 26-second hard timeout guard (Vercel limit is 30s)

### Issue 2 — Scanner returns no results
**Root cause:** Yahoo Finance blocks requests without a browser `User-Agent` header.
Server-side `fetch()` was sending no headers → Yahoo returned 429 or empty response.

**Fix applied:** `lib/yahoo.js` now rotates 3 real browser User-Agent strings,
adds Accept/Referer/Origin headers, retries on failure, and falls back from
`query1` to `query2` finance endpoint.

### Issue 3 — Stock Search not working
**Root cause:** There was no `/api/search` endpoint at all.

**Fix applied:**
- New `api/search.js` endpoint
- New `lib/nse-stocks.js` with 100+ NSE stocks (instant, no API needed)
- `StockSearch.js` React component with 350ms debounce, dropdown, live price fetch on select

### Issue 4 — No Market Data
**Root cause:** `lib/yahoo.js` had no timeout, no retry, no proper headers.
Vercel function hit its wall-time limit → returned 504 → frontend shows "Network Error".

**Fix applied:** All Yahoo Finance calls now have:
- 7-second per-request timeout via `http.get` `setTimeout`
- 2 retries with exponential backoff
- In-memory 90-second cache
- Parallel batch fetching with concurrency cap of 5

### Issue 5 — No Alerts / Email
**Root cause:** `alerts.js` crashed if `EMAIL_USER` was not set.

**Fix applied:** `lib/email.js` checks for credentials before creating transporter.
If not configured → silent no-op, logs to console. No crashes.

---

## Project Structure
```
vercel-app/
├── api/                  ← Vercel serverless functions
│   ├── scanner.js        ← POST /api/scanner
│   ├── search.js         ← GET  /api/search?q=
│   ├── prices.js         ← GET  /api/prices
│   ├── trades.js         ← CRUD /api/trades
│   ├── alerts.js         ← CRUD /api/alerts
│   ├── market.js         ← GET  /api/market
│   ├── health.js         ← GET  /api/health
│   └── email-test.js     ← GET  /api/email-test
├── lib/                  ← Shared backend logic
│   ├── cors.js           ← CORS + OPTIONS handler
│   ├── db.js             ← MongoDB + models
│   ├── yahoo.js          ← Yahoo Finance fetcher (fixed)
│   ├── nse-stocks.js     ← 100+ NSE stocks list
│   ├── strategy.js       ← EMA scanner engine
│   └── email.js          ← Nodemailer (graceful fallback)
├── src/                  ← React frontend
│   ├── App.js            ← Main app
│   ├── api.js            ← All fetch calls (relative URLs)
│   └── components/
│       ├── UI.js         ← Shared components
│       ├── StockSearch.js← Autocomplete search
│       ├── TradeCard.js  ← Live trade card
│       ├── AddTradeModal.js ← Add/Edit with live price
│       └── Panels.js     ← Tab content panels
├── public/
│   └── index.html
├── package.json
├── vercel.json           ← Routing + CORS headers + function config
└── .env.example
```

---

## Deploy in 3 Steps

### Step 1 — MongoDB Atlas (free)
1. Go to https://cloud.mongodb.com → Create free M0 cluster
2. Network Access → Add IP: `0.0.0.0/0`
3. Connect → Drivers → copy connection string
4. Replace `<password>` with your password

### Step 2 — Push to GitHub
```bash
git init
git add .
git commit -m "EMA Terminal v3 - fixed"
git remote add origin https://github.com/YOUR_USERNAME/ema-terminal.git
git push -u origin main
```

### Step 3 — Deploy on Vercel
1. Go to https://vercel.com → New Project → Import your repo
2. Framework: **Create React App**
3. Root Directory: `./` (leave blank)
4. Build: `npm run build` | Output: `build`
5. Add Environment Variables:
   ```
   MONGODB_URI   = mongodb+srv://...
   EMAIL_USER    = you@gmail.com        (optional)
   EMAIL_PASS    = xxxx xxxx xxxx xxxx  (optional, Gmail App Password)
   EMAIL_TO      = you@gmail.com        (optional)
   TOTAL_CAPITAL = 100000
   ```
6. Click Deploy → done in ~2 minutes

---

## Verify Deployment

```bash
# 1. Health check — shows all component statuses
curl https://YOUR-APP.vercel.app/api/health

# Expected output:
# {
#   "status": "ok",
#   "yahooFinance": "✅ live (RELIANCE.NS)",
#   "env": { "MONGODB_URI": "✅ set", ... }
# }

# 2. Test search
curl "https://YOUR-APP.vercel.app/api/search?q=RELI"

# 3. Test live price
curl "https://YOUR-APP.vercel.app/api/prices?symbol=RELIANCE.NS"

# 4. Test scanner (takes 15-25 seconds)
curl -X POST https://YOUR-APP.vercel.app/api/scanner

# 5. Test email (optional)
curl https://YOUR-APP.vercel.app/api/email-test
```

---

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| `Network Error` on scanner | CORS missing or function crashed | Check `/api/health` |
| Scanner returns empty picks | Market in risk-off, or YF rate-limited | Wait 60s and retry |
| `Cannot connect to MongoDB` | Wrong URI or IP not whitelisted | Re-check Atlas Network Access |
| Prices all show 0 | Yahoo Finance rate-limited | Wait 90s, prices are cached |
| Email not sending | App Password wrong | Regenerate at myaccount.google.com/apppasswords |
| Build fails on Vercel | Missing dependency | Run `npm install` locally first |
| Function timeout | Scanner takes >30s | Already handled — 20 stocks with parallel fetch |

---

## Email Setup (Gmail)
1. Enable 2-Step Verification on your Google Account
2. Go to: https://myaccount.google.com/apppasswords
3. Select App: Mail, Device: Other → name it "EMA Terminal"
4. Copy the 16-character password: `xxxx xxxx xxxx xxxx`
5. Set in Vercel: `EMAIL_PASS = xxxx xxxx xxxx xxxx`
6. Test: `curl https://YOUR-APP.vercel.app/api/email-test`

Alerts are sent for: TARGET HIT, STOP LOSS HIT, TRADE CLOSED.
