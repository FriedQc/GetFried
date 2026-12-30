require("dotenv").config();
const path = require("path");
const express = require("express");
const { AccessToken } = require("livekit-server-sdk");

const app = express();
const port = process.env.PORT || 10000;

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/token", async (req, res) => {
  const { LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL } = process.env;
  if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET || !LIVEKIT_URL) {
    return res.status(500).json({ error: "LiveKit env vars missing" });
  }
  const room = String(req.query.room || "general").slice(0, 64);
  const identity = String(req.query.identity || `user-${Date.now()}`).slice(0, 64);
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, { identity });
  at.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true });
  res.json({ token: await at.toJwt(), url: LIVEKIT_URL });
});

app.listen(port, () => console.log(`Get Fried prêt sur http://localhost:${port}`));
