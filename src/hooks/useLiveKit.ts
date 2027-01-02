import { useCallback, useEffect, useRef, useState } from 'react';
import {
Room,
RoomEvent,
Track,
createLocalAudioTrack,
type LocalAudioTrack,
type LocalTrackPublication,
type RemoteParticipant,
type RemoteTrackPublication,
} from 'livekit-client';
import type {
BitrateKbps,
ChatMessage,
MediaDeviceOption,
RoomParticipant,
UserProfile,
VideoPresetId,
VoiceChannelId,
} from '../types';
import { VIDEO_PRESETS, VOICE_CHANNELS } from '../types';

interface UseLiveKitOptions {
profile: UserProfile | null;
activeChannel: VoiceChannelId;
bitrateKbps: BitrateKbps;
videoPreset: VideoPresetId;
onSystemMessage: (text: string) => void;
onChatMessage: (msg: ChatMessage) => void;
}

type CueKind = 'join' | 'leave' | 'mute' | 'unmute';

function playDiscordCue(kind: CueKind) {
try {
const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
if (!AudioCtx) return;
const ctx = new AudioCtx();
const now = ctx.currentTime;
const notes =
  kind === 'join' ? [523.25, 659.25] :
  kind === 'leave' ? [659.25, 440] :
  kind === 'mute' ? [392, 293.66] :
  [329.63, 493.88];

notes.forEach((freq, i) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now + i * 0.08);
  gain.gain.setValueAtTime(0.001, now + i * 0.08);
  gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.08 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now + i * 0.08);
  osc.stop(now + i * 0.08 + 0.15);
});
window.setTimeout(() => void ctx.close().catch(() => {}), 500);
} catch {
// Ignore
}
}

function cleanupAudioElements(identity?: string) {
const selector = identity
? 'audio[data-lk-audio="1"][data-peer="' + identity + '"]'
: 'audio[data-lk-audio="1"]';
document.querySelectorAll<HTMLAudioElement>(selector).forEach((el) => {
try {
  el.pause();
  el.srcObject = null;
  el.remove();
} catch {
  // Ignore
}
});
}

function parseMetadata(raw?: string): { gamertag?: string; avatarDataUrl?: string } {
if (!raw) return {};
try {
return JSON.parse(raw) as { gamertag?: string; avatarDataUrl?: string };
} catch {
return {};
}
}

export function useLiveKit({
profile,
activeChannel,
bitrateKbps,
videoPreset,
onSystemMessage,
onChatMessage,
}: UseLiveKitOptions) {
const roomRef = useRef<Room | null>(null);
const screenVideoRef = useRef<HTMLVideoElement | null>(null);
const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
const streamAudioTrackRef = useRef<LocalAudioTrack | null>(null);

const [connectedChannel, setConnectedChannel] = useState<VoiceChannelId | null>(null);
const [connecting, setConnecting] = useState(false);
const [participants, setParticipants] = useState<RoomParticipant[]>([]);
const [micMuted, setMicMuted] = useState(false);
const [deafened, setDeafened] = useState(false);
const [sharingScreen, setSharingScreen] = useState(false);
const [cameraEnabled, setCameraEnabled] = useState(false);
const [streamAudioEnabled, setStreamAudioEnabled] = useState(false);
const [error, setError] = useState<string | null>(null);

const [audioInputs, setAudioInputs] = useState<MediaDeviceOption[]>([]);
const [audioOutputs, setAudioOutputs] = useState<MediaDeviceOption[]>([]);
const [videoInputs, setVideoInputs] = useState<MediaDeviceOption[]>([]);
const [selectedMicId, setSelectedMicId] = useState<string>('');
const [selectedSpeakerId, setSelectedSpeakerId] = useState<string>('');
const [selectedCameraId, setSelectedCameraId] = useState<string>('');
const [selectedStreamAudioId, setSelectedStreamAudioIdState] = useState<string>(() => { try { return localStorage.getItem('getfried_last_stream_audio_id') || ''; } catch { return ''; } });
  const setSelectedStreamAudioId = useCallback((id: string) => { setSelectedStreamAudioIdState(id); try { if (id) localStorage.setItem('getfried_last_stream_audio_id', id); } catch {} }, []);

const refreshDevices = useCallback(async () => {
try {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const mics = devices
    .filter((d) => d.kind === 'audioinput')
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || 'Micro ' + (i + 1) }));
  const speakers = devices
    .filter((d) => d.kind === 'audiooutput')
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || 'Sortie ' + (i + 1) }));
  const cams = devices
    .filter((d) => d.kind === 'videoinput')
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || 'Caméra ' + (i + 1) }));

  setAudioInputs(mics);
  setAudioOutputs(speakers);
  setVideoInputs(cams);
  if (!selectedMicId && mics[0]) setSelectedMicId(mics[0].deviceId);
  if (!selectedSpeakerId && speakers[0]) setSelectedSpeakerId(speakers[0].deviceId);
  if (!selectedCameraId && cams[0]) setSelectedCameraId(cams[0].deviceId);
  const savedAudio = (() => { try { return localStorage.getItem('getfried_last_stream_audio_id') || ''; } catch { return ''; } })();
      if (savedAudio && mics.some((m) => m.deviceId === savedAudio)) {
        if (selectedStreamAudioId !== savedAudio) setSelectedStreamAudioId(savedAudio);
      } else if (!selectedStreamAudioId && mics[0]) {
        setSelectedStreamAudioId(mics[0].deviceId);
      }
} catch {
  // Ignore
}
}, [selectedCameraId, selectedMicId, selectedSpeakerId, selectedStreamAudioId]);

useEffect(() => {
void refreshDevices();
}, [refreshDevices]);

const syncParticipants = useCallback((room: Room | null) => {
if (!room) {
  setParticipants([]);
  return;
}

const list: RoomParticipant[] = [];
const localMeta = parseMetadata(room.localParticipant.metadata);
const localPubs = Array.from(room.localParticipant.trackPublications.values());
const localHasScreen = localPubs.some((pub) => pub.source === Track.Source.ScreenShare && pub.track);
const localHasCam = localPubs.some((pub) => pub.source === Track.Source.Camera && pub.track);

list.push({
  identity: room.localParticipant.identity,
  gamertag: localMeta.gamertag || room.localParticipant.name || 'Moi',
  avatarDataUrl: localMeta.avatarDataUrl || '',
  isLocal: true,
  isSpeaking: room.localParticipant.isSpeaking,
  isMuted: !room.localParticipant.isMicrophoneEnabled,
  hasCamera: localHasCam,
  hasScreenShare: localHasScreen,
});

room.remoteParticipants.forEach((remote: RemoteParticipant) => {
  const meta = parseMetadata(remote.metadata);
  const pubs = Array.from(remote.trackPublications.values());
  const hasScreen = pubs.some((pub) => pub.source === Track.Source.ScreenShare && pub.track);
  const hasCam = pubs.some((pub) => pub.source === Track.Source.Camera && pub.track);
  list.push({
    identity: remote.identity,
    gamertag: meta.gamertag || remote.name || remote.identity,
    avatarDataUrl: meta.avatarDataUrl || '',
    isLocal: false,
    isSpeaking: remote.isSpeaking,
    isMuted: !remote.isMicrophoneEnabled,
    hasCamera: hasCam,
    hasScreenShare: hasScreen,
  });
});

setParticipants(list);
}, []);

const attachRemoteScreen = useCallback((room: Room) => {
const videoEl = screenVideoRef.current;
if (!videoEl) return;

for (const remote of room.remoteParticipants.values()) {
  for (const pub of remote.trackPublications.values()) {
    if (pub.source === Track.Source.ScreenShare && pub.track && pub.kind === Track.Kind.Video) {
      pub.track.attach(videoEl);
      return;
    }
  }
}
}, []);

const stopStreamAudioTrack = useCallback(async (room?: Room | null) => {
setStreamAudioEnabled(false);
const track = streamAudioTrackRef.current;
streamAudioTrackRef.current = null;
if (track) {
  try {
    await room?.localParticipant.unpublishTrack(track, true);
  } catch {
    // Ignore
  }
  track.stop();
}
}, []);

const disconnectRoom = useCallback(async () => {
const room = roomRef.current;
roomRef.current = null;
setConnectedChannel(null);
setSharingScreen(false);
setCameraEnabled(false);
setParticipants([]);
await stopStreamAudioTrack(room);

if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;

if (room) {
  try {
    await room.disconnect(true);
  } catch {
    // Ignore
  }
}
cleanupAudioElements();
playDiscordCue('leave');
}, [stopStreamAudioTrack]);

const joinChannel = useCallback(
async (channelId: VoiceChannelId) => {
  if (!profile) {
    setError('Crée ton profil avant de rejoindre un salon.');
    return;
  }

  const tokenEndpoint =
    (import.meta.env.VITE_LIVEKIT_TOKEN_URL as string | undefined) || '/api/token';
  const livekitUrl =
    (import.meta.env.VITE_LIVEKIT_URL as string | undefined) ||
    'wss://discord-perso-ccgna1k0.livekit.cloud';

  const channel = VOICE_CHANNELS.find((c) => c.id === channelId);
  if (!channel) return;

  await disconnectRoom();
  setConnecting(true);
  setError(null);

  try {
    const identity =
      (profile.gamertag.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'user') +
      '-' +
      Math.random().toString(36).slice(2, 6);

    const url = new URL(tokenEndpoint, window.location.origin);
    url.searchParams.set('room', channel.roomName);
    url.searchParams.set('identity', identity);
    url.searchParams.set('name', profile.gamertag);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Erreur jeton LiveKit (' + res.status + ')');
    const data = (await res.json()) as { token?: string };
    if (!data.token) throw new Error('Jeton LiveKit manquant');

    const room = new Room({ adaptiveStream: true, dynacast: true });

    room.on(RoomEvent.ParticipantConnected, (p: RemoteParticipant) => {
      syncParticipants(room);
      playDiscordCue('join');
      onSystemMessage((p.name || p.identity) + ' a rejoint ' + channel.name + '.');
    });

    room.on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
      cleanupAudioElements(p.identity);
      syncParticipants(room);
      playDiscordCue('leave');
      onSystemMessage((p.name || p.identity) + ' a quitté ' + channel.name + '.');
    });

    room.on(RoomEvent.ActiveSpeakersChanged, () => syncParticipants(room));
    room.on(RoomEvent.TrackMuted, () => syncParticipants(room));
    room.on(RoomEvent.TrackUnmuted, () => syncParticipants(room));

    room.on(RoomEvent.TrackSubscribed, (track, pub: RemoteTrackPublication, p: RemoteParticipant) => {
      if (track.kind === Track.Kind.Audio) {
        cleanupAudioElements(p.identity);
        const el = track.attach() as HTMLAudioElement;
        el.setAttribute('data-lk-audio', '1');
        el.dataset.peer = p.identity;
        el.muted = deafened;
        if (selectedSpeakerId && 'setSinkId' in el) {
          void (el as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
            .setSinkId(selectedSpeakerId)
            .catch(() => {});
        }
        document.body.appendChild(el);
        void el.play().catch(() => {});
      } else if (track.kind === Track.Kind.Video && pub.source === Track.Source.ScreenShare) {
        attachRemoteScreen(room);
      }
      syncParticipants(room);
    });

    room.on(RoomEvent.TrackUnsubscribed, (track, _pub, p: RemoteParticipant) => {
      track.detach().forEach((el) => el.remove());
      if (track.kind === Track.Kind.Audio) cleanupAudioElements(p.identity);
      syncParticipants(room);
    });

    room.on(RoomEvent.DataReceived, (payload) => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload)) as ChatMessage;
        if (msg && msg.text) onChatMessage(msg);
      } catch {
        // Ignore
      }
    });

    await room.connect(livekitUrl, data.token);
    try {
      await room.localParticipant.setMetadata(
        JSON.stringify({ gamertag: profile.gamertag, avatarDataUrl: profile.avatarDataUrl })
      );
    } catch {
      // Ignore
    }

    if (selectedMicId) {
      await room.switchActiveDevice('audioinput', selectedMicId).catch(() => {});
    }
    await room.localParticipant.setMicrophoneEnabled(!micMuted);
    await refreshDevices();

    roomRef.current = room;
    setConnectedChannel(channelId);
    syncParticipants(room);
    playDiscordCue('join');
    onSystemMessage('Connecté à ' + channel.name + '.');
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Connexion LiveKit impossible');
    await disconnectRoom();
  } finally {
    setConnecting(false);
  }
},
[
  attachRemoteScreen,
  deafened,
  disconnectRoom,
  micMuted,
  onChatMessage,
  onSystemMessage,
  profile,
  refreshDevices,
  selectedMicId,
  selectedSpeakerId,
  syncParticipants,
]
);

const selectAudioInput = useCallback(async (deviceId: string) => {
setSelectedMicId(deviceId);
const room = roomRef.current;
if (room && deviceId) {
  await room.switchActiveDevice('audioinput', deviceId).catch(() => {});
}
}, []);

const selectAudioOutput = useCallback(async (deviceId: string) => {
setSelectedSpeakerId(deviceId);
const room = roomRef.current;
if (room && deviceId) {
  await room.switchActiveDevice('audiooutput', deviceId).catch(() => {});
}
document.querySelectorAll<HTMLAudioElement>('audio[data-lk-audio="1"]').forEach((el) => {
  if ('setSinkId' in el) {
    void (el as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
      .setSinkId(deviceId)
      .catch(() => {});
  }
});
}, []);

const toggleMic = useCallback(async () => {
const nextMuted = !micMuted;
setMicMuted(nextMuted);
playDiscordCue(nextMuted ? 'mute' : 'unmute');
const room = roomRef.current;
if (room) {
  try {
    await room.localParticipant.setMicrophoneEnabled(!nextMuted);
    syncParticipants(room);
  } catch {
    // Ignore
  }
}
}, [micMuted, syncParticipants]);

const toggleDeafen = useCallback(() => {
const nextDeaf = !deafened;
setDeafened(nextDeaf);
playDiscordCue(nextDeaf ? 'mute' : 'unmute');
document.querySelectorAll<HTMLAudioElement>('audio[data-lk-audio="1"]').forEach((el) => {
  el.muted = nextDeaf;
});
}, [deafened]);

  const toggleCamera = useCallback(
  async (deviceId?: string) => {
    const room = roomRef.current;
    if (!room) return;
    const storageKey = 'getfried_last_camera_id';
    if (cameraEnabled && !deviceId) {
      await room.localParticipant.setCameraEnabled(false).catch(() => {});
      setCameraEnabled(false);
      if (cameraVideoRef.current) {
        cameraVideoRef.current.pause();
        cameraVideoRef.current.srcObject = null;
      }
      await stopStreamAudioTrack(room);
      syncParticipants(room);
      return;
    }
    const devs = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const cams = devs.filter((d) => d.kind === 'videoinput');
    const savedId = (() => { try { return localStorage.getItem(storageKey) || ''; } catch { return ''; } })();
    const savedCam = cams.find((d) => d.deviceId === savedId);
    const physical = cams.find((d) => !/obs|virtual/i.test(d.label));
    const target =
      deviceId ||
      savedCam?.deviceId ||
      physical?.deviceId ||
      selectedCameraId ||
      cams[0]?.deviceId;
    if (target) {
      setSelectedCameraId(target);
      try { localStorage.setItem(storageKey, target); } catch {}
    }
    try {
      const prevPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      if (prevPub?.videoTrack && cameraVideoRef.current) {
        prevPub.videoTrack.detach(cameraVideoRef.current);
      }
      if (prevPub) {
        await room.localParticipant.setCameraEnabled(false).catch(() => {});
      }
      await room.localParticipant.setCameraEnabled(
        true,
        target ? { deviceId: { exact: target } } : undefined
      );
      if (target && typeof room.switchActiveDevice === 'function') {
        await room.switchActiveDevice('videoinput', target).catch(() => {});
      }
      const attachNow = async () => {
        const nextPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
        const videoEl = cameraVideoRef.current;
        if (nextPub?.videoTrack && videoEl) {
          videoEl.srcObject = null;
          nextPub.videoTrack.attach(videoEl);
          await videoEl.play().catch(() => {});
        }
      };
      await attachNow();
      setTimeout(() => { void attachNow(); }, 180);
      setCameraEnabled(true);
      await refreshDevices();
      syncParticipants(room);
    } catch (err) {
      console.error('toggleCamera failed:', err);
    }
  },
  [cameraEnabled, selectedCameraId, refreshDevices, syncParticipants]
);

const toggleStreamAudio = useCallback(
async (deviceId?: string) => {
  const room = roomRef.current;
  if (!room || !cameraEnabled) {
    await stopStreamAudioTrack(room);
    return;
  }
  const nextDevice = deviceId || selectedStreamAudioId;
  if (deviceId) setSelectedStreamAudioId(deviceId);

  if (streamAudioEnabled && !deviceId) {
    await stopStreamAudioTrack(room);
    return;
  }

  try {
    await stopStreamAudioTrack(room);
    const track = await createLocalAudioTrack({
      deviceId: nextDevice ? { exact: nextDevice } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    });
    await room.localParticipant.publishTrack(track, { name: 'stream-audio' });
    streamAudioTrackRef.current = track;
    setStreamAudioEnabled(true);
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Entrée audio stream impossible');
  }
},
[cameraEnabled, selectedStreamAudioId, stopStreamAudioTrack, streamAudioEnabled]
);

const toggleScreenShare = useCallback(async () => {
const room = roomRef.current;
if (!room) return;

if (sharingScreen) {
  await room.localParticipant.setScreenShareEnabled(false).catch(() => {});
  setSharingScreen(false);
  if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
  syncParticipants(room);
  return;
}

const preset = VIDEO_PRESETS[videoPreset];
try {
  const pub: LocalTrackPublication | undefined =
    await room.localParticipant.setScreenShareEnabled(true, {
      audio: true,
      resolution: { width: preset.width, height: preset.height, frameRate: preset.frameRate },
    });
  const videoTrack = pub?.videoTrack;
  if (videoTrack && screenVideoRef.current) videoTrack.attach(screenVideoRef.current);
  void bitrateKbps;
  setSharingScreen(true);
  syncParticipants(room);
} catch (err) {
  setError(err instanceof Error ? err.message : 'Partage d’écran annulé');
}
}, [bitrateKbps, sharingScreen, syncParticipants, videoPreset]);

const sendChatMessage = useCallback(
async (text: string) => {
  const trimmed = text.trim();
  if (!trimmed || !profile) return;

  const msg: ChatMessage = {
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    author: profile.gamertag,
    avatarDataUrl: profile.avatarDataUrl,
    text: trimmed,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  onChatMessage(msg);
  const room = roomRef.current;
  if (room) {
    const encoded = new TextEncoder().encode(JSON.stringify(msg));
    await room.localParticipant.publishData(encoded, { reliable: true }).catch(() => {});
  }
},
[onChatMessage, profile]
);

useEffect(() => {
return () => {
  void disconnectRoom();
};
}, [disconnectRoom]);

useEffect(() => {
if (!connectedChannel) return;
syncParticipants(roomRef.current);
}, [activeChannel, connectedChannel, syncParticipants]);

return {
connectedChannel,
connecting,
participants,
micMuted,
deafened,
sharingScreen,
cameraEnabled,
streamAudioEnabled,
error,
screenVideoRef,
cameraVideoRef,
audioInputs,
audioOutputs,
videoInputs,
selectedMicId,
selectedSpeakerId,
selectedCameraId,
selectedStreamAudioId,
joinChannel,
disconnectRoom,
toggleMic,
toggleDeafen,
toggleCamera,
toggleStreamAudio,
toggleScreenShare,
selectAudioInput,
selectAudioOutput,
sendChatMessage,
};
}
