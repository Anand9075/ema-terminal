import React, { useState, useEffect, useRef, useCallback } from "react";
import { searchAPI, pricesAPI } from "../api";

/**
 * StockSearch — debounced autocomplete that:
 *  1. Searches local NSE list instantly
 *  2. Hits Yahoo Finance for richer results (debounced 400ms)
 *  3. Fetches live price when a stock is selected
 *
 * Props:
 *   onSelect(stockObj) — called with { symbol, name, sector, price, ... }
 *   placeholder, style, disabled
 */
export default function StockSearch({ onSelect, placeholder = "Search NSE stocks (e.g. Reliance, INFY)...", style = {}, disabled = false }) {
  const [query,    setQuery]   = useState("");
  const [results,  setResults] = useState([]);
  const [loading,  setLoading] = useState(false);
  const [priceLoading, setPriceLd] = useState(false);
  const [open,     setOpen]    = useState(false);
  const [selected, setSelected]= useState(null);
  const [error,    setError]   = useState(null);

  const inputRef   = useRef(null);
  const wrapRef    = useRef(null);
  const debounceId = useRef(null);
  const abortRef   = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const doSearch = useCallback(async (q) => {
    if (!q || q.length < 2) { setResults([]); setOpen(false); return; }
    setLoading(true);
    setError(null);
    try {
      const data = await searchAPI.query(q);
      setResults(data.results || []);
      setOpen(true);
    } catch (e) {
      setError("Search unavailable");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleInput = (e) => {
    const val = e.target.value;
    setQuery(val);
    setSelected(null);
    setError(null);
    if (debounceId.current) clearTimeout(debounceId.current);
    debounceId.current = setTimeout(() => doSearch(val), 350); // 350ms debounce
  };

  const handleSelect = async (stock) => {
    setSelected(stock);
    setQuery(`${stock.name} (${stock.symbol})`);
    setOpen(false);

    // Fetch live price
    setPriceLd(true);
    try {
      const price = await pricesAPI.getOne(stock.symbol);
      const enriched = {
        ...stock,
        price:     price?.price     || 0,
        change:    price?.change    || 0,
        changePct: price?.changePct || 0,
        volume:    price?.volume    || 0,
        high:      price?.high      || 0,
        low:       price?.low       || 0,
      };
      onSelect(enriched);
    } catch (e) {
      // Still call onSelect even without price
      onSelect({ ...stock, price: 0 });
    } finally {
      setPriceLd(false);
    }
  };

  const handleClear = () => {
    setQuery("");
    setSelected(null);
    setResults([]);
    setOpen(false);
    inputRef.current?.focus();
  };

  const SECTOR_COLORS = {
    Banking:"#00b0ff", IT:"#00e676", Energy:"#ff9900",
    Finance:"#e040fb", FMCG:"#69f0ae", Pharma:"#80cbc4",
    Auto:"#ffcc02", Infra:"#ff7043", Power:"#ffd54f",
    Metals:"#b0bec5", Telecom:"#ab47bc", Chemicals:"#26c6da",
    default:"#546e7a",
  };

  return (
    <div ref={wrapRef} style={{ position:"relative", ...style }}>
      {/* Input */}
      <div style={{ position:"relative" }}>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => { if (results.length > 0) setOpen(true); else if (query.length >= 2) doSearch(query); }}
          placeholder={placeholder}
          disabled={disabled || priceLoading}
          style={{
            width:"100%",
            background:"rgba(255,255,255,0.04)",
            border:"1px solid rgba(255,153,0,0.4)",
            color:"#e8e8cc",
            padding:"10px 40px 10px 12px",
            fontSize:13,
            fontFamily:"'IBM Plex Mono',monospace",
            outline:"none",
            borderRadius:0,
            transition:"border-color 0.15s",
          }}
          onFocus={e => e.target.style.borderColor = "#ff9900"}
          onBlur={e  => e.target.style.borderColor = "rgba(255,153,0,0.4)"}
        />
        {/* Icon / spinner / clear */}
        <div style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", display:"flex", gap:4, alignItems:"center" }}>
          {loading || priceLoading ? (
            <div style={{ width:14, height:14, border:"1.5px solid rgba(255,153,0,0.3)", borderTop:"1.5px solid #ff9900", borderRadius:"50%", animation:"spin 0.7s linear infinite" }}/>
          ) : query ? (
            <span style={{ cursor:"pointer", color:"rgba(255,153,0,0.6)", fontSize:14, lineHeight:1 }} onClick={handleClear}>✕</span>
          ) : (
            <span style={{ color:"rgba(255,153,0,0.4)", fontSize:13 }}>⌕</span>
          )}
        </div>
      </div>

      {error && <div style={{ fontSize:10, color:"#f87171", padding:"3px 6px" }}>{error}</div>}

      {/* Dropdown */}
      {open && results.length > 0 && (
        <div style={{
          position:"absolute",
          top:"100%",
          left:0, right:0,
          background:"#111108",
          border:"1px solid rgba(255,153,0,0.4)",
          borderTop:"none",
          maxHeight:280,
          overflowY:"auto",
          zIndex:1000,
          boxShadow:"0 8px 32px rgba(0,0,0,0.6)",
        }}>
          {results.map((stock, i) => {
            const col = SECTOR_COLORS[stock.sector] || SECTOR_COLORS.default;
            return (
              <div
                key={stock.symbol + i}
                onMouseDown={() => handleSelect(stock)}
                style={{
                  padding:"9px 14px",
                  cursor:"pointer",
                  borderBottom:"1px solid rgba(255,153,0,0.08)",
                  display:"flex",
                  justifyContent:"space-between",
                  alignItems:"center",
                  transition:"background 0.1s",
                }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,153,0,0.06)"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:"#e8e8cc", fontFamily:"'IBM Plex Mono',monospace" }}>
                    {stock.name}
                  </div>
                  <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)", marginTop:2 }}>
                    {stock.symbol}
                  </div>
                </div>
                <span style={{
                  fontSize:9, fontWeight:700, color:col,
                  background:`${col}18`, border:`1px solid ${col}44`,
                  padding:"2px 8px", letterSpacing:"0.06em",
                }}>
                  {stock.sector || "—"}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* No results */}
      {open && !loading && results.length === 0 && query.length >= 2 && (
        <div style={{
          position:"absolute", top:"100%", left:0, right:0,
          background:"#111108", border:"1px solid rgba(255,153,0,0.4)", borderTop:"none",
          padding:"12px 14px", fontSize:11, color:"rgba(255,255,255,0.3)", zIndex:1000,
        }}>
          No stocks found for "{query}". Try full name (e.g. "Reliance") or symbol (e.g. "INFY").
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
