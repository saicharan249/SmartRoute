require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const connectDB = require("./config/db");

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "SmartRoute API is running" });
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/history", require("./routes/history"));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 3000;
async function start() {
  if (process.env.MONGO_URI) {
    await connectDB();
  } else {
    console.warn("MONGO_URI is not set. Demo mode: accounts/history are stored in browser localStorage.");
  }
  app.listen(PORT, () => console.log(`SmartRoute running at http://localhost:${PORT}`));
}
start().catch(err => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});
