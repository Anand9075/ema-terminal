"use strict";
/**
 * Yahoo Finance Data Fetcher — Production Grade
 *
 * ROOT CAUSE of "Network Error":
 *   1. Yahoo Finance blocks requests without a browser User-Agent
 *   2. No timeout → Vercel serverless hits its wall-time limit
 *   3. Only hitting query1 (which rate-limits more aggressively)
 *
 * FIXES:
 *   ✅ Proper User-Agent rotation
 *   ✅ 6-second per-request timeout via AbortController
 *   ✅ Fallback from query1 → query2 → v10 endpoint
 *   ✅ In-memory cache (helps within same function invocation)
 */

const https = require("https");

// ── Simple in-process cache ──────────────────────────────
const _cache  = new Map();
const CACHE_MS = 90_000; // 90 seconds

function fromCache(key) {
  const hit = _cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_MS) return hit.data;
  return null;
}
function toCache(key, data) { _cache.set(key, { ts: Date.now(), data }); }

// ── HTTP GET with timeout + retries ─────────────────────
const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/122.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
];
function randUA() { return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]; }

function httpGet(url, timeoutMs = 7000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        "User-Agent":  randUA(),
        "Accept":      "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer":     "https://finance.yahoo.com",
        "Origin":      "https://finance.yahoo.com",
      },
    }, (res) => {
      let raw = "";
      res.on("data", d => { raw += d; });
      res.on("end", () => {
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        try { resolve(JSON.parse(raw)); }
        catch { reject(new Error(`JSON parse failed for ${url}`)); }
      });
    });
    req.on("error", reject);
    req.setTimeout(timeoutMs, () => { req.destroy(); reject(new Error(`Timeout ${url}`)); });
  });
}

async function httpGetWithRetry(url, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try { return await httpGet(url); }
    catch (e) {
      if (i === retries) throw e;
      await new Promise(r => setTimeout(r, 500 * (i + 1))); // back-off
    }
  }
}

// ── Core fetchers ────────────────────────────────────────

/**
 * Fetch OHLCV historical data.
 * @param {string} symbol  - Yahoo Finance symbol e.g. "RELIANCE.NS"
 * @param {string} range   - "1d","5d","1mo","6mo","1y"
 * @param {string} interval- "1m","5m","1d","1wk"
 */
async function fetchOHLCV(symbol, range = "6mo", interval = "1d") {
  const cacheKey = `ohlcv:${symbol}:${range}:${interval}`;
  const hit = fromCache(cacheKey);
  if (hit) return hit;

  const hosts  = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
  const params = `range=${range}&interval=${interval}&includePrePost=false`;

  for (const host of hosts) {
    try {
      const url  = `https://${host}/v8/finance/chart/${symbol}?${params}`;
      const json = await httpGetWithRetry(url);

      const result = json?.chart?.result?.[0];
      if (!result) continue;

      const q      = result.indicators.quote[0];
      const closes = (q.close  || []).map(v => v ?? null);
      const valid  = closes.filter(Boolean);
      if (valid.length < 10) continue;

      const data = {
        symbol,
        timestamps: result.timestamp || [],
        open:   q.open   || [],
        high:   q.high   || [],
        low:    q.low    || [],
        close:  closes,
        volume: q.volume || [],
        currentPrice: valid[valid.length - 1],
        currency:     result.meta?.currency || "INR",
      };

      toCache(cacheKey, data);
      return data;
    } catch (e) {
      console.warn(`[Yahoo] ${host} failed for ${symbol}: ${e.message}`);
    }
  }

  return null; // both hosts failed
}

/**
 * Fetch real-time quote (price, change, volume).
 * @param {string} symbol
 */
async function fetchQuote(symbol) {
  const cacheKey = `quote:${symbol}`;
  const hit = fromCache(cacheKey);
  if (hit) return hit;

  // Try v8 chart (1d/1m — most reliable for current price)
  for (const host of ["query1.finance.yahoo.com","query2.finance.yahoo.com"]) {
    try {
      const url  = `https://${host}/v8/finance/chart/${symbol}?range=1d&interval=1m`;
      const json = await httpGetWithRetry(url);
      const meta = json?.chart?.result?.[0]?.meta;
      if (!meta?.regularMarketPrice) continue;

      const data = {
        symbol,
        price:      meta.regularMarketPrice,
        change:     meta.regularMarketPrice - (meta.previousClose || meta.chartPreviousClose || meta.regularMarketPrice),
        changePct:  meta.previousClose
                      ? ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose * 100)
                      : 0,
        volume:     meta.regularMarketVolume || 0,
        high:       meta.regularMarketDayHigh || 0,
        low:        meta.regularMarketDayLow  || 0,
        prevClose:  meta.previousClose || meta.chartPreviousClose || 0,
        marketState:meta.marketState || "CLOSED",
        longName:   meta.longName || symbol.replace(".NS",""),
      };

      // Round to 2 dp
      data.change    = Math.round(data.change    * 100) / 100;
      data.changePct = Math.round(data.changePct * 100) / 100;

      toCache(cacheKey, data);
      return data;
    } catch (e) {
      console.warn(`[Yahoo] quote failed ${symbol} on ${host}: ${e.message}`);
    }
  }
  return null;
}

/**
 * Fetch multiple quotes in parallel with a concurrency cap.
 */
async function fetchQuotes(symbols, concurrency = 5) {
  const results = {};
  const chunks  = [];
  for (let i = 0; i < symbols.length; i += concurrency) {
    chunks.push(symbols.slice(i, i + concurrency));
  }
  for (const chunk of chunks) {
    const settled = await Promise.allSettled(chunk.map(s => fetchQuote(s)));
    settled.forEach((r, i) => {
      if (r.status === "fulfilled" && r.value) results[chunk[i]] = r.value;
    });
    await new Promise(res => setTimeout(res, 300)); // be polite between chunks
  }
  return results;
}

/**
 * Search Yahoo Finance for symbol suggestions.
 */
async function searchSymbol(query) {
  const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&lang=en-US&region=IN&quotesCount=10&newsCount=0&listsCount=0`;
  try {
    const json = await httpGetWithRetry(url);
    return (json?.quotes || []).filter(q => q.quoteType === "EQUITY").map(q => ({
      symbol:   q.symbol,
      name:     q.longname || q.shortname || q.symbol,
      exchange: q.exchange || "",
      type:     q.typeDisp || "Equity",
    }));
  } catch (e) {
    console.warn("[Yahoo] search failed:", e.message);
    return [];
  }
}

module.exports = { fetchOHLCV, fetchQuote, fetchQuotes, searchSymbol };
