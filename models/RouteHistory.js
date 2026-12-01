const mongoose = require("mongoose");
const routeHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  source: String,
  destination: String,
  distanceKm: Number,
  durationMin: Number,
  algorithm: String
}, { timestamps: true });
module.exports = mongoose.model("RouteHistory", routeHistorySchema);
