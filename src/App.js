import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import "./index.css";
import { tradesAPI, scannerAPI, alertsAPI, pricesAPI, marketAPI } from "./api";
import { Ticker, ToastStack, Modal, FInput, FSelect, Badge, StatRow, Loading, ErrBox, Empty, Btn, alertMeta, fmt, fmtN, pct } from "./components/UI";
import TradeCard      from "./components/TradeCard";
import AddTradeModal  from "./components/AddTradeModal";
import { ScannerTab, PortfolioTab, HistoryTab, AlertsTab, PerfLogTab, StrategyTab } from "./components/Panels";

/* ── helpers ──────────────────────────────────────────────── */
const now = () => new Date().toLocaleTimeString("en-IN", { hour12:false, timeZone:"Asia/Kolkata" });
const isMarketOpen = () => {
  const d = new Date(), ist = new Date(d.getTime() + 5.5*3600000), day = ist.getUTCDay();
  if (day===0||day===6) return false;
  const t = ist.getUTCHours()*60 + ist.getUTCMinutes();
  return t >= 555 && t <= 930;
};

const BLANK_CLOSE = { exitPrice:"", exitDate:new Date().toISOString().slice(0,10), result:"TARGET" };
const BLANK_MONTH = { month:"", start:"", end:"" };

export default function App() {
  /* ── core state ─────────────────────────────────────────── */
  const [tab,       setTab]     = useState("positions");
  const [trades,    setTrades]  = useState([]);
  const [alerts,    setAlerts]  = useState([]);
  const [prices,    setPrices]  = useState({});
  const [scanResult,setScanRes] = useState(null);
  const [monthly,   setMonthly] = useState([]);
  const [capital,   setCapital] = useState(100000);
  const [loading,   setLoading] = useState(true);
  const [scanning,  setScanning]= useState(false);
  const [scanErr,   setScanErr] = useState(null);
  const [initErr,   setInitErr] = useState(null);
  const [toasts,    setToasts]  = useState([]);
  const [unread,    setUnread]  = useState(0);
  const [time,      setTime]    = useState(now());
  const [lastUpd,   setLastUpd] = useState(null);

  /* ── modal state ────────────────────────────────────────── */
  const [modal,     setModal]   = useState(null); // "add"|"edit"|"close"|"month"
  const [editTrade, setEditTrade]=useState(null);
  const [closeTrade,setCloseTrd]=useState(null);
  const [closeForm, setCloseForm]=useState(BLANK_CLOSE);
  const [monthForm, setMonthForm]=useState(BLANK_MONTH);
  const [editCap,   setEditCap] = useState(false);
  const [tmpCap,    setTmpCap]  = useState("");

  const lastCheck  = useRef(Date.now() - 3_600_000);
  const prevPrices = useRef({});

  /* ── initial load ───────────────────────────────────────── */
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [t, al, pr] = await Promise.allSettled([
          tradesAPI.getAll(),
          alertsAPI.getAll(),
          pricesAPI.getAll(),
        ]);
        if (t.status  === "fulfilled" && Array.isArray(t.value))   setTrades(t.value);
        if (al.status === "fulfilled" && Array.isArray(al.value))  {
          setAlerts(al.value);
          setUnread(al.value.filter(a => !a.read).length);
        }
        if (pr.status === "fulfilled" && pr.value?.prices) {
          setPrices(pr.value.prices);
          setLastUpd(pr.value.updated);
        }
        if (t.status  === "rejected")  setInitErr("Cannot reach backend. Check Vercel deployment + env vars.");
        lastCheck.current = Date.now();
      } catch (e) {
        setInitErr(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* ── clock ── */
  useEffect(() => {
    const id = setInterval(() => setTime(now()), 1000);
    return () => clearInterval(id);
  }, []);

  /* ── price polling (30s) ── */
  const pollPrices = useCallback(async () => {
    try {
      const pr = await pricesAPI.getAll();
      if (!pr?.prices) return;
      Object.entries(pr.prices).forEach(([sym, q]) => {
        const prev = prevPrices.current[sym];
        if (prev && q.price && q.price !== prev) {
          const el = document.getElementById(`price-${sym.replace(/\W/g,"-")}`);
          if (el) {
            el.classList.remove("flash-g","flash-r");
            void el.offsetWidth;
            el.classList.add(q.price > prev ? "flash-g" : "flash-r");
          }
        }
        if (q.price) prevPrices.current[sym] = q.price;
      });
      setPrices(pr.prices);
      setLastUpd(pr.updated);
    } catch {}
  }, []);

  useEffect(() => { const id = setInterval(pollPrices, 30000); return () => clearInterval(id); }, [pollPrices]);

  /* ── alert polling (15s) ── */
  const pollAlerts = useCallback(async () => {
    try {
      const newA = await alertsAPI.getAll(lastCheck.current);
      if (Array.isArray(newA) && newA.length > 0) {
        setAlerts(prev => {
          const ids = new Set(prev.map(a => a._id));
          return [...newA.filter(a => !ids.has(a._id)), ...prev];
        });
        setUnread(n => n + newA.length);
        setToasts(prev => [...newA.slice(0,3), ...prev].slice(0,5));
      }
      lastCheck.current = Date.now();
    } catch {}
  }, []);

  useEffect(() => { const id = setInterval(pollAlerts, 15000); return () => clearInterval(id); }, [pollAlerts]);

  /* ── computed stats ─────────────────────────────────────── */
  const activeTrades = useMemo(() => trades.filter(t => !["TARGET","SL","MANUAL_EXIT","CLOSED"].includes(t.status)), [trades]);
  const closedTrades = useMemo(() => trades.filter(t =>  ["TARGET","SL","MANUAL_EXIT","CLOSED"].includes(t.status)), [trades]);

  const { totalInv, totalCur, totalPnl, totalPnlPct } = useMemo(() => {
    const inv = activeTrades.reduce((s,t) => s + (t.qty||0)*t.entry, 0);
    const cur = activeTrades.reduce((s,t) => {
      const q = prices[t.symbol] || prices[`${t.name}.NS`] || {};
      return s + (t.qty||0) * (q.price || t.currentPrice || t.entry);
    }, 0);
    return { totalInv:inv, totalCur:cur, totalPnl:cur-inv, totalPnlPct:Number(pct(cur,inv)) };
  }, [activeTrades, prices]);

  const { histPnl, histWins } = useMemo(() => {
    const hPnl  = closedTrades.reduce((s,t) => s + ((t.exitPrice||t.entry)-t.entry)*(t.qty||0), 0);
    const hWins = closedTrades.filter(t => (t.exitPrice||0) >= t.entry).length;
    return { histPnl:hPnl, histWins:hWins };
  }, [closedTrades]);

  const latestCap  = monthly.length ? monthly[monthly.length-1].end : capital;
  const overallRet = Number(pct(latestCap, capital));

  /* ── actions ──────────────────────────────────────────────── */
  const reloadTrades = async () => {
    const data = await tradesAPI.getAll().catch(() => null);
    if (data) setTrades(data);
  };

  const handleSaveTrade = async (payload, editId) => {
    if (editId) await tradesAPI.update(editId, payload);
    else         await tradesAPI.create(payload);
    await reloadTrades();
    await pollPrices();
  };

  const markBought = async (id) => {
    await tradesAPI.update(id, { status:"ACTIVE" }).catch(e => alert(e.message));
    await reloadTrades();
  };

  const deleteTrade = async (id) => {
    if (!window.confirm("Delete this trade?")) return;
    await tradesAPI.delete(id).catch(() => {});
    await reloadTrades();
  };

  const openClose = (t) => {
    const q = prices[t.symbol] || prices[`${t.name}.NS`] || {};
    setCloseTrd(t);
    setCloseForm({ exitPrice: String(q.price || t.currentPrice || t.entry || ""), exitDate: new Date().toISOString().slice(0,10), result: "TARGET" });
    setModal("close");
  };

  const confirmClose = async () => {
    try {
      await tradesAPI.close(closeTrade._id, { ...closeForm, exitPrice: Number(closeForm.exitPrice) });
      await reloadTrades();
      setModal(null);
    } catch (e) {
      alert(e.message);
    }
  };

  const runScanner = async () => {
    setScanning(true);
    setScanErr(null);
    try {
      const r = await scannerAPI.run();
      setScanRes(r);
      if (r.picks?.length === 0) setScanErr("No stocks matched the strategy criteria today. Market may be in risk-off mode.");
      setTab("scanner");
    } catch (e) {
      setScanErr(e.message || "Scanner failed — see error panel");
      setTab("scanner");
    } finally {
      setScanning(false);
    }
  };

  const markAllRead = async () => {
    await alertsAPI.markAllRead().catch(() => {});
    setAlerts(prev => prev.map(a => ({ ...a, read:true })));
    setUnread(0);
  };

  const deleteAlert = async (id) => {
    await alertsAPI.delete(id).catch(() => {});
    setAlerts(prev => prev.filter(a => a._id !== id));
  };

  const applyCapital = () => { const v = Number(tmpCap); if (v > 0) setCapital(v); setEditCap(false); };

  const addMonth = () => {
    if (!monthForm.month || !monthForm.start || !monthForm.end) return;
    setMonthly(prev => [...prev, { ...monthForm, start:Number(monthForm.start), end:Number(monthForm.end), _id:Date.now() }]);
    setMonthForm(BLANK_MONTH);
    setModal(null);
  };

  const marketOpen = isMarketOpen();

  /* ── LOADING SCREEN ─────────────────────────────────────── */
  if (loading) return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:"var(--bg)"}}>
      <div style={{textAlign:"center"}}>
        <div className="spinner" style={{margin:"0 auto 16px"}}/>
        <div style={{color:"var(--amber)",fontSize:13,letterSpacing:"0.12em",fontWeight:700}}>EMA TRADING TERMINAL</div>
        <div style={{color:"var(--muted2)",fontSize:10,marginTop:6}}>Connecting to Vercel backend...</div>
      </div>
    </div>
  );

  /* ── MAIN RENDER ─────────────────────────────────────────── */
  return (
    <div style={{display:"flex",flexDirection:"column",height:"100vh",overflow:"hidden"}}>

      {/* TOP BAR */}
      <div className="topbar">
        <div className="topbar-logo">
          <div className="logo-dots">
            <div className="logo-dot" style={{background:"#ff9900"}}/>
            <div className="logo-dot" style={{background:"#00e676"}}/>
            <div className="logo-dot" style={{background:"#00b0ff"}}/>
          </div>
          <span className="logo-name">EMA TERMINAL</span>
          <span className="logo-ver">v3.0 · NSE</span>
        </div>
        <div className="topbar-right">
          <span>
            <span className={`live-dot ${marketOpen?"":"off"}`} style={{marginRight:4}}/>
            {marketOpen ? <span className="col-green">MARKET OPEN</span> : <span style={{color:"var(--muted2)"}}>MARKET CLOSED</span>}
          </span>
          <span className="col-amber">{time} IST</span>
          {initErr && <span style={{color:"var(--red)",fontSize:9}}>⚠ API offline</span>}
          {/* Editable capital */}
          <span>
            {editCap ? (
              <span style={{display:"inline-flex",gap:5,alignItems:"center"}}>
                <input type="number" value={tmpCap} onChange={e=>setTmpCap(e.target.value)}
                  onKeyDown={e=>e.key==="Enter"&&applyCapital()}
                  style={{width:90,background:"rgba(255,255,255,0.05)",border:"1px solid var(--amber)",color:"var(--text2)",padding:"2px 6px",fontSize:11,fontFamily:"inherit",outline:"none"}}/>
                <button className="btn btn-sm" onClick={applyCapital}>✓</button>
                <button className="btn btn-sm" onClick={()=>setEditCap(false)}>✕</button>
              </span>
            ) : (
              <span style={{cursor:"pointer"}} onClick={()=>{setTmpCap(String(capital));setEditCap(true);}}>
                Capital: <span className="col-amber">{fmt(capital)}</span>{" "}
                <span style={{fontSize:9,color:"var(--muted2)"}}>✎</span>
              </span>
            )}
          </span>
          {lastUpd && <span style={{fontSize:9,color:"var(--muted2)"}}>↻ {new Date(lastUpd).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata"})}</span>}
        </div>
      </div>

      {/* TICKER */}
      <Ticker prices={prices}/>

      {/* FUNCTION KEY NAV */}
      <div className="fnbar">
        {[["positions","Positions","1"],["scanner","Scanner","2"],["portfolio","Portfolio","3"],
          ["history","History","4"],["alerts","Alerts","5"],["log","Perf Log","6"],["strategy","Strategy","7"]
        ].map(([id,label,num]) => (
          <button key={id} className={`fn-key ${tab===id?"active":""}`} onClick={()=>setTab(id)}>
            <span className="fn-num">[F{num}]</span> {label}
            {id==="alerts" && unread>0 && <span className="fn-badge">{unread}</span>}
          </button>
        ))}
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:8,paddingRight:12}}>
          <button className="btn btn-sm" onClick={()=>setModal("add")}>+ NEW TRADE</button>
        </div>
      </div>

      {/* INIT ERROR */}
      {initErr && tab==="positions" && <ErrBox msg={initErr}/>}

      {/* ══ POSITIONS TAB (3-col layout) ══ */}
      {tab === "positions" && (
        <div className="main-layout" style={{flex:1,overflow:"hidden"}}>
          {/* LEFT */}
          <div className="left-panel">
            <div className="pane">
              <div className="pane-hdr">Portfolio</div>
              <StatRow label="Capital"      value={fmt(capital)}/>
              <StatRow label="Invested"     value={fmt(Math.round(totalInv))}/>
              <StatRow label="Current Value"value={fmt(Math.round(totalCur))}  colorClass={totalPnl>=0?"col-green":"col-red"}/>
              <StatRow label="Active P&L"   value={`${totalPnl>=0?"+":""}${fmt(Math.round(totalPnl))}`} colorClass={totalPnl>=0?"col-green":"col-red"}/>
              <StatRow label="Return"       value={`${totalPnlPct>=0?"+":""}${fmtN(totalPnlPct)}%`}    colorClass={totalPnlPct>=0?"col-green":"col-red"}/>
              <StatRow label="Realised P&L" value={`${histPnl>=0?"+":""}${fmt(Math.round(histPnl))}`}  colorClass={histPnl>=0?"col-green":"col-red"}/>
              <StatRow label="Win Rate"     value={closedTrades.length?`${Math.round(histWins/closedTrades.length*100)}%`:"—"} colorClass="col-cyan"/>
              <div className="stat-row">
                <span style={{fontSize:10,color:"var(--muted2)",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>Positions</span>
                <span style={{fontSize:11}}>
                  <span className="col-blue">{activeTrades.filter(t=>t.status==="ACTIVE").length} active</span>
                  {" / "}
                  <span className="col-amber">{activeTrades.filter(t=>t.status==="WAITING").length} waiting</span>
                </span>
              </div>
            </div>

            {/* Market indices */}
            <div className="pane">
              <div className="pane-hdr">Market</div>
              {["^NSEI","^NSEBANK"].map(sym => {
                const q = prices[sym];
                if (!q) return <StatRow key={sym} label={sym.replace("^","")} value="—"/>;
                const up = (q.changePct||0) >= 0;
                return (
                  <div key={sym} className="stat-row">
                    <span style={{fontSize:10,color:"var(--muted2)",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>{sym.replace("^","")}</span>
                    <span>
                      <span className={`fw6 ${up?"col-green":"col-red"}`}>{q.price?.toLocaleString("en-IN")}</span>
                      <span style={{fontSize:10,color:up?"var(--green)":"var(--red)",marginLeft:4}}>
                        {up?"▲":"▼"}{Math.abs(fmtN(q.changePct||0))}%
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Scanner shortcut */}
            <div className="pane">
              <div className="pane-hdr">
                <span>Scanner</span>
                {scanResult?.picks?.length > 0 && (
                  <span style={{fontSize:9,color:"var(--cyan)"}}>{scanResult.picks.length} picks</span>
                )}
              </div>
              <div style={{padding:10}}>
                {scanResult?.picks?.length > 0 && (
                  <div style={{marginBottom:8}}>
                    {scanResult.picks.map(p => (
                      <div key={p.symbol} style={{padding:"4px 6px",background:"var(--cbg)",borderLeft:"2px solid var(--cyan)",marginBottom:4,fontSize:10}}>
                        <span className="col-cyan fw6">{p.name}</span>
                        <span className="col-muted" style={{marginLeft:6}}>Score:{p.score}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button className="btn btn-sm" style={{width:"100%"}} onClick={runScanner} disabled={scanning}>
                  {scanning ? "⟳ SCANNING..." : "▶ RUN SCANNER"}
                </button>
              </div>
            </div>

            {/* Alerts preview */}
            <div className="pane">
              <div className="pane-hdr">
                <span>Alerts</span>
                {unread>0 && <span className="fn-badge">{unread}</span>}
              </div>
              {alerts.slice(0,5).map(a => {
                const m = alertMeta(a.type);
                return (
                  <div key={a._id} className={`alert-item ${!a.read?"unread":""}`}>
                    <div style={{display:"flex",justifyContent:"space-between"}}>
                      <span style={{fontSize:9,fontWeight:700,color:m.col}}>{m.icon} {a.type}</span>
                      <span style={{fontSize:9,color:"var(--muted2)"}}>{new Date(a.createdAt||Date.now()).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"})}</span>
                    </div>
                    <div style={{fontSize:10,color:"var(--text)",marginTop:2}}>{a.symbol}: {a.message}</div>
                  </div>
                );
              })}
              {alerts.length===0 && <div style={{padding:"10px",fontSize:10,color:"var(--muted2)"}}>No alerts yet</div>}
            </div>
          </div>

          {/* CENTER — Trade cards */}
          <div className="center-pane">
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 12px",borderBottom:"1px solid var(--border)",background:"var(--panel)"}}>
              <span style={{fontSize:10,fontWeight:700,color:"var(--amber)",textTransform:"uppercase",letterSpacing:"0.1em"}}>
                Positions [{activeTrades.length}]
              </span>
              <button className="btn btn-sm" onClick={()=>setModal("add")}>+ ADD POSITION</button>
            </div>
            {activeTrades.length === 0 ? (
              <Empty icon="◧" text="No positions. Add trades or run the scanner."
                action={<><button className="btn btn-solid" style={{marginRight:8}} onClick={()=>setModal("add")}>+ ADD TRADE</button><button className="btn" onClick={runScanner}>▶ RUN SCANNER</button></>}/>
            ) : (
              activeTrades.map(t => (
                <TradeCard key={t._id} trade={t} prices={prices}
                  onEdit={()=>{ setEditTrade(t); setModal("edit"); }}
                  onDelete={()=>deleteTrade(t._id)}
                  onMarkBought={()=>markBought(t._id)}
                  onSell={()=>openClose(t)}/>
              ))
            )}
          </div>

          {/* RIGHT — Alert feed */}
          <div className="right-panel">
            <div className="pane-hdr">
              <span>Alert Feed</span>
              {unread>0 && <button className="btn btn-sm" onClick={markAllRead} style={{fontSize:9}}>Read All</button>}
            </div>
            {alerts.length===0 && (
              <div style={{padding:14,fontSize:10,color:"var(--muted2)",lineHeight:1.7}}>
                No alerts yet.<br/>Alerts fire automatically when trade conditions are met.
              </div>
            )}
            {alerts.map(a => {
              const m = alertMeta(a.type);
              return (
                <div key={a._id} className={`alert-item ${!a.read?"unread":""}`}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontSize:9,fontWeight:700,color:m.col}}>{m.icon} {a.type}</span>
                    <span style={{fontSize:9,color:"var(--muted2)"}}>{new Date(a.createdAt||Date.now()).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata"})}</span>
                  </div>
                  <div style={{fontSize:10,color:"var(--muted2)",fontWeight:600,marginTop:1}}>{a.symbol}</div>
                  <div style={{fontSize:10,color:"var(--text)",marginTop:2}}>{a.message}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OTHER TABS */}
      {tab==="scanner"  && <ScannerTab  result={scanResult} scanning={scanning} onRunScan={runScanner} onAddTrade={f=>{setEditTrade(null);setModal("add");/* prefill via AddTradeModal */}} capital={capital} error={scanErr}/>}
      {tab==="portfolio"&& <PortfolioTab trades={activeTrades} prices={prices} capital={capital}/>}
      {tab==="history"  && <HistoryTab  trades={trades} onDelete={deleteTrade}/>}
      {tab==="alerts"   && <AlertsTab   alerts={alerts} unread={unread} onMarkAllRead={markAllRead} onDelete={deleteAlert}/>}
      {tab==="log"      && <PerfLogTab  monthly={monthly} capital={capital} onAdd={()=>{setMonthForm({month:"",start:String(latestCap),end:""});setModal("month");}} onDelete={id=>setMonthly(p=>p.filter(m=>(m._id||m.id)!==id))}/>}
      {tab==="strategy" && <StrategyTab/>}

      {/* ══ MODALS ══ */}
      {/* Add Trade */}
      <AddTradeModal
        show={modal==="add"}
        onClose={()=>setModal(null)}
        onSave={handleSaveTrade}
        capital={capital}
      />

      {/* Edit Trade */}
      <AddTradeModal
        show={modal==="edit"}
        onClose={()=>{ setModal(null); setEditTrade(null); }}
        onSave={handleSaveTrade}
        editTrade={editTrade}
        capital={capital}
      />

      {/* Close Trade */}
      <Modal show={modal==="close"} onClose={()=>setModal(null)} title={`CLOSE — ${closeTrade?.name}`}>
        {closeTrade && (
          <>
            <div style={{background:"var(--abg)",border:"1px solid var(--border)",padding:"10px 12px",marginBottom:14,fontSize:11}}>
              <div style={{display:"flex",justifyContent:"space-between"}}>
                <span className="fw7 col-amber">{closeTrade.name}</span>
                <Badge status={closeTrade.status}/>
              </div>
              <div className="col-muted" style={{marginTop:4}}>
                Entry:{fmt(closeTrade.entry)} · SL:{fmt(closeTrade.sl)} · Target:{fmt(closeTrade.target)} · Qty:{closeTrade.qty}
              </div>
            </div>
            <FInput label="Exit Price (₹)" type="number" value={closeForm.exitPrice} onChange={e=>setCloseForm({...closeForm,exitPrice:e.target.value})} placeholder="Exit price"/>
            <FInput label="Exit Date" type="date" value={closeForm.exitDate} onChange={e=>setCloseForm({...closeForm,exitDate:e.target.value})}/>
            <FSelect label="Exit Reason" value={closeForm.result} onChange={e=>setCloseForm({...closeForm,result:e.target.value})} options={["TARGET","SL","MANUAL_EXIT"]}/>
            {closeForm.exitPrice && Number(closeForm.exitPrice) > 0 && (() => {
              const ep = Number(closeForm.exitPrice);
              const pl = (ep - closeTrade.entry) * (closeTrade.qty||0);
              const pp = Number(pct(ep, closeTrade.entry));
              const win= pl >= 0;
              return (
                <div style={{background:win?"var(--gbg)":"var(--rbg)",border:`1px solid ${win?"rgba(0,230,118,0.3)":"rgba(255,23,68,0.3)"}`,padding:"12px 14px",marginBottom:14,display:"flex",gap:24}}>
                  <div><div style={{fontSize:9,color:"var(--muted2)",marginBottom:2}}>P&L</div><div className={`fw7 ${win?"col-green":"col-red"}`} style={{fontSize:18}}>{win?"+":""}{fmt(Math.round(pl))}</div></div>
                  <div><div style={{fontSize:9,color:"var(--muted2)",marginBottom:2}}>Return</div><div className={`fw7 ${win?"col-green":"col-red"}`} style={{fontSize:18}}>{win?"+":""}{fmtN(pp)}%</div></div>
                </div>
              );
            })()}
            <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
              <button className="btn" onClick={()=>setModal(null)}>CANCEL</button>
              <button className="btn btn-green" onClick={confirmClose} disabled={!closeForm.exitPrice}>CONFIRM CLOSE</button>
            </div>
          </>
        )}
      </Modal>

      {/* Add Monthly */}
      <Modal show={modal==="month"} onClose={()=>setModal(null)} title="ADD MONTHLY RECORD">
        <FInput label="Month (e.g. Jun 2025)" value={monthForm.month} onChange={e=>setMonthForm({...monthForm,month:e.target.value})} placeholder="Jun 2025"/>
        <FInput label="Capital at Start (₹)" type="number" value={monthForm.start} onChange={e=>setMonthForm({...monthForm,start:e.target.value})}/>
        <FInput label="Capital at End (₹)"   type="number" value={monthForm.end}   onChange={e=>setMonthForm({...monthForm,end:e.target.value})}/>
        {monthForm.start && monthForm.end && (
          <div style={{fontSize:11,padding:"8px 10px",background:"var(--abg)",border:"1px solid var(--border)",marginBottom:12}}>
            Return: <span className={`fw6 ${Number(monthForm.end)>=Number(monthForm.start)?"col-green":"col-red"}`}>
              {pct(monthForm.end,monthForm.start)}%
            </span>
          </div>
        )}
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
          <button className="btn" onClick={()=>setModal(null)}>CANCEL</button>
          <button className="btn btn-green" onClick={addMonth} disabled={!monthForm.month||!monthForm.start||!monthForm.end}>SAVE</button>
        </div>
      </Modal>

      {/* Toasts */}
      <ToastStack toasts={toasts} onDismiss={id=>setToasts(p=>p.filter(t=>(t._id||t.id)!==id))}/>
    </div>
  );
}
