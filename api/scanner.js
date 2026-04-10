"use strict";
/**
 * POST /api/scanner
 * Runs the EMA-breakout strategy scan.
 *
 * ROOT CAUSE of "Network Error":
 *   1. Express server not compatible with Vercel serverless (no default export)
 *   2. No CORS headers → browser blocks response
 *   3. Function exceeded timeout → Vercel returns 504 which frontend shows as "Network Error"
 *
 * FIXES:
 *   ✅ Vercel serverless function format (module.exports = handler)
 *   ✅ CORS headers on every response
 *   ✅ Hard 28s timeout guard (Vercel function maxDuration is 30s)
 *   ✅ Proper error logging
 */
const { allowCors }  = require("../lib/cors");
const { runScanner } = require("../lib/strategy");
const { connectDB, Alert } = require("../lib/db");

// Race the scanner against a hard timeout
function withTimeout(promise, ms, msg) {
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(msg)), ms)
  );
  return Promise.race([promise, timeout]);
}

async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    console.log("[Scanner] Starting scan...");

    // Allow 26 seconds — Vercel function has 30s maxDuration
    const result = await withTimeout(runScanner(), 26000, "Scanner timed out after 26s — try again");

    // Persist a selection alert in DB (best-effort)
    try {
      await connectDB();
      const AlertModel = Alert();
      if (result.picks.length > 0) {
        await AlertModel.create({
          type:     "SELECTION",
          symbol:   "SCANNER",
          message:  `Monthly picks: ${result.picks.map(p=>p.name).join(" | ")}`,
          severity: "INFO",
        });
      }
    } catch (dbErr) {
      console.warn("[Scanner] DB alert save failed (non-fatal):", dbErr.message);
    }

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error("[Scanner] Error:", err.message);
    return res.status(500).json({
      success: false,
      error:   err.message,
      hint:    "Ensure MONGODB_URI is set and Yahoo Finance is reachable from Vercel.",
    });
  }
}

module.exports = allowCors(handler);
