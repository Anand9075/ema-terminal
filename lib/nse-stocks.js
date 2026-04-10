"use strict";
/**
 * NSE top-200 stocks with sector mapping.
 * Used for instant autocomplete in the search bar.
 * No API call needed — client-side filtered.
 */
const NSE_STOCKS = [
  // NIFTY 50
  { symbol:"RELIANCE.NS",    name:"Reliance Industries",       sector:"Energy",     exchange:"NSE" },
  { symbol:"TCS.NS",         name:"Tata Consultancy Services", sector:"IT",         exchange:"NSE" },
  { symbol:"HDFCBANK.NS",    name:"HDFC Bank",                 sector:"Banking",    exchange:"NSE" },
  { symbol:"ICICIBANK.NS",   name:"ICICI Bank",                sector:"Banking",    exchange:"NSE" },
  { symbol:"INFY.NS",        name:"Infosys",                   sector:"IT",         exchange:"NSE" },
  { symbol:"HINDUNILVR.NS",  name:"Hindustan Unilever",        sector:"FMCG",       exchange:"NSE" },
  { symbol:"ITC.NS",         name:"ITC",                       sector:"FMCG",       exchange:"NSE" },
  { symbol:"BAJFINANCE.NS",  name:"Bajaj Finance",             sector:"Finance",    exchange:"NSE" },
  { symbol:"KOTAKBANK.NS",   name:"Kotak Mahindra Bank",       sector:"Banking",    exchange:"NSE" },
  { symbol:"LT.NS",          name:"Larsen & Toubro",           sector:"Infra",      exchange:"NSE" },
  { symbol:"HCLTECH.NS",     name:"HCL Technologies",          sector:"IT",         exchange:"NSE" },
  { symbol:"AXISBANK.NS",    name:"Axis Bank",                 sector:"Banking",    exchange:"NSE" },
  { symbol:"ASIANPAINT.NS",  name:"Asian Paints",              sector:"Consumer",   exchange:"NSE" },
  { symbol:"MARUTI.NS",      name:"Maruti Suzuki",             sector:"Auto",       exchange:"NSE" },
  { symbol:"SUNPHARMA.NS",   name:"Sun Pharmaceutical",        sector:"Pharma",     exchange:"NSE" },
  { symbol:"TITAN.NS",       name:"Titan Company",             sector:"Consumer",   exchange:"NSE" },
  { symbol:"WIPRO.NS",       name:"Wipro",                     sector:"IT",         exchange:"NSE" },
  { symbol:"BAJAJFINSV.NS",  name:"Bajaj Finserv",             sector:"Finance",    exchange:"NSE" },
  { symbol:"ONGC.NS",        name:"ONGC",                      sector:"Energy",     exchange:"NSE" },
  { symbol:"NTPC.NS",        name:"NTPC",                      sector:"Power",      exchange:"NSE" },
  { symbol:"POWERGRID.NS",   name:"Power Grid Corporation",    sector:"Power",      exchange:"NSE" },
  { symbol:"TECHM.NS",       name:"Tech Mahindra",             sector:"IT",         exchange:"NSE" },
  { symbol:"TATAMOTORS.NS",  name:"Tata Motors",               sector:"Auto",       exchange:"NSE" },
  { symbol:"BHARTIARTL.NS",  name:"Bharti Airtel",             sector:"Telecom",    exchange:"NSE" },
  { symbol:"TATASTEEL.NS",   name:"Tata Steel",                sector:"Metals",     exchange:"NSE" },
  { symbol:"HINDALCO.NS",    name:"Hindalco Industries",       sector:"Metals",     exchange:"NSE" },
  { symbol:"JSWSTEEL.NS",    name:"JSW Steel",                 sector:"Metals",     exchange:"NSE" },
  { symbol:"SBILIFE.NS",     name:"SBI Life Insurance",        sector:"Insurance",  exchange:"NSE" },
  { symbol:"DRREDDY.NS",     name:"Dr. Reddy's Laboratories",  sector:"Pharma",     exchange:"NSE" },
  { symbol:"CIPLA.NS",       name:"Cipla",                     sector:"Pharma",     exchange:"NSE" },
  // NIFTY Next 50
  { symbol:"DLF.NS",         name:"DLF",                       sector:"Realty",     exchange:"NSE" },
  { symbol:"GODREJPROP.NS",  name:"Godrej Properties",         sector:"Realty",     exchange:"NSE" },
  { symbol:"OBEROIRLTY.NS",  name:"Oberoi Realty",             sector:"Realty",     exchange:"NSE" },
  { symbol:"PIIND.NS",       name:"PI Industries",             sector:"Chemicals",  exchange:"NSE" },
  { symbol:"PIDILITIND.NS",  name:"Pidilite Industries",       sector:"Chemicals",  exchange:"NSE" },
  { symbol:"DEEPAKNTR.NS",   name:"Deepak Nitrite",            sector:"Chemicals",  exchange:"NSE" },
  { symbol:"AARTIIND.NS",    name:"Aarti Industries",          sector:"Chemicals",  exchange:"NSE" },
  { symbol:"DIVISLAB.NS",    name:"Divi's Laboratories",       sector:"Pharma",     exchange:"NSE" },
  { symbol:"APOLLOHOSP.NS",  name:"Apollo Hospitals",          sector:"Healthcare", exchange:"NSE" },
  { symbol:"MAXHEALTH.NS",   name:"Max Healthcare",            sector:"Healthcare", exchange:"NSE" },
  { symbol:"NESTLEIND.NS",   name:"Nestle India",              sector:"FMCG",       exchange:"NSE" },
  { symbol:"BRITANNIA.NS",   name:"Britannia Industries",      sector:"FMCG",       exchange:"NSE" },
  { symbol:"DABUR.NS",       name:"Dabur India",               sector:"FMCG",       exchange:"NSE" },
  { symbol:"MARICO.NS",      name:"Marico",                    sector:"FMCG",       exchange:"NSE" },
  { symbol:"COLPAL.NS",      name:"Colgate-Palmolive India",   sector:"FMCG",       exchange:"NSE" },
  { symbol:"HAVELLS.NS",     name:"Havells India",             sector:"Consumer",   exchange:"NSE" },
  { symbol:"VOLTAS.NS",      name:"Voltas",                    sector:"Consumer",   exchange:"NSE" },
  { symbol:"WHIRLPOOL.NS",   name:"Whirlpool India",           sector:"Consumer",   exchange:"NSE" },
  { symbol:"POLYCAB.NS",     name:"Polycab India",             sector:"Capital Goods",exchange:"NSE"},
  { symbol:"ABB.NS",         name:"ABB India",                 sector:"Capital Goods",exchange:"NSE"},
  { symbol:"SIEMENS.NS",     name:"Siemens India",             sector:"Capital Goods",exchange:"NSE"},
  { symbol:"BPCL.NS",        name:"BPCL",                      sector:"Energy",     exchange:"NSE" },
  { symbol:"IOC.NS",         name:"Indian Oil Corporation",    sector:"Energy",     exchange:"NSE" },
  { symbol:"COALINDIA.NS",   name:"Coal India",                sector:"Mining",     exchange:"NSE" },
  { symbol:"BAJAJ-AUTO.NS",  name:"Bajaj Auto",                sector:"Auto",       exchange:"NSE" },
  { symbol:"EICHERMOT.NS",   name:"Eicher Motors",             sector:"Auto",       exchange:"NSE" },
  { symbol:"MAHINDRA.NS",    name:"Mahindra & Mahindra",       sector:"Auto",       exchange:"NSE" },
  { symbol:"M&M.NS",         name:"Mahindra & Mahindra",       sector:"Auto",       exchange:"NSE" },
  { symbol:"BOSCHLTD.NS",    name:"Bosch",                     sector:"Auto Ancillary",exchange:"NSE"},
  { symbol:"MOTHERSON.NS",   name:"Samvardhana Motherson",     sector:"Auto Ancillary",exchange:"NSE"},
  { symbol:"BALKRISIND.NS",  name:"Balkrishna Industries",     sector:"Auto Ancillary",exchange:"NSE"},
  { symbol:"INDIGO.NS",      name:"IndiGo (InterGlobe Aviation)",sector:"Aviation",exchange:"NSE" },
  { symbol:"TATACOMM.NS",    name:"Tata Communications",       sector:"Telecom",    exchange:"NSE" },
  { symbol:"INDIAMART.NS",   name:"IndiaMART InterMESH",       sector:"Internet",   exchange:"NSE" },
  { symbol:"NAUKRI.NS",      name:"Info Edge (Naukri)",        sector:"Internet",   exchange:"NSE" },
  { symbol:"ZOMATO.NS",      name:"Zomato",                    sector:"Internet",   exchange:"NSE" },
  { symbol:"PAYTM.NS",       name:"One97 Communications (Paytm)",sector:"Fintech",  exchange:"NSE" },
  { symbol:"HDFCLIFE.NS",    name:"HDFC Life Insurance",       sector:"Insurance",  exchange:"NSE" },
  { symbol:"ICICIPRULI.NS",  name:"ICICI Prudential Life",     sector:"Insurance",  exchange:"NSE" },
  { symbol:"ICICIGI.NS",     name:"ICICI Lombard General Ins", sector:"Insurance",  exchange:"NSE" },
  { symbol:"CHOLAFIN.NS",    name:"Cholamandalam Investment",  sector:"Finance",    exchange:"NSE" },
  { symbol:"MUTHOOTFIN.NS",  name:"Muthoot Finance",           sector:"Finance",    exchange:"NSE" },
  { symbol:"LICHSGFIN.NS",   name:"LIC Housing Finance",       sector:"Finance",    exchange:"NSE" },
  { symbol:"PFC.NS",         name:"Power Finance Corporation", sector:"Finance",    exchange:"NSE" },
  { symbol:"RECLTD.NS",      name:"REC Limited",               sector:"Finance",    exchange:"NSE" },
  { symbol:"IRFC.NS",        name:"Indian Railway Finance",    sector:"Finance",    exchange:"NSE" },
  { symbol:"SBI.NS",         name:"State Bank of India",       sector:"Banking",    exchange:"NSE" },
  { symbol:"BANDHANBNK.NS",  name:"Bandhan Bank",              sector:"Banking",    exchange:"NSE" },
  { symbol:"FEDERALBNK.NS",  name:"Federal Bank",              sector:"Banking",    exchange:"NSE" },
  { symbol:"IDFCFIRSTB.NS",  name:"IDFC First Bank",           sector:"Banking",    exchange:"NSE" },
  { symbol:"INDUSINDBK.NS",  name:"IndusInd Bank",             sector:"Banking",    exchange:"NSE" },
  { symbol:"RBLBANK.NS",     name:"RBL Bank",                  sector:"Banking",    exchange:"NSE" },
  { symbol:"YESBANK.NS",     name:"Yes Bank",                  sector:"Banking",    exchange:"NSE" },
  { symbol:"HEROMOTOCO.NS",  name:"Hero MotoCorp",             sector:"Auto",       exchange:"NSE" },
  { symbol:"TVSMOTORS.NS",   name:"TVS Motor Company",         sector:"Auto",       exchange:"NSE" },
  { symbol:"TATACHEM.NS",    name:"Tata Chemicals",            sector:"Chemicals",  exchange:"NSE" },
  { symbol:"UPL.NS",         name:"UPL",                       sector:"Chemicals",  exchange:"NSE" },
  { symbol:"GRASIM.NS",      name:"Grasim Industries",         sector:"Cement",     exchange:"NSE" },
  { symbol:"ULTRACEMCO.NS",  name:"UltraTech Cement",          sector:"Cement",     exchange:"NSE" },
  { symbol:"SHREECEM.NS",    name:"Shree Cement",              sector:"Cement",     exchange:"NSE" },
  { symbol:"AMBUJACEM.NS",   name:"Ambuja Cements",            sector:"Cement",     exchange:"NSE" },
  { symbol:"ACCLTD.NS",      name:"ACC",                       sector:"Cement",     exchange:"NSE" },
  { symbol:"TATACONSUM.NS",  name:"Tata Consumer Products",    sector:"FMCG",       exchange:"NSE" },
  { symbol:"MCDOWELL-N.NS",  name:"United Spirits",            sector:"Beverages",  exchange:"NSE" },
  { symbol:"VARUNBEV.NS",    name:"Varun Beverages",           sector:"Beverages",  exchange:"NSE" },
  { symbol:"IRCTC.NS",       name:"IRCTC",                     sector:"Travel",     exchange:"NSE" },
  { symbol:"ADANIENT.NS",    name:"Adani Enterprises",         sector:"Conglomerate",exchange:"NSE"},
  { symbol:"ADANIPORTS.NS",  name:"Adani Ports & SEZ",         sector:"Ports",      exchange:"NSE" },
  { symbol:"ADANIGREEN.NS",  name:"Adani Green Energy",        sector:"Power",      exchange:"NSE" },
  { symbol:"ADANIPOWER.NS",  name:"Adani Power",               sector:"Power",      exchange:"NSE" },
  { symbol:"ADANITRANS.NS",  name:"Adani Transmission",        sector:"Power",      exchange:"NSE" },
];

/**
 * Search the local list — instant, no network call.
 * @param {string} query
 * @returns {Array}
 */
function searchLocal(query = "") {
  if (!query || query.length < 2) return NSE_STOCKS.slice(0, 8);
  const q = query.toUpperCase().trim();
  return NSE_STOCKS.filter(s =>
    s.symbol.includes(q) ||
    s.name.toUpperCase().includes(q) ||
    s.sector.toUpperCase().includes(q)
  ).slice(0, 10);
}

/** Get a stock by exact symbol. */
function getBySymbol(symbol) {
  return NSE_STOCKS.find(s => s.symbol === symbol || s.symbol.replace(".NS","") === symbol.replace(".NS","")) || null;
}

module.exports = { NSE_STOCKS, searchLocal, getBySymbol };
