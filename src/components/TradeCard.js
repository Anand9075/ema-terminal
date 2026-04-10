import React, { useRef, useEffect } from "react";
import { Badge, PriceBar, fmt, fmtN, pct } from "./UI";

export default function TradeCard({ trade, prices={}, onEdit, onDelete, onMarkBought, onSell }) {
  const q      = prices[trade.symbol] || prices[`${trade.name}.NS`] || {};
  const cur    = q.price || trade.currentPrice || trade.entry || 0;
  const pnl    = (cur - trade.entry) * (trade.qty || 0);
  const pnlPct = Number(pct(cur, trade.entry));
  const isUp   = pnl >= 0;
  const rr     = trade.entry && trade.sl
    ? ((trade.target - trade.entry) / Math.max(1, trade.entry - trade.sl)).toFixed(1)
    : "—";

  // Price flash on update
  const cellRef   = useRef(null);
  const prevPrice = useRef(cur);
  useEffect(() => {
    if (!cellRef.current || cur === prevPrice.current) return;
    const cls = cur > prevPrice.current ? "flash-g" : "flash-r";
    cellRef.current.classList.remove("flash-g","flash-r");
    void cellRef.current.offsetWidth;
    cellRef.current.classList.add(cls);
    prevPrice.current = cur;
  }, [cur]);

  const isActive  = trade.status === "ACTIVE";
  const isWaiting = trade.status === "WAITING";

  return (
    <div className={`t-card ${trade.status}`}>
      {/* Header */}
      <div className="t-card-hdr">
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:15,fontWeight:700,color:"var(--text3)",letterSpacing:"0.04em"}}>
            {trade.name || (trade.symbol||"").replace(".NS","")}
          </span>
          {trade.symbol && <span style={{fontSize:9,color:"var(--muted2)"}}>{trade.symbol}</span>}
          {isActive && <span className="live-dot"/>}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          {trade.sector && <span style={{fontSize:9,color:"var(--muted2)"}}>{trade.sector}</span>}
          <Badge status={trade.status}/>
          {trade.entryType && trade.entryType !== "MONITOR" && (
            <span style={{fontSize:9,color:"var(--cyan)",background:"var(--cbg)",padding:"1px 6px",border:"1px solid rgba(0,229,255,0.2)"}}>
              {trade.entryType}
            </span>
          )}
        </div>
      </div>

      {/* Live price */}
      <div className="t-card-row" ref={cellRef} style={{padding:"8px 12px 8px 16px"}}>
        <div>
          <span className={`t-card-price ${isUp?"col-green":"col-red"}`}>{fmt(cur)}</span>
          {q.changePct !== undefined && (
            <span style={{fontSize:12,color:isUp?"var(--green)":"var(--red)",fontWeight:600,marginLeft:10}}>
              {isUp?"▲":"▼"} {Math.abs(fmtN(q.changePct))}%
              {q.change ? ` (${isUp?"+":""}₹${fmtN(q.change,2)})` : ""}
            </span>
          )}
        </div>
        <div style={{marginLeft:"auto",display:"flex",gap:12,fontSize:10,color:"var(--muted2)"}}>
          {q.high > 0 && <span>H:{fmt(q.high)}</span>}
          {q.low  > 0 && <span>L:{fmt(q.low)}</span>}
          {q.volume > 0 && <span>Vol:{(q.volume/1e5).toFixed(1)}L</span>}
        </div>
      </div>

      {/* Price bar */}
      <PriceBar entry={trade.entry} sl={trade.sl} target={trade.target} current={cur}/>

      {/* Levels */}
      <div className="t-card-row" style={{fontSize:11}}>
        <span><span className="col-muted">Entry: </span><span className="fw6">{fmt(trade.entry)}</span></span>
        <span><span className="col-muted">SL: </span><span className="fw6 col-red">{fmt(trade.sl)}</span></span>
        <span><span className="col-muted">T1: </span><span className="fw6 col-green">{fmt(trade.target)}</span></span>
        {trade.target2 > 0 && <span><span className="col-muted">T2: </span><span className="fw6 col-green">{fmt(trade.target2)}</span></span>}
      </div>

      {/* Indicators */}
      {(trade.ema200 > 0 || trade.rsi > 0) && (
        <div className="t-card-row" style={{fontSize:10,color:"var(--muted2)"}}>
          {trade.ema200 > 0 && <span>200EMA: <span className="col-cyan">{fmt(trade.ema200)}</span></span>}
          {trade.ema50  > 0 && <span>50EMA: <span className="col-cyan">{fmt(trade.ema50)}</span></span>}
          {trade.rsi    > 0 && (
            <span>RSI: <span style={{color:trade.rsi>=50&&trade.rsi<=78?"var(--green)":"var(--amber)"}}>
              {fmtN(trade.rsi,1)}
            </span></span>
          )}
          <span>R:R <span className="col-amber">{rr}:1</span></span>
          {trade.confidence && (
            <span style={{color:trade.confidence==="HIGH"?"var(--green)":trade.confidence==="MEDIUM"?"var(--amber)":"var(--muted2)"}}>
              [{trade.confidence}]
            </span>
          )}
        </div>
      )}

      {/* P&L row */}
      <div className="t-card-row" style={{background:isUp?"var(--gbg)":"var(--rbg)",borderTop:"1px solid var(--border)"}}>
        <span className={`fw7 ${isUp?"col-green":"col-red"}`} style={{fontSize:13}}>
          P&L: {isUp?"+":""}{fmt(Math.round(pnl))} ({isUp?"+":""}{fmtN(pnlPct)}%)
        </span>
        <span style={{marginLeft:"auto",fontSize:10,color:"var(--muted2)"}}>
          Qty:{trade.qty||"—"} · Inv:{fmt(Math.round((trade.qty||0)*trade.entry))}
          {trade.createdAt && ` · ${new Date(trade.createdAt).toLocaleDateString("en-IN")}`}
        </span>
      </div>

      {/* Actions */}
      <div className="t-card-actions">
        {isWaiting && <button className="btn btn-blue btn-sm" onClick={onMarkBought}>◉ MARK BOUGHT</button>}
        {(isActive || trade.status==="TARGET" || trade.status==="SL") && (
          <button className="btn btn-green btn-sm" onClick={onSell}>💰 CLOSE TRADE</button>
        )}
        {isWaiting && <button className="btn btn-sm" onClick={onSell}>SKIP / CLOSE</button>}
        <button className="btn btn-sm" onClick={onEdit}>✎ EDIT</button>
        <button className="btn btn-red btn-sm" onClick={onDelete}>✕ REMOVE</button>
      </div>
    </div>
  );
}
