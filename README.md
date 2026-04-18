```markdown
# EMA Trading Terminal 📈

> A Bloomberg-style trading dashboard for NSE stocks — built for traders who want real strategy, not noise.



---

## What this is

I got tired of juggling five browser tabs — TradingView for charts, a spreadsheet for P&L, Gmail for alerts, and a notepad for trade ideas. So I built one terminal that handles all of it.

EMA Trading Terminal scans NSE stocks every month using a quantitative EMA 200 breakout strategy, shows live prices, tracks your open positions with real P&L, fires alerts when your stop loss or target is hit, and emails you automatically. It looks like a Bloomberg terminal. It runs entirely on Vercel's free tier.

No subscriptions. No bloat. Just a working trading system.

---

## Features

**Strategy Scanner**
- Scans 20+ NSE large-caps every month
- Filters by EMA 200 position (mandatory), RSI 50–78, volume spike ≥1.3×, R:R ≥2:1
- Scores each stock across technical + fundamental signals
- Returns top 3 high-conviction picks — one click adds them to your portfolio

**Live Market Data**
- Real-time prices via Yahoo Finance with proper browser headers (no more 429 blocks)
- Price flash animations — green on rise, red on drop
- Live ticker tape across the top with NIFTY, BANKNIFTY, and your holdings
- Market indices sidebar (NIFTY, BANKNIFTY) with direction indicators

**Stock Search**
- Debounced autocomplete across 100+ NSE stocks — starts working at 2 characters
- No API call needed for suggestions (local NSE list, instant)
- Fetches live CMP, change %, volume, day high/low the moment you select a stock
- Auto-fills entry price into the trade form

**Position Tracker**
- Add trades manually or directly from scanner results
- Tracks entry, stop loss, target, quantity, sector, setup type (BREAKOUT / EMA50_BOUNCE / RETEST)
- Visual price bar showing where current price sits between SL and target
- Live P&L in ₹ and % that updates every 30 seconds

**Alert System**
- BUY alert when price enters your entry zone
- Target Hit and Stop Loss Hit alerts trigger automatically
- Trailing stop alert on 5% pullback from peak
- All alerts stored in MongoDB and shown in the sidebar feed with unread count

**Email Notifications**
- Gmail alerts via App Password (never stores your real password)
- Custom HTML email template for each alert type
- Optional — app works perfectly without it

**Performance Log**
- Manual monthly P&L log with chart
- Overall return since inception

**Trade History**
- Closed trades archived with entry/exit, P&L ₹ and %, win rate

---

## Tech Stack

| Layer | What's Used |
|---|---|
| Frontend | React 18, IBM Plex Mono font, Chart.js |
| Backend | Vercel Serverless Functions (Node.js 18) |
| Database | MongoDB Atlas (Mongoose) |
| Market Data | Yahoo Finance v8 API |
| Indicators | `technicalindicators` (EMA, RSI, MACD, ATR) |
| Email | Nodemailer via Gmail App Password |
| Deployment | Vercel (frontend + API in one repo) |

---

## Getting Started

### Prerequisites

- Node.js 18+
- A free [MongoDB Atlas](https://cloud.mongodb.com) account
- A Gmail account (optional, for email alerts)

### 1. Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/ema-trading-terminal.git
cd ema-trading-terminal
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env
```

Open `.env` and fill in:

```env

MONGODB_URI=mongodb+srv://tradinguser:IDaISDopbfZSk1pT@cluster0.w6bcmpp.mongodb.net/trading?retryWrites=true&w=majority
EMAIL_USER=you@gmail.com
EMAIL_PASS=xxxx xxxx xxxx xxxx
EMAIL_TO=you@gmail.com
TOTAL_CAPITAL=100000
```

> For `EMAIL_PASS`, use a [Gmail App Password](https://myaccount.google.com/apppasswords), not your actual Gmail password. You need 2FA enabled first.

### 3. Run locally

```bash
# Install Vercel CLI if you don't have it
npm install -g vercel

# Start local dev server (handles both React + API routes)
vercel dev
```

Open `http://localhost:3000`

### 4. Verify everything is connected

Visit `http://localhost:3000/api/health` — you should see:

```json
{
  "status": "ok",
  "yahooFinance": "✅ live (RELIANCE.NS)",
  "env": {
    "MONGODB_URI": "✅ set"
  }
}
```

---

## Project Structure

```
ema-trading-terminal/
│
├── api/                        # Vercel serverless functions
│   ├── scanner.js              # POST /api/scanner — runs strategy scan
│   ├── search.js               # GET  /api/search?q= — autocomplete
│   ├── prices.js               # GET  /api/prices — live quotes
│   ├── trades.js               # CRUD /api/trades
│   ├── alerts.js               # CRUD /api/alerts
│   ├── market.js               # GET  /api/market — indices
│   ├── health.js               # GET  /api/health — system status
│   └── email-test.js           # GET  /api/email-test
│
├── lib/                        # Shared backend logic
│   ├── cors.js                 # CORS wrapper for all handlers
│   ├── db.js                   # MongoDB connection + Mongoose models
│   ├── yahoo.js                # Yahoo Finance fetcher (retries, cache, headers)
│   ├── strategy.js             # EMA breakout scanner engine
│   ├── nse-stocks.js           # 100+ NSE stocks for instant autocomplete
│   └── email.js                # Nodemailer with graceful fallback
│
├── src/                        # React frontend
│   ├── App.js                  # Root component — all state lives here
│   ├── api.js                  # All fetch() calls in one place
│   ├── index.css               # Bloomberg terminal styles
│   └── components/
│       ├── UI.js               # Badge, Modal, Toast, Ticker, PriceBar, etc.
│       ├── StockSearch.js      # Debounced autocomplete with live price fetch
│       ├── AddTradeModal.js    # Add/edit trade with R:R preview
│       ├── TradeCard.js        # Live card with flash animation on price change
│       └── Panels.js           # Scanner, Portfolio, History, Alerts, PerfLog tabs
│
├── public/
│   └── index.html
│
├── vercel.json                 # Routing + CORS headers + 30s function timeout
├── package.json
└── .env.example
```

---

## How It Works

### The Scanner

When you click **RUN SCAN**, `api/scanner.js` calls `lib/strategy.js` which does this:

1. Fetches 1 year of daily OHLCV data from Yahoo Finance for 20 NSE stocks — all in parallel via `Promise.allSettled`
2. For each stock, calculates: EMA 200, EMA 50, EMA 20, RSI 14, MACD, ATR 14, volume spike ratio
3. Hard filters: stock must be above 200 EMA, RSI between 38–82, not overextended
4. Assigns a technical score (0–100 across 9 signals)
5. Runs a fundamental gate — checks pre-loaded ROE, ROCE, D/E, FCF, promoter holding data
6. Calculates position size using 1.5% capital risk per trade rule
7. Returns top 3 by combined score, sorted descending

The whole scan runs in 15–25 seconds. A hard 26-second timeout guard ensures Vercel never kills the function mid-scan.

### Live Prices

`lib/yahoo.js` fetches from Yahoo Finance's `v8/finance/chart` endpoint with rotated browser User-Agent headers and proper Referer/Origin — without this, Yahoo returns 429 or empty responses for server-side requests. Results are cached for 90 seconds in memory. The frontend polls every 30 seconds and uses CSS class swaps to flash green or red when a price changes.

### Alerts

Every time a trade's current price is updated via PUT `/api/trades`, `api/trades.js` checks:
- Is price ≥ entry? → BUY alert
- Is price ≥ target? → TARGET alert
- Is price ≤ stop loss? → SL_HIT alert

Alerts are written to MongoDB and polled by the frontend every 15 seconds. Critical alerts (TARGET, SL_HIT) also trigger an email via `lib/email.js`.

### CORS on Vercel

The original codebase used Express `app.listen()` which doesn't work as a Vercel serverless function. Every API call returned a 502 with no CORS headers — the browser showed "Network Error". `lib/cors.js` wraps every handler, returns 200 on OPTIONS preflight immediately, and sets CORS headers on every response.

---

## Usage

### Running the Scanner

1. Go to the **Scanner** tab or click **▶ RUN SCANNER** in the sidebar
2. Wait 15–25 seconds (it's fetching real data for 20 stocks)
3. Results appear as cards with entry, stop loss, target, R:R, RSI, and EMA levels
4. Click **+ ADD TO PORTFOLIO** to add a pick to your positions

### Adding a Trade Manually

1. Click **+ NEW TRADE**
2. Type in the search bar — e.g. "Reliance" or "INFY"
3. Select the stock from the dropdown — live CMP is fetched automatically
4. Entry price pre-fills with current price; adjust if you have a specific level in mind
5. Set your stop loss and target — the R:R ratio previews live
6. Click **ADD POSITION**

### Closing a Trade

1. On any active trade card, click **💰 CLOSE TRADE**
2. Enter exit price and date, choose reason (Target / SL / Manual)
3. The P&L calculates in real time before you confirm
4. Trade moves to History; a CLOSED alert is created and emailed

### Editing Capital

Click the capital amount in the top-right corner of the header → it becomes an editable input → press Enter or ✓ to apply. Position sizing in the scanner and trade form recalculates immediately.

---

## Deployment

The project is designed to deploy as a single Vercel project — React frontend and Node.js API routes live in the same repo.

### 1. MongoDB Atlas setup

- Create a free M0 cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
- Under **Network Access**, add IP `0.0.0.0/0` (required for Vercel)
- Under **Database**, click Connect → Drivers → copy the connection string

### 2. Push to GitHub

```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/YOUR_USERNAME/ema-trading-terminal.git
git push -u origin main
```

### 3. Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) → **New Project** → import your repo
2. Framework: **Create React App**
3. Leave root directory blank
4. Add environment variables:

```
MONGODB_URI     = mongodb+srv://...
TOTAL_CAPITAL   = 100000
EMAIL_USER      = you@gmail.com      (optional)
EMAIL_PASS      = xxxx xxxx xxxx xxxx (optional)
EMAIL_TO        = you@gmail.com      (optional)
```

5. Click **Deploy**

Done. Your app is live in about 2 minutes.

### Verify

```bash
curl https://YOUR-APP.vercel.app/api/health
```

---

## API Reference

| Method | Endpoint | What it does |
|--------|----------|-------------|
| GET | `/api/health` | System status — DB, Yahoo Finance, env vars |
| POST | `/api/scanner` | Run EMA breakout scan |
| GET | `/api/search?q=` | Stock autocomplete |
| GET | `/api/prices` | Live prices for active trades + indices |
| GET | `/api/prices?symbol=X` | Single symbol quote |
| GET | `/api/trades` | All trades |
| POST | `/api/trades` | Create trade |
| PUT | `/api/trades?id=X` | Update trade |
| DELETE | `/api/trades?id=X` | Delete trade |
| POST | `/api/trades?action=close&id=X` | Close trade → history |
| GET | `/api/alerts` | All alerts |
| PUT | `/api/alerts?action=read-all` | Mark all read |
| GET | `/api/market` | NIFTY, BANKNIFTY, VIX |
| GET | `/api/email-test` | Test email configuration |

---

## Troubleshooting

**Scanner shows "Network Error"**
Visit `/api/health` first. If `MONGODB_URI` shows `❌ MISSING`, the env var wasn't saved in Vercel. Go to Project Settings → Environment Variables, add it, then redeploy.

**Scanner returns 0 stocks**
Yahoo Finance rate-limits server-side requests occasionally. Wait 60 seconds and try again. Prices are cached for 90 seconds so rapid retries don't help.

**Prices stuck at 0**
Check `/api/prices?symbol=RELIANCE.NS` directly. If it returns an error, Yahoo is rate-limiting — this clears on its own within a few minutes.

**Emails not sending**
Confirm `EMAIL_PASS` is a Gmail App Password (16 characters, spaces included), not your actual Gmail password. You must have 2-Step Verification enabled. Test with `/api/email-test`.

**Build fails on Vercel**
Run `npm install` locally first to catch missing package errors before they hit CI.

---

## Contributing

If you find a bug or want to add something useful, here's how:

```bash
# Fork the repo, then:
git checkout -b fix/your-fix-name
# make your changes
git commit -m "fix: description of what you fixed"
git push origin fix/your-fix-name
# open a Pull Request
```

A few things I'd welcome help with:
- Screener.in integration for live fundamental data (right now fundamentals are pre-loaded)
- Weekly EMA calculation (currently daily)
- Adding more NSE stocks to the scan list
- Mobile layout improvements

Please open an issue before starting large changes so we're not working on the same thing.

---

## License

MIT — do whatever you want with it. Attribution appreciated but not required.

---

## Acknowledgements

- [technicalindicators](https://github.com/anandanand84/technicalindicators) — clean, well-maintained TA library for Node.js
- [Yahoo Finance](https://finance.yahoo.com) — free market data, even if you have to work around the rate limiting
- Bloomberg Terminal — visual inspiration (from screenshots on the internet, obviously)
- Everyone who's ever built a trading system and open-sourced it — you taught me what not to do as much as what to do

---

<div align="center">

Built with frustration and caffeine by a trader who wanted one less browser tab open.

**[Live Demo](https://ema-terminal.vercel.app/)** · **[Report Bug](https://github.com/Anand9075/ema-trading-terminal/issues)** · **[Request Feature](https://github.com/Anand9075/ema-trading-terminal/issues)**

</div>
```
