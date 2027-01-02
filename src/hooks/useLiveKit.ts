import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrackPublication,
  type LocalTrackPublication,
} from 'livekit-client';
import type {
  BitrateKbps,
  ChatMessage,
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

function cleanupAudioElements(identity?: string) {
  const selector = identity
    ? `audio[data-lk-audio="1"][data-peer="${identity}"]`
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

  const [connectedChannel, setConnectedChannel] = useState<VoiceChannelId | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncParticipants = useCallback((room: Room | null) => {
    if (!room) {
      setParticipants([]);
      return;
    }

    const list: RoomParticipant[] = [];
    const localMeta = parseMetadata(room.localParticipant.metadata);
    const localHasScreen = Array.from(room.localParticipant.trackPublications.values()).some(
      (pub) => pub.source === Track.Source.ScreenShare && pub.track
    );

    list.push({
      identity: room.localParticipant.identity,
      gamertag: localMeta.gamertag || room.localParticipant.name || 'Moi',
      avatarDataUrl: localMeta.avatarDataUrl || '',
      isLocal: true,
      isSpeaking: room.localParticipant.isSpeaking,
      isMuted: !room.localParticipant.isMicrophoneEnabled,
      hasScreenShare: localHasScreen,
    });

    room.remoteParticipants.forEach((remote: RemoteParticipant) => {
      const meta = parseMetadata(remote.metadata);
      const hasScreen = Array.from(remote.trackPublications.values()).some(
        (pub) => pub.source === Track.Source.ScreenShare && pub.track
      );
      list.push({
        identity: remote.identity,
        gamertag: meta.gamertag || remote.name || remote.identity,
        avatarDataUrl: meta.avatarDataUrl || '',
        isLocal: false,
        isSpeaking: remote.isSpeaking,
        isMuted: !remote.isMicrophoneEnabled,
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

  const disconnectRoom = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    setConnectedChannel(null);
    setSharingScreen(false);
    setParticipants([]);

    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }

    if (room) {
      try {
        await room.disconnect(true);
      } catch {
        // Ignore
      }
    }
    cleanupAudioElements();
  }, []);

  const joinChannel = useCallback(
    async (channelId: VoiceChannelId) => {
      if (!profile) {
        setError('Crée ton profil avant de rejoindre un salon.');
        return;
      }

      const tokenEndpoint = (import.meta.env.VITE_LIVEKIT_TOKEN_URL as string | undefined) || '/api/token';
      const livekitUrl = (import.meta.env.VITE_LIVEKIT_URL as string | undefined) || 'wss://discord-perso-ccgna1k0.livekit.cloud';

      if (!tokenEndpoint || !livekitUrl) {
        setError('Configure VITE_LIVEKIT_URL et VITE_LIVEKIT_TOKEN_URL dans .env');
        return;
      }

      const channel = VOICE_CHANNELS.find((c) => c.id === channelId);
      if (!channel) return;

      await disconnectRoom();
      setConnecting(true);
      setError(null);

      try {
        const identity = `${profile.gamertag.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'user'}-${Math.random()
          .toString(36)
          .slice(2, 6)}`;

        const url = new URL(tokenEndpoint, window.location.origin);
        url.searchParams.set('room', channel.roomName);
        url.searchParams.set('identity', identity);
        url.searchParams.set('name', profile.gamertag);

        const res = await fetch(url.toString());
        if (!res.ok) {
          throw new Error(`Erreur jeton LiveKit (${res.status})`);
        }
        const data = (await res.json()) as { token?: string };
        if (!data.token) {
          throw new Error('Jeton LiveKit manquant');
        }

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
        });

        room.on(RoomEvent.ParticipantConnected, (p: RemoteParticipant) => {
          syncParticipants(room);
          onSystemMessage(`${p.name || p.identity} a rejoint ${channel.name}.`);
        });

        room.on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
          cleanupAudioElements(p.identity);
          syncParticipants(room);
          onSystemMessage(`${p.name || p.identity} a quitté ${channel.name}.`);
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
            document.body.appendChild(el);
            void el.play().catch(() => {});
          } else if (track.kind === Track.Kind.Video && pub.source === Track.Source.ScreenShare) {
            attachRemoteScreen(room);
          }
          syncParticipants(room);
        });

        room.on(RoomEvent.TrackUnsubscribed, (track, _pub, p: RemoteParticipant) => {
          track.detach().forEach((el) => el.remove());
          if (track.kind === Track.Kind.Audio) {
            cleanupAudioElements(p.identity);
          }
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
        await room.localParticipant.setMetadata(
          JSON.stringify({
            gamertag: profile.gamertag,
            avatarDataUrl: profile.avatarDataUrl,
          })
        );

        await room.localParticipant.setMicrophoneEnabled(!micMuted);

        roomRef.current = room;
        setConnectedChannel(channelId);
        syncParticipants(room);
        onSystemMessage(`Connecté à ${channel.name}.`);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Connexion LiveKit impossible';
        setError(message);
        await disconnectRoom();
      } finally {
        setConnecting(false);
      }
    },
    [attachRemoteScreen, deafened, disconnectRoom, micMuted, onChatMessage, onSystemMessage, profile, syncParticipants]
  );

  const toggleMic = useCallback(async () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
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
    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-audio="1"]').forEach((el) => {
      el.muted = nextDeaf;
    });
  }, [deafened]);

  const toggleScreenShare = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;

    if (sharingScreen) {
      try {
        await room.localParticipant.setScreenShareEnabled(false);
      } catch {
        // Ignore
      }
      setSharingScreen(false);
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = null;
      }
      syncParticipants(room);
      return;
    }

    const preset = VIDEO_PRESETS[videoPreset];

    try {
      const pub: LocalTrackPublication | undefined =
        await room.localParticipant.setScreenShareEnabled(true, {
          audio: true,
          resolution: {
            width: preset.width,
            height: preset.height,
            frameRate: preset.frameRate,
          },
        });

      const videoTrack = pub?.videoTrack;
      if (videoTrack && screenVideoRef.current) {
        videoTrack.attach(screenVideoRef.current);
      }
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
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        author: profile.gamertag,
        avatarDataUrl: profile.avatarDataUrl,
        text: trimmed,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      onChatMessage(msg);

      const room = roomRef.current;
      if (room) {
        const encoded = new TextEncoder().encode(JSON.stringify(msg));
        try {
          await room.localParticipant.publishData(encoded, { reliable: true });
        } catch {
          // Ignore
        }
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
    error,
    screenVideoRef,
    joinChannel,
    disconnectRoom,
    toggleMic,
    toggleDeafen,
    toggleScreenShare,
    sendChatMessage,
  };
}


