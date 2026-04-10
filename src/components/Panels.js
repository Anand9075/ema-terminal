import React, { useRef, useEffect } from "react";
import { Chart, registerables } from "chart.js";
import { Badge, Loading, Empty, alertMeta, fmt, fmtN, pct } from "./UI";
Chart.register(...registerables);

/* ═══ SCANNER TAB ════════════════════════════════════════ */
export function ScannerTab({ result, scanning, onRunScan, onAddTrade, capital, error }) {
  const picks = result?.picks || [];
  return (
    <div className="tab-content">
      <div className="sec-hdr" style={{marginBottom:12}}>
        <span>EMA Breakout Scanner — Hedge Fund Engine v2.0</span>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          {result?.timestamp && (
            <span style={{fontSize:9,color:"var(--muted2)"}}>
              Last: {new Date(result.timestamp).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}
              {result.elapsed && ` (${result.elapsed}s)`}
            </span>
          )}
          <button className="btn" onClick={onRunScan} disabled={scanning}>
            {scanning ? "⟳ SCANNING..." : "▶ RUN SCAN"}
          </button>
        </div>
      </div>

      {/* Criteria banner */}
      <div style={{border:"1px solid var(--border)",background:"var(--panel)",padding:"10px 14px",marginBottom:14,fontSize:10,lineHeight:2}}>
        <span className="col-amber fw7">CRITERIA: </span>
        Price &gt; 200 EMA (mandatory) ·
        RSI 50–78 · Volume surge ≥1.3× avg · R:R ≥2:1 ·
        Fundamental gate (ROE/ROCE/D-E) ·
        Position size: 1.5% capital risk per trade
        <span className="col-amber"> | {result?.totalScanned || 20} stocks scanned</span>
      </div>

      {scanning && <Loading text="SCANNING NSE STOCKS — CALCULATING EMA + RSI + MACD..." />}

      {error && !scanning && (
        <div style={{border:"1px solid rgba(255,23,68,0.4)",background:"var(--rbg)",padding:"14px 16px",color:"#ff6e6e",marginBottom:14}}>
          <div className="fw7" style={{marginBottom:6}}>⚠ Scanner Error</div>
          <div style={{fontSize:11}}>{error}</div>
          <div style={{fontSize:10,color:"var(--muted2)",marginTop:8}}>
            Common causes: • MONGODB_URI not set in Vercel env vars • Yahoo Finance rate-limited (wait 60s) • Vercel function timeout (try again)
          </div>
          <button className="btn btn-sm" style={{marginTop:10}} onClick={onRunScan}>↺ RETRY</button>
        </div>
      )}

      {!scanning && !error && picks.length === 0 && (
        <Empty icon="🔍" text="Click RUN SCAN to screen NSE stocks. The engine checks 20 large-caps for EMA breakout setups." />
      )}

      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:12}}>
        {picks.map((s, i) => (
          <div key={s.symbol||i} className="scan-card">
            <div className="scan-card-hdr">
              <span>
                #{i+1} <span className="fw7">{s.name}</span>
                <span style={{fontSize:10,color:"var(--muted2)",marginLeft:8}}>{s.symbol}</span>
              </span>
              <span>
                Score:<span className="col-amber"> {s.score}</span>
                {" "}<span style={{fontSize:9,color:s.confidence==="HIGH"?"var(--green)":s.confidence==="MEDIUM"?"var(--amber)":"var(--muted2)"}}>
                  [{s.confidence}]
                </span>
              </span>
            </div>
            <div style={{padding:"10px 12px",fontSize:11}}>
              {[
                ["Sector",      s.sector,                    ""],
                ["Entry",       s.entry    ? fmt(s.entry)   : "—", "col-amber"],
                ["Stop Loss",   s.stopLoss ? fmt(s.stopLoss): "—", "col-red"],
                ["Target 1",    s.target1  ? fmt(s.target1) : "—", "col-green"],
                ["Target 2",    s.target2  ? fmt(s.target2) : "—", "col-green"],
                ["R:R",         s.rrRatio  ? `${s.rrRatio}:1` : "—", "col-green"],
                ["200 EMA",     s.technicals?.ema200 ? fmt(s.technicals.ema200):"—","col-cyan"],
                ["RSI (14)",    s.technicals?.rsi    ? fmtN(s.technicals.rsi,1) :"—", s.technicals?.rsi>=50&&s.technicals?.rsi<=78?"col-green":"col-amber"],
                ["Vol Spike",   s.technicals?.volSpike ? `${s.technicals.volSpike}×`:"—",""],
                ["Setup",       s.entryType, "col-cyan"],
              ].map(([l,v,c]) => (
                <div key={l} style={{display:"flex",justifyContent:"space-between",padding:"3px 0",borderBottom:"1px solid rgba(255,153,0,0.05)"}}>
                  <span className="col-muted">{l}</span>
                  <span className={`fw6 ${c}`}>{v}</span>
                </div>
              ))}
              {s.technicals && (
                <div style={{marginTop:8,fontSize:10,color:"var(--muted2)"}}>
                  {s.technicals.aboveEMA200 ? "✅ Above 200EMA " : ""}{s.technicals.goldenCross ? "✅ Golden Cross" : ""}
                </div>
              )}
              <button className="btn btn-green btn-sm" style={{marginTop:10,width:"100%"}}
                onClick={() => onAddTrade({
                  symbol:     s.symbol,
                  name:       s.name,
                  sector:     s.sector,
                  entry:      String(s.entry    || ""),
                  sl:         String(s.stopLoss || ""),
                  target:     String(s.target1  || ""),
                  target2:    String(s.target2  || ""),
                  qty:        String(s.qty       || Math.floor(capital/3/(s.entry||1))),
                  ema200:     String(s.technicals?.ema200 || ""),
                  ema50:      String(s.technicals?.ema50  || ""),
                  rsi:        String(s.technicals?.rsi    || ""),
                  confidence: s.confidence,
                  entryType:  s.entryType,
                })}>
                + ADD TO PORTFOLIO
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══ PORTFOLIO TAB ══════════════════════════════════════ */
export function PortfolioTab({ trades, prices, capital }) {
  const active = trades.filter(t => !["TARGET","SL","MANUAL_EXIT","CLOSED"].includes(t.status));
  const totalInv = active.reduce((s,t) => s + (t.qty||0)*t.entry, 0);
  const totalCur = active.reduce((s,t) => {
    const q = prices[t.symbol]||prices[`${t.name}.NS`]||{};
    return s + (t.qty||0)*(q.price||t.currentPrice||t.entry);
  }, 0);
  const totalPnl = totalCur - totalInv;
  const totalPct = Number(pct(totalCur, totalInv));

  return (
    <div className="tab-content">
      <div className="sec-hdr" style={{marginBottom:12}}>Portfolio Breakdown</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8,marginBottom:16}}>
        {[
          {l:"Capital",      v:fmt(capital),                  c:""},
          {l:"Current Value",v:fmt(Math.round(totalCur)),    c:totalPnl>=0?"col-green":"col-red"},
          {l:"Active P&L",   v:`${totalPnl>=0?"+":""}${fmt(Math.round(totalPnl))}`,c:totalPnl>=0?"col-green":"col-red"},
          {l:"Return",       v:`${totalPct>=0?"+":""}${fmtN(totalPct)}%`,c:totalPct>=0?"col-green":"col-red"},
        ].map(x => (
          <div key={x.l} style={{background:"var(--panel)",border:"1px solid var(--border)",padding:"10px 12px"}}>
            <div style={{fontSize:9,color:"var(--muted2)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>{x.l}</div>
            <div className={`fw7 ${x.c}`} style={{fontSize:15}}>{x.v}</div>
          </div>
        ))}
      </div>

      {active.length === 0 ? <Empty icon="◧" text="No active positions." /> : (
        <div style={{overflowX:"auto",border:"1px solid var(--border)"}}>
          <table className="t-table">
            <thead><tr>{["Stock","Sector","Qty","Entry","Invested","Live Price","Value","P&L ₹","P&L %","EMA200","RSI","Status"].map(h=><th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {active.map(t => {
                const q  = prices[t.symbol]||prices[`${t.name}.NS`]||{};
                const lp = q.price||t.currentPrice||t.entry;
                const bv = (t.qty||0)*t.entry, cv=(t.qty||0)*lp, pl=cv-bv;
                const pp = Number(pct(cv,bv)), pos=pl>=0;
                return (
                  <tr key={t._id}>
                    <td className="fw7 col-amber">{t.name||(t.symbol||"").replace(".NS","")}</td>
                    <td className="col-muted">{t.sector||"—"}</td>
                    <td>{t.qty||0}</td>
                    <td>{fmt(t.entry)}</td>
                    <td>{fmt(Math.round(bv))}</td>
                    <td className={pos?"col-green":"col-red"}>{fmt(lp)}</td>
                    <td className={`fw6 ${pos?"col-green":"col-red"}`}>{fmt(Math.round(cv))}</td>
                    <td className={`fw6 ${pos?"col-green":"col-red"}`}>{pos?"+":""}{fmt(Math.round(pl))}</td>
                    <td className={`fw7 ${pos?"col-green":"col-red"}`}>{pos?"+":""}{fmtN(pp)}%</td>
                    <td className="col-cyan">{t.ema200>0?fmt(t.ema200):"—"}</td>
                    <td style={{color:t.rsi>=50&&t.rsi<=78?"var(--green)":"var(--amber)"}}>{t.rsi>0?fmtN(t.rsi,1):"—"}</td>
                    <td><Badge status={t.status}/></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr style={{background:"rgba(255,153,0,0.05)",borderTop:"1px solid var(--border2)"}}>
              <td colSpan={4} className="fw7 col-amber" style={{padding:"8px 10px"}}>TOTAL</td>
              <td style={{padding:"8px 10px"}}>{fmt(Math.round(totalInv))}</td>
              <td/>
              <td className={`fw7 ${totalPnl>=0?"col-green":"col-red"}`} style={{padding:"8px 10px"}}>{fmt(Math.round(totalCur))}</td>
              <td className={`fw7 ${totalPnl>=0?"col-green":"col-red"}`} style={{padding:"8px 10px"}}>{totalPnl>=0?"+":""}{fmt(Math.round(totalPnl))}</td>
              <td className={`fw7 ${totalPct>=0?"col-green":"col-red"}`} style={{padding:"8px 10px"}}>{totalPct>=0?"+":""}{fmtN(totalPct)}%</td>
              <td colSpan={3}/>
            </tr></tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

/* ═══ HISTORY TAB ════════════════════════════════════════ */
export function HistoryTab({ trades, onDelete }) {
  const closed = trades.filter(t => ["TARGET","SL","MANUAL_EXIT","CLOSED"].includes(t.status));
  const wins   = closed.filter(t => (t.exitPrice||0) >= t.entry);
  const histPnl= closed.reduce((s,t) => s + ((t.exitPrice||t.entry)-t.entry)*(t.qty||0), 0);
  return (
    <div className="tab-content">
      <div className="sec-hdr" style={{marginBottom:12}}>
        <span>Trade History [{closed.length}]</span>
        <span style={{fontSize:10,color:"var(--muted2)"}}>
          Win Rate: <span className="col-green">{closed.length?Math.round(wins.length/closed.length*100):0}%</span>
          &nbsp;· Realised P&L: <span className={histPnl>=0?"col-green":"col-red"}>{histPnl>=0?"+":""}{fmt(Math.round(histPnl))}</span>
        </span>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:8,marginBottom:14}}>
        {[{l:"Total",v:closed.length,c:""},{l:"Won",v:wins.length,c:"col-green"},{l:"Lost",v:closed.length-wins.length,c:"col-red"},{l:"Realised P&L",v:`${histPnl>=0?"+":""}${fmt(Math.round(histPnl))}`,c:histPnl>=0?"col-green":"col-red"}].map(x=>(
          <div key={x.l} style={{background:"var(--panel2)",border:"1px solid var(--border)",padding:"10px 12px"}}>
            <div style={{fontSize:9,color:"var(--muted2)",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>{x.l}</div>
            <div className={`fw7 ${x.c}`} style={{fontSize:15}}>{x.v}</div>
          </div>
        ))}
      </div>
      {closed.length === 0 ? <Empty icon="📂" text="No closed trades yet." /> : (
        <div style={{overflowX:"auto",border:"1px solid var(--border)"}}>
          <table className="t-table">
            <thead><tr>{["Stock","Sector","Opened","Closed","Entry","Exit","Qty","P&L ₹","P&L %","Result",""].map(h=><th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {closed.map(t => {
                const ep  = t.exitPrice||t.entry;
                const pl  = (ep-t.entry)*(t.qty||0);
                const pp  = Number(pct(ep,t.entry));
                const win = pl>=0;
                return (
                  <tr key={t._id}>
                    <td className="fw7 col-amber">{t.name||(t.symbol||"").replace(".NS","")}</td>
                    <td className="col-muted">{t.sector||"—"}</td>
                    <td className="col-muted">{t.createdAt?new Date(t.createdAt).toLocaleDateString("en-IN"):"—"}</td>
                    <td className="col-muted">{t.closedAt ?new Date(t.closedAt).toLocaleDateString("en-IN") :"—"}</td>
                    <td>{fmt(t.entry)}</td>
                    <td className={win?"col-green":"col-red"}>{fmt(ep)}</td>
                    <td>{t.qty||0}</td>
                    <td className={`fw6 ${win?"col-green":"col-red"}`}>{win?"+":""}{fmt(Math.round(pl))}</td>
                    <td className={`fw7 ${win?"col-green":"col-red"}`}>{win?"+":""}{fmtN(pp)}%</td>
                    <td><Badge status={t.status}/></td>
                    <td><button className="btn btn-red btn-sm" onClick={()=>onDelete(t._id)}>✕</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ═══ ALERTS TAB ═════════════════════════════════════════ */
export function AlertsTab({ alerts, unread, onMarkAllRead, onDelete }) {
  return (
    <div className="tab-content">
      <div className="sec-hdr" style={{marginBottom:12}}>
        <span>Alert Log [{alerts.length}] · Unread: <span className="col-red">{unread}</span></span>
        {unread>0 && <button className="btn btn-sm" onClick={onMarkAllRead}>MARK ALL READ</button>}
      </div>
      {alerts.length===0 ? (
        <Empty icon="🔔" text="No alerts yet. Alerts trigger automatically when price conditions are met." />
      ) : (
        <div style={{border:"1px solid var(--border)"}}>
          {alerts.map(a => {
            const m = alertMeta(a.type);
            return (
              <div key={a._id} className={`alert-item ${!a.read?"unread":""}`} style={{padding:"10px 14px"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}>
                  <span style={{fontSize:10,fontWeight:700,color:m.col,letterSpacing:"0.08em"}}>{m.icon} {a.type}</span>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <span style={{fontSize:9,color:"var(--muted2)"}}>
                      {new Date(a.createdAt||Date.now()).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}
                    </span>
                    {a.emailSent && <span style={{fontSize:9,color:"var(--green)"}}>📧</span>}
                    <button className="btn btn-red btn-sm" onClick={()=>onDelete(a._id)}>✕</button>
                  </div>
                </div>
                <div style={{fontSize:11,fontWeight:600,color:"var(--text2)"}}>{a.symbol}</div>
                {a.price>0 && <div style={{fontSize:10,color:"var(--muted2)"}}>Price: {fmt(a.price)}</div>}
                <div style={{fontSize:10,color:"var(--text)",marginTop:2}}>{a.message}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══ PERF LOG TAB ═══════════════════════════════════════ */
export function PerfLogTab({ monthly, capital, onAdd, onDelete }) {
  const ref = useRef(null); const ch = useRef(null);
  useEffect(() => {
    if (!ref.current || !monthly.length) return;
    if (ch.current) ch.current.destroy();
    ch.current = new Chart(ref.current, {
      type:"line",
      data:{ labels:monthly.map(m=>m.month), datasets:[
        { label:"End",  data:monthly.map(m=>m.end),   borderColor:"#00e676",backgroundColor:"rgba(0,230,118,0.06)",borderWidth:1.5,pointBackgroundColor:"#00e676",pointRadius:4,fill:true,tension:0.4 },
        { label:"Start",data:monthly.map(m=>m.start), borderColor:"rgba(255,153,0,0.3)",borderWidth:1,borderDash:[3,3],pointRadius:0,fill:false,tension:0.4 },
      ]},
      options:{ responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},
        scales:{ x:{grid:{color:"rgba(255,153,0,0.07)"},ticks:{color:"#5a5a44",font:{size:9,family:"IBM Plex Mono"}}},
          y:{grid:{color:"rgba(255,153,0,0.07)"},ticks:{color:"#5a5a44",font:{size:9,family:"IBM Plex Mono"},callback:v=>"₹"+(v/1000).toFixed(0)+"k"}} } }
    });
    return ()=>{ if(ch.current) ch.current.destroy(); };
  },[monthly]);

  const latestCap = monthly.length ? monthly[monthly.length-1].end : capital;
  const overallRet= Number(pct(latestCap, capital));

  return (
    <div className="tab-content">
      <div className="sec-hdr" style={{marginBottom:12}}>
        <span>Monthly Performance Log</span>
        <button className="btn btn-sm" onClick={onAdd}>+ ADD MONTH</button>
      </div>
      <div style={{border:"1px solid var(--border)",background:"var(--panel)",padding:16,marginBottom:16}}>
        <div className="chart-wrap"><canvas ref={ref}/></div>
      </div>
      <div style={{overflowX:"auto",border:"1px solid var(--border)"}}>
        <table className="t-table">
          <thead><tr>{["Month","Start","End","P&L","Return %",""].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {monthly.map((m,i)=>{
              const pl=m.end-m.start,ret=Number(pct(m.end,m.start)),pos=pl>=0;
              return (
                <tr key={m._id||i}>
                  <td className="fw6 col-amber">{m.month}</td>
                  <td>{fmt(m.start)}</td>
                  <td className={pos?"col-green":"col-red"}>{fmt(m.end)}</td>
                  <td className={`fw6 ${pos?"col-green":"col-red"}`}>{pos?"+":""}{fmt(Math.round(pl))}</td>
                  <td className={`fw7 ${pos?"col-green":"col-red"}`}>{pos?"+":""}{fmtN(ret)}%</td>
                  <td><button className="btn btn-red btn-sm" onClick={()=>onDelete(m._id||i)}>✕</button></td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr style={{background:"rgba(255,153,0,0.05)",borderTop:"1px solid var(--border2)"}}>
            <td className="fw7 col-amber" style={{padding:"8px 10px"}}>OVERALL</td>
            <td style={{padding:"8px 10px"}}>{fmt(capital)}</td>
            <td className={latestCap>=capital?"col-green":"col-red"} style={{padding:"8px 10px"}}>{fmt(latestCap)}</td>
            <td className={`fw6 ${latestCap>=capital?"col-green":"col-red"}`} style={{padding:"8px 10px"}}>{latestCap>=capital?"+":""}{fmt(Math.round(latestCap-capital))}</td>
            <td className={`fw7 ${overallRet>=0?"col-green":"col-red"}`} style={{padding:"8px 10px"}}>{overallRet>=0?"+":""}{fmtN(overallRet)}%</td>
            <td/>
          </tr></tfoot>
        </table>
      </div>
    </div>
  );
}

/* ═══ STRATEGY GUIDE TAB ════════════════════════════════ */
export function StrategyTab() {
  const sections = [
    {title:"STEP 1 — MACRO REGIME FILTER", col:"var(--amber)",
     body:"The engine first checks NIFTY vs 200 EMA, India VIX level, and S&P 500 trend. If VIX > 25 or NIFTY is below 200 EMA → RISK-OFF → No new trades. Only in RISK-ON or SELECTIVE regimes does the scan proceed."},
    {title:"STEP 2 — TECHNICAL SCORING", col:"var(--green)",
     body:"Each stock is scored 0–100:\n• Price > 200 EMA: +25 pts (MANDATORY — filtered if missing)\n• Price > 50 EMA: +15 pts\n• Price > 20 EMA: +10 pts\n• Golden Cross (50 > 200 EMA): +10 pts\n• RSI 50–78: +15 pts\n• RSI rising: +5 pts\n• MACD bullish crossover: +10 pts\n• Clear entry pattern: +10 pts"},
    {title:"STEP 3 — ENTRY PATTERNS", col:"var(--cyan)",
     body:"BREAKOUT: Price closes above 20-day high with volume ≥ 1.3× average\nEMA50_BOUNCE: Price within 2.5% of 50 EMA and bouncing higher\nEMA20_PULLBACK: Price pulled back to 20 EMA and recovered"},
    {title:"STEP 4 — POSITION SIZING", col:"var(--purple)",
     body:"Max risk per trade = 1.5% of capital\nPosition size = Max Risk ÷ (Entry − Stop Loss)\nMax position = 30% of capital per trade\nStop Loss = 1.8 × ATR below entry (minimum at 98% of 50 EMA)\nTarget 1 = Entry + 2 × risk · Target 2 = Entry + 3.5 × risk"},
    {title:"ALERTS & EMAIL NOTIFICATIONS", col:"var(--blue)",
     body:"Alerts fire when:\n• BUY: Price hits entry zone\n• TARGET: Price reaches T1 or T2\n• SL_HIT: Price falls below stop loss\n• CLOSED: Trade manually closed\n\nEmail alerts sent via Gmail App Password when EMAIL_USER + EMAIL_PASS env vars are set."},
  ];
  return (
    <div className="tab-content" style={{maxWidth:800}}>
      <div className="sec-hdr" style={{marginBottom:12}}>Strategy Reference — EMA 200 Breakout v2.0</div>
      {sections.map(s => (
        <div key={s.title} style={{border:"1px solid var(--border)",marginBottom:8,background:"var(--panel)"}}>
          <div style={{background:"rgba(255,153,0,0.05)",borderBottom:"1px solid var(--border)",padding:"6px 12px",fontSize:10,fontWeight:700,color:s.col,letterSpacing:"0.1em"}}>{s.title}</div>
          <div style={{padding:"10px 14px",fontSize:11,color:"var(--text)",lineHeight:1.9,whiteSpace:"pre-line"}}>{s.body}</div>
        </div>
      ))}
      <div style={{border:"1px solid rgba(0,230,118,0.3)",background:"rgba(0,230,118,0.04)",padding:"14px 16px"}}>
        <div style={{fontSize:10,fontWeight:700,color:"var(--green)",marginBottom:10,letterSpacing:"0.1em"}}>QUICK FORMULA REFERENCE</div>
        <div style={{fontFamily:"'IBM Plex Mono',monospace",fontSize:11,color:"var(--text)",lineHeight:2.2}}>
          {"Position Size = (Capital × 1.5%) ÷ (Entry − Stop Loss)\n"}
          {"Target 1     = Entry + 2   × (Entry − Stop Loss)\n"}
          {"Target 2     = Entry + 3.5 × (Entry − Stop Loss)\n"}
          {"R:R          = (Target − Entry) ÷ (Entry − Stop Loss)"}
        </div>
      </div>
    </div>
  );
}
