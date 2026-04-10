"use strict";
/**
 * GET /api/prices           → all active-trade prices + indices
 * GET /api/prices?symbols=X,Y,Z  → specific symbols
 * GET /api/prices/[symbol]  → single symbol (handled by /api/price.js)
 */
const { allowCors }   = require("../lib/cors");
const { fetchQuotes, fetchQuote } = require("../lib/yahoo");
const { connectDB, Trade } = require("../lib/db");

async function handler(req, res) {
  const { symbols, symbol } = req.query;

  // ── Single symbol shorthand ──
  if (symbol) {
    const q = await fetchQuote(symbol.toUpperCase());
    if (!q) return res.status(404).json({ error: `No data for ${symbol}` });
    return res.json(q);
  }

  // ── Explicit symbol list ──
  if (symbols) {
    const syms   = symbols.split(",").map(s => s.trim().toUpperCase()).filter(Boolean);
    const prices = await fetchQuotes(syms);
    return res.json({ prices, updated: new Date().toISOString() });
  }

  // ── Default: active trades + indices ──
  let tradeSym = [];
  try {
    await connectDB();
    const TradeModel = Trade();
    const trades = await TradeModel.find({ status: { $in: ["ACTIVE","WAITING"] } }, "symbol name");
    tradeSym = trades.map(t => t.symbol || `${t.name}.NS`);
  } catch (err) {
    console.warn("[Prices] DB unavailable:", err.message);
  }

  const allSymbols = [...new Set([...tradeSym, "^NSEI", "^NSEBANK", "^INDIAVIX"])].filter(Boolean);
  const prices     = await fetchQuotes(allSymbols);

  return res.json({ prices, updated: new Date().toISOString() });
}

module.exports = allowCors(handler);
