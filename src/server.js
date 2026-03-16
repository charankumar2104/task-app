require("dotenv").config();
const express = require("express");
const cors    = require("cors");
const path    = require("path");
const { initDB } = require("./config/db");

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

app.use("/api/customers", require("./routes/customers"));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

// Serve index.html for all other routes
app.get("*", (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/index.html"))
);

initDB().then(() => {
  app.listen(PORT, () =>
    console.log(`🚀  CRM running at http://localhost:${PORT}`)
  );
}).catch(err => {
  console.error("❌  DB init failed:", err.message);
  process.exit(1);
});
