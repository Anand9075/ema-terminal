/**
 * Frontend API service
 *
 * FIX: Use relative paths (/api/...) instead of absolute localhost URLs.
 * On Vercel, the frontend and API are on the SAME domain — no CORS issue.
 * In local dev, create-react-app proxies /api/* to the Vercel dev server.
 */

// This auto-adapts: relative in production, absolute in local dev if REACT_APP_API_URL is set
const BASE = process.env.REACT_APP_API_URL
  ? process.env.REACT_APP_API_URL.replace(/\/$/, "")
  : "";

async function request(path, options = {}) {
  const url = `${BASE}${path}`;

  const config = {
    headers: { "Content-Type": "application/json" },
    ...options,
  };

  if (options.body && typeof options.body !== "string") {
    config.body = JSON.stringify(options.body);
  }

  let res;
  try {
    res = await fetch(url, config);
  } catch (networkErr) {
    // This is the "Network Error" — thrown when fetch itself fails
    console.error(`[API] Network error on ${url}:`, networkErr.message);
    throw new Error(`Cannot reach API at ${url}. Check your network or Vercel deployment.`);
  }

  // Try to parse JSON even on error responses (for error.message)
  let data;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  if (!res.ok) {
    const msg = (typeof data === "object" ? data?.error : data) || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return data;
}

// ── Trades ──────────────────────────────────────────────
export const tradesAPI = {
  getAll:   (status)      => request(`/api/trades${status ? `?status=${status}` : ""}`),
  create:   (body)        => request("/api/trades",    { method: "POST", body }),
  update:   (id, body)    => request(`/api/trades?id=${id}`, { method: "PUT",  body }),
  delete:   (id)          => request(`/api/trades?id=${id}`, { method: "DELETE" }),
  close:    (id, body)    => request(`/api/trades?action=close&id=${id}`, { method: "POST", body }),
};

// ── Scanner ──────────────────────────────────────────────
export const scannerAPI = {
  run:    ()   => request("/api/scanner", { method: "POST" }),
};

// ── Search ───────────────────────────────────────────────
export const searchAPI = {
  query:  (q)  => request(`/api/search?q=${encodeURIComponent(q)}`),
};

// ── Prices ───────────────────────────────────────────────
export const pricesAPI = {
  getAll:    ()        => request("/api/prices"),
  getOne:    (sym)     => request(`/api/prices?symbol=${sym}`),
  getMany:   (syms)    => request(`/api/prices?symbols=${syms.join(",")}`),
};

// ── Alerts ───────────────────────────────────────────────
export const alertsAPI = {
  getAll:      (since) => request(`/api/alerts${since ? `?since=${since}` : ""}`),
  markAllRead: ()      => request("/api/alerts?action=read-all", { method: "PUT" }),
  delete:      (id)    => request(`/api/alerts?id=${id}`, { method: "DELETE" }),
};

// ── Market ───────────────────────────────────────────────
export const marketAPI = {
  get:    ()   => request("/api/market"),
};

// ── Health ───────────────────────────────────────────────
export const healthAPI = {
  get:    ()   => request("/api/health"),
};
