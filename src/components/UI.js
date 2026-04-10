import React, { useEffect } from "react";

/* ── helpers ─────────────────────────────────────────────── */
export const fmt  = n  => "₹" + Number(n  || 0).toLocaleString("en-IN");
export const fmtN = (n, d=2) => Number(n  || 0).toFixed(d);
export const pct  = (v, b)   => b ? ((v - b) / b * 100).toFixed(2) : "0.00";

/* ── BADGE ────────────────────────────────────────────────── */
const DOT = { WAITING:"#ff9900",ACTIVE:"#00b0ff",TARGET:"#00e676",SL:"#ff1744",MANUAL_EXIT:"#e040fb",CLOSED:"#5a5a44" };
export function Badge({ status }) {
  return (
    <span className={`badge badge-${status || "WAITING"}`}>
      <span style={{ width:5,height:5,borderRadius:"50%",background:DOT[status]||"#ff9900",display:"inline-block" }}/>
      {status}
    </span>
  );
}

/* ── BUTTONS ──────────────────────────────────────────────── */
export function Btn({ children, onClick, variant="", small, disabled, style:s={} }) {
  return (
    <button className={`btn ${variant} ${small?"btn-sm":""}`} style={s} onClick={disabled?undefined:onClick} disabled={!!disabled}>
      {children}
    </button>
  );
}

/* ── MODAL ────────────────────────────────────────────────── */
export function Modal({ show, onClose, title, children, wide=false }) {
  useEffect(() => {
    const h = e => { if (e.key === "Escape") onClose(); };
    if (show) document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [show, onClose]);
  if (!show) return null;
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal-box" style={wide?{maxWidth:700}:{}} onClick={e => e.stopPropagation()}>
        <div className="modal-hdr">
          <span>{title}</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:"var(--muted2)",cursor:"pointer",fontSize:16}}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ── FORM ELEMENTS ────────────────────────────────────────── */
export function FInput({ label, ...p }) {
  return (
    <div className="fg">
      {label && <label className="flabel">{label}</label>}
      <input className="finput" {...p}/>
    </div>
  );
}
export function FSelect({ label, value, onChange, options }) {
  return (
    <div className="fg">
      {label && <label className="flabel">{label}</label>}
      <select className="finput fselect" value={value} onChange={onChange}>
        {options.map(o => <option key={typeof o==="object"?o.value:o} value={typeof o==="object"?o.value:o}>{typeof o==="object"?o.label:o}</option>)}
      </select>
    </div>
  );
}

/* ── PRICE BAR ────────────────────────────────────────────── */
export function PriceBar({ entry, sl, target, current }) {
  const range = target - sl;
  if (range <= 0) return null;
  const pos  = Math.min(100, Math.max(0, (current - sl) / range * 100));
  const ePct = Math.min(100, Math.max(0, (entry   - sl) / range * 100));
  const col  = current >= entry ? "var(--green)" : "var(--red)";
  return (
    <div className="pbar-wrap">
      <div className="pbar-track">
        <div className="pbar-fill"  style={{ width:`${pos}%`, background:col }}/>
        <div className="pbar-entry" style={{ left:`${ePct}%` }}/>
        <div className="pbar-cursor" style={{ left:`${pos}%`, background:col, boxShadow:`0 0 6px ${col}` }}/>
      </div>
      <div className="pbar-labels">
        <span style={{color:"var(--red)"}}>SL {fmt(sl)}</span>
        <span>Entry {fmt(entry)}</span>
        <span style={{color:"var(--green)"}}>T {fmt(target)}</span>
      </div>
    </div>
  );
}

/* ── STAT ROW ─────────────────────────────────────────────── */
export function StatRow({ label, value, colorClass="" }) {
  return (
    <div className="stat-row">
      <span style={{fontSize:10,color:"var(--muted2)",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>{label}</span>
      <span className={`fw6 ${colorClass}`} style={{fontSize:12}}>{value}</span>
    </div>
  );
}

/* ── ALERT METADATA ───────────────────────────────────────── */
const AMETA = {
  TARGET:{col:"#00e676",icon:"★"},SL_HIT:{col:"#ff1744",icon:"▼"},
  BUY:{col:"#00b0ff",icon:"▲"},SELECTION:{col:"#00e5ff",icon:"◈"},
  CLOSED:{col:"#ff9900",icon:"✕"},ERROR:{col:"#ff1744",icon:"✕"},
  DEFAULT:{col:"#ff9900",icon:"●"},
};
export const alertMeta = t => AMETA[t] || AMETA.DEFAULT;

/* ── TOAST ────────────────────────────────────────────────── */
export function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="toast-wrap">
      {toasts.map(t => {
        const m = alertMeta(t.type);
        return (
          <div key={t._id || t.id} className="toast" style={{borderColor:m.col}} onClick={() => onDismiss(t._id||t.id)}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
              <span style={{fontSize:9,fontWeight:700,color:m.col,letterSpacing:"0.08em"}}>{m.icon} {t.type}</span>
              <span style={{fontSize:9,color:"var(--muted2)"}}>
                {new Date(t.createdAt||t.time||Date.now()).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata"})}
              </span>
            </div>
            <div style={{fontSize:11,color:"var(--text2)",fontWeight:600}}>{t.symbol}</div>
            <div style={{fontSize:10,color:"var(--text)",marginTop:2}}>{t.message}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ── TICKER ───────────────────────────────────────────────── */
export function Ticker({ prices }) {
  const items = Object.values(prices||{}).filter(q => q?.price);
  if (!items.length) return (
    <div className="ticker-bar">
      <div style={{padding:"6px 40px",color:"var(--muted2)",fontSize:10}}>⟳ Connecting to market data...</div>
    </div>
  );
  const content = items.map(q => {
    const up   = (q.changePct||0) >= 0;
    const name = (q.symbol||"").replace(".NS","").replace("^","");
    return (
      <span key={q.symbol} className="ticker-item">
        <span style={{color:"var(--amber)"}}>{name} </span>
        <span style={{color:up?"var(--green)":"var(--red)",fontWeight:600}}>₹{q.price?.toLocaleString("en-IN")}</span>
        {" "}<span style={{color:up?"var(--green)":"var(--red)"}}>{up?"▲":"▼"}{Math.abs(q.changePct||0).toFixed(2)}%</span>
      </span>
    );
  });
  return (
    <div className="ticker-bar">
      <div className="ticker-track">{content}{content}</div>
    </div>
  );
}

/* ── LOADING / ERROR / EMPTY ──────────────────────────────── */
export function Loading({ text="Loading..." }) {
  return (
    <div className="loading-center">
      <div className="spinner" style={{marginBottom:12}}/>
      <div style={{fontSize:11,color:"var(--muted2)",letterSpacing:"0.08em"}}>{text}</div>
    </div>
  );
}
export function ErrBox({ msg }) {
  return <div style={{background:"var(--rbg)",border:"1px solid rgba(213,0,0,0.4)",padding:"12px 16px",color:"#ff6e6e",fontSize:11,margin:8}}>⚠ {msg}</div>;
}
export function Empty({ icon="◧", text, action }) {
  return (
    <div style={{textAlign:"center",padding:"48px 20px",color:"var(--muted2)"}}>
      <div style={{fontSize:32,marginBottom:10,color:"var(--border2)"}}>{icon}</div>
      <div style={{fontSize:11}}>{text}</div>
      {action && <div style={{marginTop:16}}>{action}</div>}
    </div>
  );
}
