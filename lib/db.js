"use strict";
const mongoose = require("mongoose");

// Cache connection across Vercel function invocations
// (warm lambda reuses the same Node.js process)
let cached = global._mongoCache;
if (!cached) {
  cached = global._mongoCache = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!process.env.MONGODB_URI) {
    throw new Error(
      "MONGODB_URI environment variable is not set. " +
      "Add it in Vercel → Project Settings → Environment Variables."
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, {
        bufferCommands:          false,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS:          30000,
      })
      .then(m => {
        console.log("[DB] MongoDB connected");
        return m;
      })
      .catch(err => {
        cached.promise = null; // allow retry next call
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

/* ── Schemas ── */
const TradeSchema = new mongoose.Schema({
  name:         { type: String, required: true },
  symbol:       { type: String, default: "" },
  sector:       { type: String, default: "Unknown" },
  entry:        { type: Number, required: true },
  sl:           { type: Number, required: true },
  target:       { type: Number, required: true },
  target2:      { type: Number, default: 0 },
  qty:          { type: Number, default: 0 },
  status:       { type: String, default: "WAITING", enum: ["WAITING","ACTIVE","TARGET","SL","MANUAL_EXIT","CLOSED"] },
  currentPrice: { type: Number, default: 0 },
  exitPrice:    { type: Number, default: 0 },
  ema200:       { type: Number, default: 0 },
  ema50:        { type: Number, default: 0 },
  rsi:          { type: Number, default: 0 },
  confidence:   { type: String, default: "MEDIUM" },
  entryType:    { type: String, default: "BREAKOUT" },
  rrRatio:      { type: Number, default: 2 },
  techScore:    { type: Number, default: 0 },
  fundScore:    { type: Number, default: 0 },
  closedAt:     { type: Date,   default: null },
}, { timestamps: true });

const AlertSchema = new mongoose.Schema({
  type:     { type: String, required: true },
  symbol:   { type: String, required: true },
  message:  { type: String, required: true },
  severity: { type: String, default: "INFO" },
  price:    { type: Number, default: 0 },
  read:     { type: Boolean, default: false },
  emailSent:{ type: Boolean, default: false },
}, { timestamps: true });

function getModel(name, schema) {
  return mongoose.models[name] || mongoose.model(name, schema);
}

function Trade() { return getModel("Trade", TradeSchema); }
function Alert() { return getModel("Alert", AlertSchema); }

module.exports = { connectDB, Trade, Alert };
