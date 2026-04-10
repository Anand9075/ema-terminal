"use strict";
/**
 * GET    /api/trades          → list all trades
 * POST   /api/trades          → create trade
 * PUT    /api/trades?id=X     → update trade
 * DELETE /api/trades?id=X     → delete trade
 * POST   /api/trades?action=close&id=X  → close trade
 */
const { allowCors }           = require("../lib/cors");
const { connectDB, Trade, Alert } = require("../lib/db");
const { fetchQuote }          = require("../lib/yahoo");
const { sendTradeAlert }      = require("../lib/email");

async function handler(req, res) {
  await connectDB();
  const TradeModel = Trade();
  const AlertModel = Alert();
  const { id, action, status } = req.query;

  /* ── GET ─────────────────────────────────── */
  if (req.method === "GET") {
    const filter = status ? { status } : {};
    const trades = await TradeModel.find(filter).sort({ createdAt: -1 }).lean();
    return res.json(trades);
  }

  /* ── POST ────────────────────────────────── */
  if (req.method === "POST") {
    // Close trade
    if (action === "close" && id) {
      const { exitPrice, exitDate, result } = req.body;
      const trade = await TradeModel.findByIdAndUpdate(id, {
        status:    result || "MANUAL_EXIT",
        exitPrice: Number(exitPrice) || 0,
        closedAt:  new Date(),
      }, { new: true });
      if (!trade) return res.status(404).json({ error: "Trade not found" });

      const pl  = ((Number(exitPrice) - trade.entry) * (trade.qty || 0)).toFixed(0);
      const msg = `${trade.name} closed at ₹${exitPrice} — ${result} | P&L: ₹${pl}`;

      await AlertModel.create({ type:"CLOSED", symbol:trade.name, message:msg,
        severity: Number(exitPrice) >= trade.entry ? "SUCCESS" : "DANGER", price: Number(exitPrice) });
      await sendTradeAlert({ type:"CLOSED", symbol:trade.name, price:exitPrice, message:msg });

      return res.json(trade);
    }

    // Create trade
    const body = req.body;
    if (!body.entry || !body.sl || !body.target) {
      return res.status(400).json({ error: "entry, sl and target are required" });
    }
    body.name   = (body.name || body.symbol || "").replace(".NS","").toUpperCase();
    body.symbol = body.symbol || `${body.name}.NS`;

    // Fetch live price if not supplied
    if (!body.currentPrice) {
      try {
        const q = await fetchQuote(body.symbol);
        if (q?.price) body.currentPrice = q.price;
      } catch {}
    }

    const trade = await TradeModel.create(body);
    return res.status(201).json(trade);
  }

  /* ── PUT ─────────────────────────────────── */
  if (req.method === "PUT") {
    if (!id) return res.status(400).json({ error: "id required" });
    const trade = await TradeModel.findByIdAndUpdate(id, req.body, { new: true, runValidators: false });
    if (!trade) return res.status(404).json({ error: "Trade not found" });

    // Check alerts when price is updated
    await checkAlertsForTrade(trade, AlertModel);

    return res.json(trade);
  }

  /* ── DELETE ──────────────────────────────── */
  if (req.method === "DELETE") {
    if (!id) return res.status(400).json({ error: "id required" });
    await TradeModel.findByIdAndDelete(id);
    return res.json({ ok: true });
  }

  return res.status(405).json({ error: "Method not allowed" });
}

async function checkAlertsForTrade(trade, AlertModel) {
  const p   = trade.currentPrice;
  if (!p)   return;
  const fired = new Set(trade.alertsFired || []);

  if (trade.status === "WAITING" && p >= trade.entry * 0.995 && !fired.has("BUY")) {
    const msg = `Entry triggered — price ₹${p} ≥ entry ₹${trade.entry}`;
    await AlertModel.create({ type:"BUY", symbol:trade.name, message:msg, severity:"SUCCESS", price:p });
    await sendTradeAlert({ type:"BUY", symbol:trade.name, price:p, message:msg });
  }
  if (trade.status === "ACTIVE" && p >= trade.target && !fired.has("TARGET")) {
    const msg = `Target hit — ₹${p} ≥ ₹${trade.target}. Book 50% profit.`;
    await AlertModel.create({ type:"TARGET", symbol:trade.name, message:msg, severity:"SUCCESS", price:p });
    await sendTradeAlert({ type:"TARGET", symbol:trade.name, price:p, message:msg });
  }
  if (trade.status === "ACTIVE" && p <= trade.sl && !fired.has("SL")) {
    const msg = `Stop loss hit — ₹${p} ≤ SL ₹${trade.sl}. Exit immediately.`;
    await AlertModel.create({ type:"SL_HIT", symbol:trade.name, message:msg, severity:"DANGER", price:p });
    await sendTradeAlert({ type:"SL_HIT", symbol:trade.name, price:p, message:msg });
  }
}

module.exports = allowCors(handler);
