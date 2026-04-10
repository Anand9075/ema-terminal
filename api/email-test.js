"use strict";
const { allowCors }    = require("../lib/cors");
const { sendTradeAlert } = require("../lib/email");

async function handler(req, res) {
  const configured = !!(process.env.EMAIL_USER && process.env.EMAIL_PASS);
  if (!configured) {
    return res.json({
      sent: false,
      configured: false,
      hint: "Set EMAIL_USER and EMAIL_PASS in Vercel Environment Variables. EMAIL_PASS must be a Gmail App Password.",
    });
  }
  const sent = await sendTradeAlert({
    type: "BUY", symbol: "TEST", price: 2850,
    message: "EMA Terminal email is working correctly! 🎉",
    details: { "Entry": "₹2,850", "Stop Loss": "₹2,700", "Target": "₹3,150" },
  });
  res.json({ sent, configured, to: process.env.EMAIL_TO || process.env.EMAIL_USER });
}

module.exports = allowCors(handler);
