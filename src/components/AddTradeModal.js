import React, { useState, useEffect } from "react";
import { Modal, FInput, FSelect, fmt, fmtN, pct } from "./UI";
import StockSearch from "./StockSearch";
import { pricesAPI } from "../api";

const BLANK = {
  symbol:"", name:"", sector:"", entry:"", sl:"", target:"",
  qty:"", status:"WAITING", entryType:"BREAKOUT", confidence:"MEDIUM",
  ema200:"", ema50:"", rsi:"",
};

/**
 * AddTradeModal — handles both Add and Edit modes.
 *
 * Features:
 *  - StockSearch autocomplete
 *  - Live price auto-fill when stock selected
 *  - Live R:R / Max Loss / Expected Return preview
 *  - Quantity auto-calc from capital allocation
 */
export default function AddTradeModal({ show, onClose, onSave, editTrade=null, capital=100000 }) {
  const [form,      setForm]      = useState(BLANK);
  const [priceInfo, setPriceInfo] = useState(null);
  const [fetching,  setFetching]  = useState(false);
  const [error,     setError]     = useState(null);
  const [saving,    setSaving]    = useState(false);

  // Populate form when editing
  useEffect(() => {
    if (editTrade) {
      setForm({
        ...BLANK,
        ...editTrade,
        entry:  String(editTrade.entry  || ""),
        sl:     String(editTrade.sl     || ""),
        target: String(editTrade.target || ""),
        qty:    String(editTrade.qty    || ""),
        ema200: String(editTrade.ema200 || ""),
        ema50:  String(editTrade.ema50  || ""),
        rsi:    String(editTrade.rsi    || ""),
      });
      setPriceInfo(editTrade.currentPrice ? { price: editTrade.currentPrice } : null);
    } else {
      setForm(BLANK);
      setPriceInfo(null);
      setError(null);
    }
  }, [editTrade, show]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // When stock selected from search
  const handleStockSelect = async (stock) => {
    set("symbol",  stock.symbol);
    set("name",    stock.symbol.replace(".NS","").toUpperCase());
    set("sector",  stock.sector || "");

    if (stock.price && stock.price > 0) {
      setPriceInfo(stock);
      // Pre-fill entry with current price
      if (!form.entry) set("entry", String(stock.price));
    } else {
      // Fetch price if not bundled
      setFetching(true);
      try {
        const q = await pricesAPI.getOne(stock.symbol);
        if (q?.price) {
          setPriceInfo(q);
          if (!form.entry) set("entry", String(q.price));
        }
      } catch (e) {
        setError("Could not fetch price — enter manually");
      } finally {
        setFetching(false);
      }
    }
  };

  // Fetch price for manual symbol input
  const fetchPrice = async () => {
    const sym = form.symbol || (form.name ? `${form.name}.NS` : "");
    if (!sym) return;
    setFetching(true);
    setError(null);
    try {
      const q = await pricesAPI.getOne(sym);
      if (q?.price) {
        setPriceInfo(q);
        if (!form.entry) set("entry", String(q.price));
      } else {
        setError(`No price found for ${sym}`);
      }
    } catch (e) {
      setError(`Price fetch failed: ${e.message}`);
    } finally {
      setFetching(false);
    }
  };

  const handleSave = async () => {
    if (!form.entry || !form.sl || !form.target) {
      setError("Entry, Stop Loss and Target are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        name:    (form.name || form.symbol || "").replace(".NS","").toUpperCase(),
        symbol:  form.symbol || `${form.name}.NS`,
        entry:   Number(form.entry),
        sl:      Number(form.sl),
        target:  Number(form.target),
        qty:     Number(form.qty) || Math.floor(capital / 3 / Number(form.entry || 1)),
        ema200:  Number(form.ema200) || 0,
        ema50:   Number(form.ema50)  || 0,
        rsi:     Number(form.rsi)    || 0,
        currentPrice: priceInfo?.price || Number(form.entry) || 0,
      };
      await onSave(payload, editTrade?._id);
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // Computed preview values
  const entry  = Number(form.entry)  || 0;
  const sl     = Number(form.sl)     || 0;
  const target = Number(form.target) || 0;
  const risk   = entry - sl;
  const rr     = risk > 0 ? ((target - entry) / risk).toFixed(1) : "—";
  const expRet = entry > 0 ? pct(target, entry) : "—";
  const maxLoss= entry > 0 ? pct(sl, entry) : "—";
  const autoQty= entry > 0 ? Math.floor(capital / 3 / entry) : 0;
  const alloc  = entry > 0 ? fmt(Math.round(capital / 3)) : "—";

  const isUp   = priceInfo && priceInfo.changePct >= 0;

  return (
    <Modal show={show} onClose={onClose} title={editTrade ? `EDIT — ${editTrade.name || "TRADE"}` : "ADD NEW POSITION"} wide>
      {/* Stock Search */}
      <div className="fg">
        <label className="flabel">Search Stock (NSE)</label>
        <StockSearch
          onSelect={handleStockSelect}
          placeholder="Type stock name or symbol — e.g. Reliance, INFY..."
          disabled={!!editTrade}
        />
      </div>

      {/* Live price info bar */}
      {(priceInfo || fetching) && (
        <div style={{
          background:"rgba(255,153,0,0.06)", border:"1px solid var(--border)",
          padding:"8px 12px", marginBottom:12, fontSize:11,
          display:"flex", gap:20, flexWrap:"wrap", alignItems:"center"
        }}>
          {fetching ? (
            <span style={{color:"var(--muted2)"}}>⟳ Fetching live price...</span>
          ) : priceInfo && (
            <>
              <span>
                <span style={{color:"var(--muted2)"}}>CMP: </span>
                <span className="fw7 col-amber">{fmt(priceInfo.price)}</span>
              </span>
              {priceInfo.change !== undefined && (
                <span style={{color: isUp ? "var(--green)" : "var(--red)", fontWeight:600}}>
                  {isUp ? "▲" : "▼"} {Math.abs(fmtN(priceInfo.changePct))}%
                  ({isUp ? "+" : ""}₹{fmtN(priceInfo.change, 2)})
                </span>
              )}
              {priceInfo.high && <span style={{color:"var(--muted2)"}}>H:{fmt(priceInfo.high)} L:{fmt(priceInfo.low)}</span>}
              {priceInfo.volume > 0 && <span style={{color:"var(--muted2)"}}>Vol:{(priceInfo.volume/1e5).toFixed(1)}L</span>}
            </>
          )}
        </div>
      )}

      {/* Manual symbol + fetch */}
      {!editTrade && (
        <div style={{display:"flex", gap:8, marginBottom:12, alignItems:"flex-end"}}>
          <div style={{flex:1}}>
            <FInput label="Symbol (manual override)" value={form.symbol}
              onChange={e => set("symbol", e.target.value.toUpperCase())}
              placeholder="e.g. RELIANCE.NS" />
          </div>
          <button className="btn btn-blue btn-sm" style={{marginBottom:12}} onClick={fetchPrice} disabled={fetching}>
            {fetching ? "..." : "FETCH PRICE"}
          </button>
        </div>
      )}

      <div className="fgrid2">
        <FInput label="Display Name" value={form.name}
          onChange={e => set("name", e.target.value.toUpperCase())} placeholder="RELIANCE" />
        <FInput label="Sector" value={form.sector}
          onChange={e => set("sector", e.target.value)} placeholder="Energy" />
      </div>

      <div className="fgrid3">
        <FInput label="Entry Price (₹)" type="number" value={form.entry}
          onChange={e => set("entry", e.target.value)} placeholder="2850" />
        <FInput label="Stop Loss (₹)" type="number" value={form.sl}
          onChange={e => set("sl", e.target.value)} placeholder="2700" />
        <FInput label="Target Price (₹)" type="number" value={form.target}
          onChange={e => set("target", e.target.value)} placeholder="3150" />
      </div>

      <div className="fgrid3">
        <FInput label={`Qty (auto=${autoQty})`} type="number" value={form.qty}
          onChange={e => set("qty", e.target.value)} placeholder={String(autoQty)} />
        <FSelect label="Status" value={form.status} onChange={e => set("status", e.target.value)}
          options={["WAITING","ACTIVE","TARGET","SL","MANUAL_EXIT"]} />
        <FSelect label="Setup Type" value={form.entryType} onChange={e => set("entryType", e.target.value)}
          options={["BREAKOUT","EMA50_BOUNCE","EMA20_PULLBACK","RETEST","MONITOR"]} />
      </div>

      {/* Optional technicals */}
      <details style={{marginBottom:12}}>
        <summary style={{fontSize:10,color:"var(--muted2)",cursor:"pointer",padding:"4px 0",letterSpacing:"0.06em",textTransform:"uppercase"}}>
          ▸ Technical Details (optional)
        </summary>
        <div className="fgrid3" style={{marginTop:8}}>
          <FInput label="200 EMA (₹)" type="number" value={form.ema200}
            onChange={e => set("ema200", e.target.value)} placeholder="auto" />
          <FInput label="50 EMA (₹)" type="number" value={form.ema50}
            onChange={e => set("ema50", e.target.value)} placeholder="auto" />
          <FInput label="RSI (14)" type="number" value={form.rsi}
            onChange={e => set("rsi", e.target.value)} placeholder="auto" />
        </div>
        <FSelect label="Confidence" value={form.confidence} onChange={e => set("confidence", e.target.value)}
          options={["HIGH","MEDIUM","LOW"]} />
      </details>

      {/* Trade preview */}
      {entry > 0 && sl > 0 && target > 0 && (
        <div className="fprev">
          <span>R:R <span className="fw6 col-green">{rr}:1</span></span>
          <span>Expected <span className="fw6 col-green">+{expRet}%</span></span>
          <span>Max Loss <span className="fw6 col-red">{maxLoss}%</span></span>
          <span>Alloc/3 <span className="fw6 col-amber">{alloc}</span></span>
          {rr !== "—" && Number(rr) < 2 && (
            <span style={{color:"var(--red)"}}>⚠ R:R below 2:1 — consider adjusting</span>
          )}
        </div>
      )}

      {error && <div style={{color:"var(--red)",fontSize:11,marginBottom:10,padding:"6px 10px",background:"var(--rbg)",border:"1px solid rgba(255,23,68,0.3)"}}>{error}</div>}

      <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:4}}>
        <button className="btn" onClick={onClose}>CANCEL</button>
        <button className="btn btn-green" onClick={handleSave}
          disabled={saving || !form.entry || !form.sl || !form.target}>
          {saving ? "SAVING..." : editTrade ? "UPDATE POSITION" : "ADD POSITION"}
        </button>
      </div>
    </Modal>
  );
}
