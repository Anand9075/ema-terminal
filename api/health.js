"use strict";
const { allowCors }   = require("../lib/cors");

async function handler(req, res) {
  const dbOk    = !!process.env.MONGODB_URI;
  const emailOk = !!(process.env.EMAIL_USER && process.env.EMAIL_PASS);

  // Test Yahoo Finance connectivity
  let yfOk  = false;
  let yfErr = null;
  try {
    const { fetchQuote } = require("../lib/yahoo");
    const q = await Promise.race([
      fetchQuote("RELIANCE.NS"),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000)),
    ]);
    yfOk = !!(q?.price);
  } catch (e) { yfErr = e.message; }

  res.json({
    status:   yfOk && dbOk ? "ok" : "degraded",
    time:     new Date().toISOString(),
    env: {
      MONGODB_URI:  dbOk    ? "✅ set"         : "❌ MISSING",
      EMAIL_USER:   emailOk ? "✅ set"         : "⚠️ not set (optional)",
      TOTAL_CAPITAL:process.env.TOTAL_CAPITAL || "100000 (default)",
    },
    yahooFinance: yfOk ? `✅ live (RELIANCE.NS)` : `❌ ${yfErr}`,
    node:  process.version,
    region:process.env.VERCEL_REGION || "local",
  });
}

module.exports = allowCors(handler);
