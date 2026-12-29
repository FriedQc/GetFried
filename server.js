require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { AccessToken } = require('livekit-server-sdk');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/token', async (req, res) => {
  try {
    const { roomName, participantName } = req.body;
    if (!roomName || !participantName) {
      return res.status(400).json({ error: 'roomName et participantName requis' });
    }
    const at = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      { identity: participantName }
    );
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true
    });
    const token = await at.toJwt();
    res.json({ token, url: process.env.LIVEKIT_URL });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur génération token' });
  }
});

// === GF_VOICE_ROSTER_API ===
const { RoomServiceClient } = require("livekit-server-sdk");

app.get("/api/voice-roster", async (req, res) => {
try {
const rawUrl = process.env.LIVEKIT_URL || process.env.LIVEKIT_HOST || "";
const host = rawUrl.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://");
const apiKey = process.env.LIVEKIT_API_KEY || "";
const apiSecret = process.env.LIVEKIT_API_SECRET || "";
if (!host || !apiKey || !apiSecret) {
  return res.json({ rooms: {}, configured: false });
}
const svc = new RoomServiceClient(host, apiKey, apiSecret);
const rooms = await svc.listRooms();
const out = {};
for (const r of rooms) {
  const parts = await svc.listParticipants(r.name);
  const key = (r.name || "").toLowerCase().trim();
  out[key] = parts.map(p => {
    let avatar = null;
    if (p.metadata) {
      try { avatar = JSON.parse(p.metadata).avatar || null; } catch (_) {}
    }
    return { name: p.name || p.identity || "Utilisateur", avatar };
  });
}
res.json({ rooms: out, configured: true });
} catch (e) {
res.json({ rooms: {}, error: e.message });
}
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log('Get Fried prêt sur http://localhost:' + port));

