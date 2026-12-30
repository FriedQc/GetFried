const state = {
  room: null,
  roomName: "general-voice",
  micEnabled: false,
  screenEnabled: false,
  statsTimer: null,
  lastBytesSent: 0,
  lastBytesRecv: 0,
  lastStatsTime: 0
};

const el = {
  roomTitle: document.getElementById("roomTitle"),
  bitrateReadout: document.getElementById("bitrateReadout"),
  connStatus: document.getElementById("connStatus"),
  userName: document.getElementById("userName"),
  btnConnect: document.getElementById("btnConnect"),
  btnMic: document.getElementById("btnMic"),
  btnShare: document.getElementById("btnShare"),
  btnLeave: document.getElementById("btnLeave"),
  screenVideo: document.getElementById("screenVideo"),
  screenPlaceholder: document.getElementById("screenPlaceholder"),
  participantsRow: document.getElementById("participantsRow"),
  chatLog: document.getElementById("chatLog"),
  chatForm: document.getElementById("chatForm"),
  chatInput: document.getElementById("chatInput")
};

function appendChat(author, text) {
  const line = document.createElement("div");
  line.textContent = `${author}: ${text}`;
  el.chatLog.appendChild(line);
  el.chatLog.scrollTop = el.chatLog.scrollHeight;
}

function setConnectedUI(connected) {
  el.btnConnect.disabled = connected;
  el.btnMic.disabled = !connected;
  el.btnShare.disabled = !connected;
  el.btnLeave.disabled = !connected;
  el.connStatus.textContent = connected ? "Connecté" : "Prêt";
}

function startBitrateMonitor() {
  stopBitrateMonitor();
  state.lastStatsTime = performance.now();
  state.statsTimer = setInterval(async () => {
    if (!state.room) return;
    let sent = 0;
    let recv = 0;
    for (const pub of state.room.localParticipant.trackPublications.values()) {
      const report = await pub.track?.getRTCStatsReport?.();
      if (!report) continue;
      report.forEach((r) => {
        if (r.type === "outbound-rtp" && typeof r.bytesSent === "number") sent += r.bytesSent;
      });
    }
    for (const p of state.room.remoteParticipants.values()) {
      for (const pub of p.trackPublications.values()) {
        const report = await pub.track?.getRTCStatsReport?.();
        if (!report) continue;
        report.forEach((r) => {
          if (r.type === "inbound-rtp" && typeof r.bytesReceived === "number") recv += r.bytesReceived;
        });
      }
    }
    const now = performance.now();
    const dt = (now - state.lastStatsTime) / 1000;
    if (dt > 0 && state.lastStatsTime > 0) {
      const txMbps = (((sent - state.lastBytesSent) * 8) / dt / 1e6).toFixed(1);
      const rxMbps = (((recv - state.lastBytesRecv) * 8) / dt / 1e6).toFixed(1);
      el.bitrateReadout.textContent = `TX: ${Math.max(0, txMbps)} Mbps · RX: ${Math.max(0, rxMbps)} Mbps`;
    }
    state.lastBytesSent = sent;
    state.lastBytesRecv = recv;
    state.lastStatsTime = now;
  }, 1500);
}

function stopBitrateMonitor() {
  if (state.statsTimer) clearInterval(state.statsTimer);
  state.statsTimer = null;
  state.lastBytesSent = 0;
  state.lastBytesRecv = 0;
  state.lastStatsTime = 0;
  el.bitrateReadout.textContent = "TX: 0.0 Mbps · RX: 0.0 Mbps";
}

function renderParticipants() {
  el.participantsRow.innerHTML = "";
  if (!state.room) return;
  const list = [state.room.localParticipant, ...state.room.remoteParticipants.values()];
  for (const p of list) {
    const card = document.createElement("div");
    card.className = "badge-net";
    card.textContent = p.identity || "Membre";
    el.participantsRow.appendChild(card);
  }
}

async function connectRoom() {
  const LK = window.LivekitClient;
  if (!LK) {
    appendChat("Système", "SDK LiveKit non chargé (mode offline P2P à brancher ici).");
    return;
  }
  const identity = (el.userName.textContent || "Fried52qc").trim();
  const res = await fetch(`/api/token?room=${encodeURIComponent(state.roomName)}&identity=${encodeURIComponent(identity)}`);
  const data = await res.json();
  if (!res.ok || !data.token) {
    appendChat("Système", data.error || "Erreur de token LiveKit.");
    return;
  }

  const room = new LK.Room();
  room.on(LK.RoomEvent.TrackSubscribed, (track, _pub, participant) => {
    if (track.kind === LK.Track.Kind.Video && track.source === LK.Track.Source.ScreenShare) {
      track.attach(el.screenVideo);
      el.screenPlaceholder.style.display = "none";
    } else if (track.kind === LK.Track.Kind.Audio) {
      const audioEl = track.attach();
      audioEl.dataset.participant = participant.identity;
      document.body.appendChild(audioEl);
    }
    renderParticipants();
  });

  room.on(LK.RoomEvent.ParticipantConnected, renderParticipants);
  room.on(LK.RoomEvent.ParticipantDisconnected, renderParticipants);
  room.on(LK.RoomEvent.DataReceived, (payload, participant) => {
    const msg = new TextDecoder().decode(payload);
    appendChat(participant?.identity || "Pair", msg);
  });

  await room.connect(data.url, data.token);
  state.room = room;
  setConnectedUI(true);
  renderParticipants();
  startBitrateMonitor();
  appendChat("Système", `Connecté à ${state.roomName}.`);
}

async function toggleMic() {
  if (!state.room) return;
  state.micEnabled = !state.micEnabled;
  await state.room.localParticipant.setMicrophoneEnabled(state.micEnabled);
  el.btnMic.textContent = state.micEnabled ? "Micro ON" : "Micro";
}

async function toggleShare() {
  if (!state.room) return;
  state.screenEnabled = !state.screenEnabled;
  await state.room.localParticipant.setScreenShareEnabled(state.screenEnabled, {
    audio: true,
    resolution: { width: 1920, height: 1080, frameRate: 60 },
    videoCodec: "vp9"
  });
  el.btnShare.textContent = state.screenEnabled ? "Arrêter 1080p" : "Partager 1080p";
}

async function leaveRoom() {
  stopBitrateMonitor();
  if (state.room) {
    await state.room.disconnect();
    state.room = null;
  }
  el.screenVideo.srcObject = null;
  el.screenPlaceholder.style.display = "block";
  el.participantsRow.innerHTML = "";
  state.micEnabled = false;
  state.screenEnabled = false;
  el.btnMic.textContent = "Micro";
  el.btnShare.textContent = "Partager 1080p";
  setConnectedUI(false);
}

document.querySelectorAll(".channel[data-room]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".channel[data-room]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.roomName = btn.dataset.room;
    el.roomTitle.textContent = `#${state.roomName}`;
  });
});

el.btnConnect.addEventListener("click", () => connectRoom().catch((e) => appendChat("Erreur", e.message)));
el.btnMic.addEventListener("click", () => toggleMic().catch((e) => appendChat("Erreur", e.message)));
el.btnShare.addEventListener("click", () => toggleShare().catch((e) => appendChat("Erreur", e.message)));
el.btnLeave.addEventListener("click", () => leaveRoom().catch((e) => appendChat("Erreur", e.message)));

el.chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = el.chatInput.value.trim();
  if (!text) return;
  el.chatInput.value = "";
  appendChat(el.userName.textContent || "Moi", text);
  if (state.room) {
    const data = new TextEncoder().encode(text);
    await state.room.localParticipant.publishData(data, { reliable: true });
  }
});

setConnectedUI(false);
