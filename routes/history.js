const router = require("express").Router();
const auth = require("../middleware/auth");
const History = require("../models/RouteHistory");

router.get("/", auth, async (req, res) => {
  try {
    const rows = await History.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, history: rows });
  } catch { res.status(500).json({ success: false, message: "Could not load history." }); }
});

router.post("/", auth, async (req, res) => {
  try {
    const { source, destination, distanceKm, durationMin, algorithm } = req.body;
    if (!source || !destination || !Number.isFinite(distanceKm) || !Number.isFinite(durationMin))
      return res.status(400).json({ success: false, message: "Invalid route history data." });
    const row = await History.create({ userId: req.user.id, source, destination, distanceKm, durationMin, algorithm: algorithm || "Dijkstra" });
    res.status(201).json({ success: true, item: row });
  } catch { res.status(500).json({ success: false, message: "Could not save route." }); }
});
module.exports = router;
