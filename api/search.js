"use strict";
/**
 * GET /api/search?q=RELI
 *
 * Returns autocomplete suggestions for stock symbols.
 * Strategy:
 *   1. Instant: filter local NSE_STOCKS list (zero latency)
 *   2. If q.length >= 4: also query Yahoo Finance search (richer results)
 *   3. Merge and deduplicate
 *
 * FIX: Previous version had no search endpoint at all — was causing 404 "Network Error"
 */
const { allowCors }    = require("../lib/cors");
const { searchLocal }  = require("../lib/nse-stocks");
const { searchSymbol } = require("../lib/yahoo");

async function handler(req, res) {
  const q = (req.query.q || "").trim();

  // Local search — always instant
  const local = searchLocal(q);

  if (!q || q.length < 2) {
    return res.json({ results: local, source: "local" });
  }

  // For longer queries, also hit Yahoo Finance (with timeout)
  let remote = [];
  if (q.length >= 3) {
    try {
      const yf = await Promise.race([
        searchSymbol(q + " India NSE"),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000)),
      ]);
      // Prefer NSE stocks (.NS suffix)
      remote = (yf || [])
        .filter(s => s.symbol.endsWith(".NS") || s.symbol.endsWith(".BO"))
        .map(s => ({
          symbol:   s.symbol,
          name:     s.name,
          sector:   "—",
          exchange: s.exchange,
        }));
    } catch { /* silent — fallback to local */ }
  }

  // Merge: local first, then remote extras
  const seen    = new Set(local.map(s => s.symbol));
  const merged  = [...local, ...remote.filter(r => !seen.has(r.symbol))].slice(0, 12);

  return res.json({ results: merged, source: remote.length > 0 ? "merged" : "local" });
}

module.exports = allowCors(handler);
