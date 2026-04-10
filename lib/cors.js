"use strict";
/**
 * CORS helper — wrap every Vercel API handler with this.
 * Fixes the "Network Error" that appears when the browser
 * sends a preflight OPTIONS request that the handler ignores.
 */
function allowCors(fn) {
  return async (req, res) => {
    // Set CORS headers on every response
    res.setHeader("Access-Control-Allow-Origin",  "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,PATCH,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");

    // Pre-flight OPTIONS — return immediately with 200
    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    // Attach a small logger
    const start = Date.now();
    console.log(`[API] ${req.method} ${req.url}`);
    try {
      await fn(req, res);
    } catch (err) {
      console.error(`[API ERROR] ${req.method} ${req.url}:`, err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: err.message || "Internal server error" });
      }
    }
    console.log(`[API] ${req.method} ${req.url} → ${res.statusCode} (${Date.now() - start}ms)`);
  };
}

module.exports = { allowCors };
