"use strict";
const nodemailer = require("nodemailer");

let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!user || !pass) return null;

  _transporter = nodemailer.createTransport({
    service: "gmail",
    auth:    { user, pass },
    pool:    true,
    maxConnections: 3,
  });
  return _transporter;
}

/**
 * Send a trade alert email.
 * Silent no-op if email not configured — never throws.
 */
async function sendTradeAlert({ type, symbol, price, message, details = {} }) {
  const t = getTransporter();
  if (!t) {
    console.log(`[Email] Not configured — skipping: ${type} ${symbol}`);
    return false;
  }

  const colors = { TARGET:"#00e676", SL_HIT:"#f44336", BUY:"#2196F3", SELECTION:"#00b0ff", DEFAULT:"#ff9800" };
  const col    = colors[type] || colors.DEFAULT;

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:'Courier New',monospace">
<div style="max-width:520px;margin:24px auto;background:#111;border:1px solid ${col};border-radius:4px;overflow:hidden">
  <div style="background:${col};padding:14px 20px">
    <h2 style="margin:0;color:#000;font-size:15px;letter-spacing:0.1em">${type} ALERT — ${symbol}</h2>
  </div>
  <div style="padding:20px">
    <p style="color:#ccc;font-size:20px;margin:0 0 16px">Price: <strong style="color:${col}">₹${price?.toLocaleString("en-IN") || "—"}</strong></p>
    <p style="color:#888;font-size:13px;margin:0 0 12px">${message}</p>
    ${Object.entries(details).map(([k,v])=>`<p style="color:#555;font-size:12px;margin:3px 0">${k}: <span style="color:#aaa">${v}</span></p>`).join("")}
    <hr style="border-color:${col};opacity:0.2;margin:16px 0"/>
    <p style="color:#333;font-size:11px;margin:0">
      EMA Trading Terminal · ${new Date().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST
    </p>
  </div>
</div>
</body>
</html>`;

  try {
    await t.sendMail({
      from:    `"EMA Terminal 📈" <${process.env.EMAIL_USER}>`,
      to:      process.env.EMAIL_TO || process.env.EMAIL_USER,
      subject: `[EMA Terminal] ${type} — ${symbol} @ ₹${price || "—"}`,
      text:    message,
      html,
    });
    console.log(`[Email] ✅ Sent: ${type} ${symbol}`);
    return true;
  } catch (err) {
    console.error(`[Email] ❌ Failed: ${err.message}`);
    return false;
  }
}

module.exports = { sendTradeAlert };
