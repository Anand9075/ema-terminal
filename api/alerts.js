"use strict";
/**
 * GET    /api/alerts           → list alerts
 * GET    /api/alerts?since=ts  → alerts since timestamp
 * PUT    /api/alerts?action=read-all → mark all read
 * DELETE /api/alerts?id=X      → delete one
 */
const { allowCors }         = require("../lib/cors");
const { connectDB, Alert }  = require("../lib/db");
const { sendTradeAlert }    = require("../lib/email");

async function handler(req, res) {
  await connectDB();
  const AlertModel = Alert();
  const { id, action, since, unread } = req.query;

  if (req.method === "GET") {
    const filter = {};
    if (since)  filter.createdAt = { $gt: new Date(Number(since)) };
    if (unread) filter.read      = false;
    const alerts = await AlertModel.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    return res.json(alerts);
  }

  if (req.method === "PUT") {
    if (action === "read-all") {
      await AlertModel.updateMany({ read: false }, { read: true });
      return res.json({ ok: true });
    }
    if (id) {
      await AlertModel.findByIdAndUpdate(id, { read: true });
      return res.json({ ok: true });
    }
    return res.status(400).json({ error: "id or action=read-all required" });
  }

  if (req.method === "POST") {
    const alert = await AlertModel.create(req.body);
    // Send email for critical alerts
    if (["TARGET","SL_HIT"].includes(req.body.type)) {
      const sent = await sendTradeAlert({
        type: req.body.type, symbol: req.body.symbol,
        price: req.body.price, message: req.body.message,
      });
      if (sent) await AlertModel.findByIdAndUpdate(alert._id, { emailSent: true });
    }
    return res.status(201).json(alert);
  }

  if (req.method === "DELETE") {
    if (!id) return res.status(400).json({ error: "id required" });
    await AlertModel.findByIdAndDelete(id);
    return res.json({ ok: true });
  }

  return res.status(405).json({ error: "Method not allowed" });
}

module.exports = allowCors(handler);
