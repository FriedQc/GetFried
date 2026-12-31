import { Room, RoomEvent, Track } from 'livekit-client';
﻿import { useEffect, useRef, useState } from 'react';
import { sfx } from './sounds';
import './theme-overrides.css';
import {
  Hash,
  Gamepad2,
  Radio,
  Headphones,
  Mic,
  MicOff,
  HeadphoneOff,
  Settings,
  MessageSquare,
  X,
  PhoneOff,
  ChevronDown,
  Video,
  VideoOff,
  Monitor,
  Menu,
} from 'lucide-react';

interface ChatMessage {
  author: string;
  text: string;
}

type PopoverType = 'mic' | 'speaker' | 'cam' | 'screen' | null;

const VOICE_CHANNELS = ['Gaming', 'Stream', 'Studio'] as const;

export default function App() {
  const [activeView, setActiveView] = useState<'text' | 'voice'>('voice');
  const [currentRoom, setCurrentRoom] = useState<string>('Gaming');
  const [connected, setConnected] = useState(false);
  const [remotePeers, setRemotePeers] = useState<string[]>([]);
  const lkRoomRef = useRef<Room | null>(null);
  const removePeerMedia = (id: string) => { document.querySelectorAll(`[data-lk][data-peer="${id}"]`).forEach((el) => { const m = el as HTMLMediaElement; try { m.pause?.(); m.srcObject = null; } catch {} el.remove(); }); };
const cleanupLiveKit = () => { document.querySelectorAll("[data-lk]").forEach((el) => { const m = el as HTMLMediaElement; try { m.pause?.(); m.srcObject = null; } catch {} el.remove(); }); lkRoomRef.current?.removeAllListeners(); lkRoomRef.current?.disconnect(); lkRoomRef.current = null; setRemotePeers([]); setSpeaking(false); };
  const joinLiveKit = async () => {
    try {
      cleanupLiveKit();
      const who = encodeURIComponent((username || 'Fried').trim());
      const res = await fetch('/api/token?username=' + who + '&room=' + encodeURIComponent(currentRoom));
      const data = await res.json();
      if (!data.token || !data.url) return;
      const room = new Room();
      lkRoomRef.current = room;
      const syncPeers = () => setRemotePeers(Array.from(room.remoteParticipants.values()).map((p) => p.identity));
      room.on(RoomEvent.ParticipantConnected, syncPeers).on(RoomEvent.ParticipantDisconnected, (p) => { removePeerMedia(p.identity); syncPeers(); })
        .on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
          if (track.kind === Track.Kind.Audio || track.kind === Track.Kind.Video) {
            const el = track.attach() as HTMLMediaElement; el.autoplay = true; el.setAttribute("playsinline", ""); el.setAttribute("data-lk", "1"); el.dataset.peer = participant.identity; document.body.appendChild(el); void el.play?.().catch(() => {});
            el.setAttribute('data-lk', participant.identity);
            document.body.appendChild(el);
          }
          syncPeers();
        })
        .on(RoomEvent.TrackUnsubscribed, (track, _pub, p) => { if (p?.identity) removePeerMedia(p.identity); track.detach().forEach((el) => { const m = el as HTMLMediaElement; try { m.pause?.(); } catch {} el.remove(); }); syncPeers(); })
        .on(RoomEvent.ActiveSpeakersChanged, (speakers) => { const me = (username || "Fried").trim(); const active = speakers.some((sp) => sp.identity === me || sp.isLocal); setSpeaking(active && !micMuted); });
      await room.connect(data.url, data.token); await room.localParticipant.setMicrophoneEnabled(true).catch(() => {});
      await room.localParticipant.setMicrophoneEnabled(!micMuted);
      syncPeers();
      setConnected(true);
    } catch (e) { console.error(e); }
  };
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [roomSeconds, setRoomSeconds] = useState(0);
  useEffect(() => {
    if (localStorage.getItem("gf_profile_reset_v2") !== "1") {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("gf_")) localStorage.removeItem(k);
      });
      localStorage.setItem("gf_profile_reset_v2", "1");
      cleanupLiveKit(); setConnected(false);
      setSpeaking(false);
      setUsername("");
    }
  }, []);
  const [focusMode, setFocusMode] = useState(() => localStorage.getItem("gf_focus") === "1");
  const [pinnedTile, setPinnedTile] = useState(false);
  const [streamMuted, setStreamMuted] = useState(false);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [estSessionMB, setEstSessionMB] = useState(0);
  const [micTestOn, setMicTestOn] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [openPopover, setOpenPopover] = useState<PopoverType>(null);

  const [username, setUsername] = useState<string>(
    () => localStorage.getItem('gf_username') || 'Fried'
  );
  const [avatar, setAvatar] = useState<string>(
    () => localStorage.getItem('gf_avatar') || ''
  );
  const [bitrate, setBitrate] = useState<string>(
    () => localStorage.getItem('gf_bitrate') || '8000000'
  );
  const [codec, setCodec] = useState<string>(
    () => localStorage.getItem('gf_codec') || 'vp9'
  );
  const [camRes, setCamRes] = useState<string>(
    () => localStorage.getItem('gf_cam_res') || '1080p60'
  );
  const [screenRes, setScreenRes] = useState<string>(
    () => localStorage.getItem('gf_screen_res') || '1080p60'
  );
  const [screenAudio, setScreenAudio] = useState<boolean>(
    () => localStorage.getItem('gf_screen_audio') !== '0'
  );

  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = useState<MediaDeviceInfo[]>([]);
  const [selectedMic, setSelectedMic] = useState<string>(
    () => localStorage.getItem('gf_mic_id') || ''
  );
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>(
    () => localStorage.getItem('gf_speaker_id') || ''
  );
  const [selectedCam, setSelectedCam] = useState<string>(
    () => localStorage.getItem('gf_cam_id') || ''
  );
  // Entrée audio dédiée à la caméra (ex. OBS / CABLE Output)
  const [selectedCamAudio, setSelectedCamAudio] = useState<string>(
    () => localStorage.getItem('gf_cam_audio_id') || ''
  );

  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { author: 'Système', text: 'Bienvenue dans Get Fried (version React).' },
  ]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camAudioStreamRef = useRef<MediaStream | null>(null);
  const micTestStreamRef = useRef<MediaStream | null>(null);
  const micTestAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('gf_username', username);
  }, [username]);

  useEffect(() => {
    localStorage.setItem('gf_avatar', avatar);
  }, [avatar]);

  useEffect(() => {
    localStorage.setItem('gf_bitrate', bitrate);
  }, [bitrate]);

  useEffect(() => {
    localStorage.setItem('gf_codec', codec);
  }, [codec]);

  useEffect(() => {
    localStorage.setItem('gf_cam_res', camRes);
  }, [camRes]);

  useEffect(() => {
    localStorage.setItem('gf_screen_res', screenRes);
  }, [screenRes]);

  useEffect(() => {
    localStorage.setItem('gf_screen_audio', screenAudio ? '1' : '0');
  }, [screenAudio]);

  useEffect(() => {
    localStorage.setItem('gf_mic_id', selectedMic);
  }, [selectedMic]);

  useEffect(() => {
    localStorage.setItem('gf_speaker_id', selectedSpeaker);
  }, [selectedSpeaker]);

  useEffect(() => {
    localStorage.setItem('gf_cam_id', selectedCam);
  }, [selectedCam]);

  useEffect(() => {
    localStorage.setItem('gf_cam_audio_id', selectedCamAudio);
  }, [selectedCamAudio]);

  useEffect(() => { localStorage.setItem("gf_focus", focusMode ? "1" : "0"); }, [focusMode]);
  useEffect(() => { if (!connected) { setRoomSeconds(0); setPingMs(null); return; } const id = window.setInterval(() => { setRoomSeconds((s) => s + 1); setEstSessionMB((mb) => Number((mb + ((camOn || screenOn) ? 0.35 : 0.04)).toFixed(2))); }, 1000); const pingId = window.setInterval(async () => { const t0 = performance.now(); try { await fetch("/health", { cache: "no-store" }); setPingMs(Math.round(performance.now() - t0)); } catch { setPingMs(null); } }, 5000); return () => { window.clearInterval(id); window.clearInterval(pingId); }; }, [connected, camOn, screenOn]);
  const formatTimer = (sec: number) => { const m = Math.floor(sec / 60); const s = sec % 60; return `${m}:${String(s).padStart(2, "0")}`; };
  // Démarrer / arrêter le vrai flux vidéo de la caméra
  useEffect(() => {
    let cancelled = false;

    const stopCam = () => {
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const startCam = async () => {
      stopCam();
      if (!connected || !camOn) return;

      const [res, fpsStr] = camRes.split('p');
      const height = Number(res) || 1080;
      const frameRate = Number(fpsStr) || 60;

      const videoConstraints: MediaTrackConstraints = {
        height: { ideal: height },
        frameRate: { ideal: frameRate },
        ...(selectedCam ? { deviceId: { exact: selectedCam } } : {}),
      };

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        camStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch {
        setCamOn(false);
      }
    };

    startCam();

    return () => {
      cancelled = true;
      stopCam();
    };
  }, [connected, camOn, selectedCam, camRes]);

  // Entrée audio dédiée à la caméra (désactivée automatiquement en partage d'écran)
  useEffect(() => {
    let cancelled = false;

    const stopCamAudio = () => {
      if (camAudioStreamRef.current) {
        camAudioStreamRef.current.getTracks().forEach((t) => t.stop());
        camAudioStreamRef.current = null;
      }
    };

    const startCamAudio = async () => {
      stopCamAudio();
      // Active uniquement si connecté, caméra allumée, partage d'écran ÉTEINT et périphérique choisi
      if (!connected || !camOn || screenOn || !selectedCamAudio) return;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: { exact: selectedCamAudio },
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        camAudioStreamRef.current = stream;
      } catch (err) {
        console.error('Erreur audio caméra (OBS) :', err);
      }
    };

    startCamAudio();

    return () => {
      cancelled = true;
      stopCamAudio();
    };
  }, [connected, camOn, screenOn, selectedCamAudio]);

  // Test micro (loopback) brut + vu-mètre en temps réel (ReaPlugs / Equalizer APO)
  useEffect(() => {
    let cancelled = false;

    const stopMicTest = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (micTestStreamRef.current) {
        micTestStreamRef.current.getTracks().forEach((t) => t.stop());
        micTestStreamRef.current = null;
      }
      if (micTestAudioRef.current) {
        micTestAudioRef.current.srcObject = null;
      }
      setMicLevel(0);
    };

    const startMicTest = async () => {
      stopMicTest();
      if (!micTestOn) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            ...(selectedMic ? { deviceId: { exact: selectedMic } } : {}),
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micTestStreamRef.current = stream;

        const ctx = new AudioContext() as AudioContext & {
          setSinkId?: (id: string) => Promise<void>;
        };
        if (selectedSpeaker && ctx.setSinkId) {
          try {
            await ctx.setSinkId(selectedSpeaker);
          } catch (sinkErr) {
            console.warn('setSinkId impossible :', sinkErr);
          }
        }
        await ctx.resume();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        source.connect(ctx.destination);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch (err) {
        console.error('Erreur test micro :', err);
        setMicTestOn(false);
      }
    };

    startMicTest();

    return () => {
      cancelled = true;
      stopMicTest();
    };
  }, [micTestOn, selectedMic, selectedSpeaker]);

  const refreshDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setMics(devices.filter((d) => d.kind === 'audioinput'));
      setSpeakers(devices.filter((d) => d.kind === 'audiooutput'));
      setCams(devices.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore permission errors before prompt
    }
  };

  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, []);

  const togglePopover = async (type: Exclude<PopoverType, null>) => {
    if (openPopover === type) {
      setOpenPopover(null);
      return;
    }
    if (type === 'cam' && (cams.every((d) => !d.label) || mics.every((d) => !d.label))) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch {
        // Permission refusée ou périphérique absent
      }
    }
    if ((type === 'mic' || type === 'speaker') && (mics.every((d) => !d.label) || speakers.every((d) => !d.label))) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch {
        // Permission refusée ou aucun micro
      }
    }
    await refreshDevices();
    setOpenPopover(type);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    setMessages((prev) => [...prev, { author: username || 'Fried', text: clean }]);
    setChatInput('');
  };

  const getChannelIcon = (name: string) => {
    if (name === 'Gaming') return <Gamepad2 size={15} />;
    if (name === 'Stream') return <Radio size={15} />;
    return <Headphones size={15} />;
  };

  const initials = (username || 'FR').trim().slice(0, 2).toUpperCase();

  return (
    <div className="app-shell" onClick={() => setOpenPopover(null)}>
      <audio ref={micTestAudioRef} autoPlay playsInline style={{ display: 'none' }} />
      {/* Barre des salons à gauche */}
      <aside className={`channels-bar ${sidebarOpen ? '' : 'closed'}`} onClick={(e) => e.stopPropagation()}>
        <div className="server-banner" style={{ padding: 0, overflow: 'hidden' }}>
          <img
            src="/logo2.jpeg"
            alt="Get Fried"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center',
              display: 'block',
            }}
          />
        {currentRoom === "Gaming" && remotePeers.filter((id) => id !== (username || "Fried")).map((id) => (<div key={id} className="gf-voice-member"><div className="gf-voice-avatar">{id.slice(0,2).toUpperCase()}</div><span>{id}</span></div>))}</div>

        <div className="channels-list">
          <div className="cat-header">
            <span className="cat-title">Texte</span>
          </div>
          <button
            type="button"
            className={`channel-item ${activeView === 'text' ? 'active' : ''}`}
            onClick={() => setActiveView('text')}
          >
            <Hash size={15} />
            <span>général</span>
          </button>

          <div className="cat-header" style={{ marginTop: 10 }}>
            <span className="cat-title">Salons vocaux</span>
          </div>
          {VOICE_CHANNELS.map((room) => (
            <div key={room}>
              <button type="button" className={`channel-item ${activeView === "voice" && currentRoom === room ? "active" : ""}`} onClick={() => { setCurrentRoom(room); setActiveView("voice"); }}>
                <span className="gf-channel-row"><span className="gf-channel-left">{getChannelIcon(room)}<span>{room}</span></span>{connected && currentRoom === room && <span className="gf-room-timer">{formatTimer(roomSeconds)}</span>}</span>
              </button>
              {connected && currentRoom === room && (<div className="gf-voice-member"><div className={`gf-voice-avatar ${speaking && !micMuted ? "speaking" : ""}`} style={avatar ? { backgroundImage: `url(${avatar})` } : undefined}>{!avatar && initials}</div><span>{username || "Fried"}</span></div>)}
            </div>
          ))}
        </div>

        {/* Panneau vocal actif */}
        {connected && (
          <div className="voice-panel">
            <div>
              <div className="voice-status-text">Voix connectée</div>
              <div className="voice-room-sub">{currentRoom}</div>
            </div>
            <button
              type="button"
              className="hangup-circle"
              title="Déconnecter"
              onClick={() => {
                sfx.leave();
                setConnected(false);
                setSpeaking(false);
                setCamOn(false);
                setScreenOn(false);
              }}
            >
              <PhoneOff size={16} />
            </button>
          </div>
        )}

        {/* Panneau utilisateur en bas à gauche */}
        <div className="user-panel">
          <div className="user-info">
            <div
              className={`user-avatar user-avatar-img ${
                connected && speaking && !micMuted ? 'speaking' : ''
              }`}
              style={avatar ? { backgroundImage: `url(${avatar})` } : undefined}
            >
              {!avatar && initials}
            </div>
            <div className="user-meta">
              <div className="user-name">{username || 'Fried'}</div>
              <div className="user-sub">{connected ? currentRoom : 'Hors ligne'}</div>
            </div>
          </div>

          <div className="user-btns">
            <div className="split-btn">
              <button
                type="button"
                className={`icon-btn ${micMuted ? 'muted' : ''}`}
                title="Micro"
                onClick={() => setMicMuted((m) => { const next = !m; if (next) sfx.mute(); else sfx.unmute(); return next; })}
              >
                {micMuted ? <MicOff size={15} /> : <Mic size={15} />}
              </button>
              <button
                type="button"
                className="arrow-btn"
                title="Choisir le micro"
                onClick={() => togglePopover('mic')}
              >
                <ChevronDown size={13} />
              </button>
            </div>

            <div className="split-btn">
              <button
                type="button"
                className={`icon-btn ${deafened ? 'muted' : ''}`}
                title="Sourdine"
                onClick={() => setDeafened((d) => { const next = !d; if (next) sfx.deafen(); else sfx.undeafen(); return next; })}
              >
                {deafened ? <HeadphoneOff size={15} /> : <Headphones size={15} />}
              </button>
              <button
                type="button"
                className="arrow-btn"
                title="Choisir la sortie audio"
                onClick={() => togglePopover('speaker')}
              >
                <ChevronDown size={13} />
              </button>
            </div>

            <button
              type="button"
              className="icon-btn"
              title="Paramètres"
              onClick={() => {
                refreshDevices();
                setSettingsOpen(true);
              }}
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Zone centrale */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn"
              title="Afficher/masquer les salons"
              onClick={() => setSidebarOpen((o) => !o)}
            >
              <Menu size={18} />
            </button>
            <div className="gf-topbar-cluster">
              <span className="gf-topbar-room">{activeView === "voice" ? currentRoom : "général"} · {connected ? 1 : 0}</span>
              <span className={`gf-topbar-pill ${camOn && !screenOn && selectedCamAudio ? "active" : ""}`}>{screenOn ? "ÉCRAN" : camOn ? (selectedCamAudio ? "OBS + CÂBLE" : "OBS CAM") : "AUDIO"}</span>
              <button type="button" className={`gf-topbar-pill ${streamMuted ? "warn" : ""}`} onClick={() => setStreamMuted((v) => !v)}>{streamMuted ? "Stream coupé" : "Son stream OK"}</button>
              <button type="button" className={`gf-topbar-pill ${focusMode ? "active" : ""}`} onClick={() => setFocusMode((v) => !v)}>Focus</button>
              <button type="button" className={`gf-topbar-pill ${pinnedTile ? "active" : ""}`} onClick={() => setPinnedTile((v) => !v)}>{pinnedTile ? "Désépingler" : "Épingler"}</button>
              <span className="gf-topbar-pill">{pingMs !== null ? `${pingMs} ms` : "Ping --"} · ~{estSessionMB.toFixed(1)} MB</span>
            </div>
          </div>

          <div className="topbar-right">
            <div className="bitrate-switch" title="Qualité vidéo max">
              <button
                type="button"
                className={`bitrate-opt ${bitrate === '6000000' ? 'active' : ''}`}
                onClick={() => setBitrate('6000000')}
              >
                6000
              </button>
              <button
                type="button"
                className={`bitrate-opt ${bitrate === '8000000' ? 'active' : ''}`}
                onClick={() => setBitrate('8000000')}
              >
                8000
              </button>
            </div>
            <div className="bw-pill">
              {connected
                ? `TX ${screenOn ? (Number(bitrate) / 1000000).toFixed(1) : camOn ? '2.5' : '0.1'} · RX 0.0 Mbps`
                : 'TX 0.0 · RX 0.0 Mbps'}
            </div>
            <div className={`status-pill ${connected ? 'connected' : ''}`}>
              {connected ? `Connecté : ${currentRoom}` : 'Hors ligne'}
            </div>
            <button
              type="button"
              className="icon-btn"
              title="Afficher/masquer le chat"
              onClick={() => setChatOpen((o) => !o)}
            >
              <MessageSquare size={16} />
            </button>
          </div>
        </header>

        <main className="stage">
          {activeView === 'text' ? (
            <div className="empty-state">
              <h2># général</h2>
              <p style={{ color: '#9ca3af', fontSize: '0.9rem' }}>
                Canal texte général du serveur.
              </p>
            </div>
          ) : !connected ? (
            <div className="empty-state">
              <h2>{currentRoom}</h2>
              <div className="stage-pills">
                <span className="stage-pill ok">LiveKit · Render</span>
                <span className="stage-pill">
                  {codec.toUpperCase()} · {Math.round(Number(bitrate) / 1000000)} Mbps
                </span>
                <span className="stage-pill">Prêt</span>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => { sfx.join(); void joinLiveKit(); }}
              >
                Rejoindre le salon
              </button>
            </div>
          ) : (
            <div className="voice-stage">
              <div
                className={`video-tile ${speaking && !micMuted ? 'speaking' : ''}`}
                onClick={() => setSpeaking((s) => !s)}
                title="Clique pour tester le contour vert"
              >
                {camOn ? (
                  <video
                    ref={videoRef}
                    className="tile-video"
                    autoPlay
                    playsInline
                    muted
                  />
                ) : (
                  <div
                    className="tile-avatar"
                    style={avatar ? { backgroundImage: `url(${avatar})` } : undefined}
                  >
                    {!avatar && initials}
                  </div>
                )}
                <div className="tile-nametag">
                  {username || 'Fried'}
                  {camOn ? ' · Cam' : ''}
                  {camOn && !screenOn && selectedCamAudio ? ' + Audio' : ''}
                  {screenOn ? ' · Écran' : ''}
                </div>
              </div>

              <div className="voice-dock" onClick={(e) => e.stopPropagation()}>
                <div className="dock-split">
                  <button
                    type="button"
                    className={`dock-btn ${micMuted ? 'muted' : ''}`}
                    title="Micro"
                    onClick={() => setMicMuted((m) => { const next = !m; if (next) sfx.mute(); else sfx.unmute(); return next; })}
                  >
                    {micMuted ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                  <button
                    type="button"
                    className="dock-arrow"
                    title="Options micro"
                    onClick={() => togglePopover('mic')}
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>

                <div className="dock-split">
                  <button
                    type="button"
                    className={`dock-btn ${deafened ? 'muted' : ''}`}
                    title="Sourdine"
                    onClick={() => setDeafened((d) => { const next = !d; if (next) sfx.deafen(); else sfx.undeafen(); return next; })}
                  >
                    {deafened ? <HeadphoneOff size={18} /> : <Headphones size={18} />}
                  </button>
                  <button
                    type="button"
                    className="dock-arrow"
                    title="Options sortie audio"
                    onClick={() => togglePopover('speaker')}
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>

                <div className="dock-split">
                  <button
                    type="button"
                    className={`dock-btn ${camOn ? 'active' : ''}`}
                    title="Caméra (OBS + audio dédié)"
                    onClick={() => setCamOn((c) => !c)}
                  >
                    {camOn ? <Video size={18} /> : <VideoOff size={18} />}
                  </button>
                  <button
                    type="button"
                    className="dock-arrow"
                    title="Choisir la caméra et son audio"
                    onClick={() => togglePopover('cam')}
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>

                <div className="dock-split">
                  <button
                    type="button"
                    className={`dock-btn ${screenOn ? 'active' : ''}`}
                    title="Partage d'écran"
                    onClick={() => setScreenOn((s) => !s)}
                  >
                    <Monitor size={18} />
                  </button>
                  <button
                    type="button"
                    className="dock-arrow"
                    title="Options partage d'écran"
                    onClick={() => togglePopover('screen')}
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  className="hangup-pill"
                  onClick={() => {
                    sfx.leave();
                    setConnected(false);
                    setSpeaking(false);
                    setCamOn(false);
                    setScreenOn(false);
                  }}
                >
                  <PhoneOff size={16} />
                  <span>Raccrocher</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Chat du salon à droite */}
      <aside className={`chat-bar ${chatOpen ? '' : 'closed'}`}>
        <div className="chat-header">
          <span>Chat du salon</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setChatOpen(false)}
            title="Fermer le chat"
          >
            <X size={16} />
          </button>
        </div>

        <div className="chat-messages">
          {messages.map((m, i) => (
            <div key={i} className="msg">
              <div className="msg-author">{m.author}</div>
              <div>{m.text}</div>
            </div>
          ))}
        </div>

        <form className="chat-form" onSubmit={handleSend}>
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Écrire un message..."
          />
          <button
            type="submit"
            className="btn-primary"
            style={{ padding: '8px 12px' }}
          >
            Envoyer
          </button>
        </form>
      </aside>

      {/* Menus déroulants rapides */}
      {openPopover === 'mic' && (
        <div
          className="popover-menu"
          style={{ left: 16 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popover-title">Entrée audio (Micro)</div>
          <div className="field">
            <select
              value={selectedMic}
              onChange={(e) => setSelectedMic(e.target.value)}
            >
              <option value="">Défaut système</option>
              {mics.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Micro ${i + 1}`}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setMicTestOn((v) => !v)}
            style={{
              padding: '7px 10px',
              fontSize: '0.8rem',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.14)',
              background: micTestOn ? '#dc2626' : '#2dd4bf',
              color: micTestOn ? '#fff' : '#0b1114',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {micTestOn ? 'Arrêter le test micro' : 'Tester mon micro'}
          </button>
          {micTestOn && (
            <div style={{ width: '100%', height: 8, background: '#0c0b12', borderRadius: 999, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ width: `${micLevel}%`, height: '100%', background: '#22c55e', transition: 'width 50ms linear' }} />
            </div>
          )}
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '7px 10px', fontSize: '0.8rem' }}
            onClick={() => setOpenPopover(null)}
          >
            Fermer
          </button>
        </div>
      )}

      {openPopover === 'speaker' && (
        <div
          className="popover-menu"
          style={{ left: 64 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popover-title">Sortie audio (Casque)</div>
          <div className="field">
            <select
              value={selectedSpeaker}
              onChange={(e) => setSelectedSpeaker(e.target.value)}
            >
              <option value="">Défaut système</option>
              {speakers.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Sortie ${i + 1}`}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '7px 10px', fontSize: '0.8rem' }}
            onClick={() => setOpenPopover(null)}
          >
            Fermer
          </button>
        </div>
      )}

      {openPopover === 'cam' && (
        <div
          className="popover-menu"
          style={{ left: '50%', transform: 'translateX(-50%)', bottom: 86 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popover-title">Caméra (OBS)</div>
          <div className="field">
            <label>Périphérique vidéo</label>
            <select
              value={selectedCam}
              onChange={(e) => setSelectedCam(e.target.value)}
            >
              <option value="">Défaut système</option>
              {cams.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Caméra ${i + 1}`}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Audio dédié de la caméra (Stream)</label>
            <select
              value={selectedCamAudio}
              disabled={screenOn}
              onChange={(e) => setSelectedCamAudio(e.target.value)}
            >
              <option value="">Aucun audio</option>
              {mics.map((d, i) => (
                <option key={d.deviceId || i} value={d.deviceId}>
                  {d.label || `Entrée audio ${i + 1}`}
                </option>
              ))}
            </select>
            {screenOn && (
              <span style={{ fontSize: '0.72rem', color: '#f59e0b' }}>
                Désactivé pendant le partage d'écran (audio du bureau utilisé).
              </span>
            )}
          </div>
          <div className="field">
            <label>Qualité</label>
            <select value={camRes} onChange={(e) => setCamRes(e.target.value)}>
              <option value="720p30">720p · 30 FPS</option>
              <option value="1080p30">1080p · 30 FPS</option>
              <option value="1080p60">1080p · 60 FPS</option>
            </select>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '7px 10px', fontSize: '0.8rem' }}
            onClick={() => {
              setCamOn(true);
              setOpenPopover(null);
            }}
          >
            Appliquer la caméra
          </button>
        </div>
      )}

      {openPopover === 'screen' && (
        <div
          className="popover-menu"
          style={{ left: '50%', transform: 'translateX(-50%)', bottom: 86 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popover-title">Options du partage d'écran</div>
          <div className="field">
            <label>Résolution / FPS</label>
            <select
              value={screenRes}
              onChange={(e) => setScreenRes(e.target.value)}
            >
              <option value="720p30">720p · 30 FPS</option>
              <option value="1080p30">1080p · 30 FPS</option>
              <option value="1080p60">1080p · 60 FPS</option>
            </select>
          </div>
          <div className="field">
            <label>Audio du partage</label>
            <select
              value={screenAudio ? '1' : '0'}
              onChange={(e) => setScreenAudio(e.target.value === '1')}
            >
              <option value="1">Inclure l'audio</option>
              <option value="0">Vidéo seulement</option>
            </select>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '7px 10px', fontSize: '0.8rem' }}
            onClick={() => {
              setScreenOn(true);
              setOpenPopover(null);
            }}
          >
            {screenOn ? 'Changer de partage' : 'Démarrer le partage'}
          </button>
        </div>
      )}

      {/* Modale Paramètres */}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Paramètres</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="field">
              <label htmlFor="username-input">Ton pseudo</label>
              <input
                id="username-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="avatar-input">Ta photo de profil</label>
              <input
                id="avatar-input"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
              />
            </div>

            <div className="field">
              <label htmlFor="bitrate-select">Qualité du partage d'écran</label>
              <select
                id="bitrate-select"
                value={bitrate}
                onChange={(e) => setBitrate(e.target.value)}
              >
                <option value="5000000">5 000 kbps (Équilibré)</option>
                <option value="6000000">6 000 kbps (1080p60)</option>
                <option value="8000000">8 000 kbps (Haute qualité)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="codec-select">Codec vidéo préféré</label>
              <select
                id="codec-select"
                value={codec}
                onChange={(e) => setCodec(e.target.value)}
              >
                <option value="vp9">VP9 (Recommandé)</option>
                <option value="h264">H.264 (Zéro latence)</option>
                <option value="av1">AV1 (Compression max)</option>
              </select>
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={() => setSettingsOpen(false)}
            >
              Enregistrer et fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
