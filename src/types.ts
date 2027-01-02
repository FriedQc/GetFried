export type BitrateKbps = 6000 | 8000;
export type VideoPresetId = '720p' | '1080p30' | '1080p60';
export type VoiceChannelId = 'gaming' | 'stream' | 'studio';

export interface VideoPreset {
  id: VideoPresetId;
  label: string;
  width: number;
  height: number;
  frameRate: number;
}

export const VIDEO_PRESETS: Record<VideoPresetId, VideoPreset> = {
  '720p': { id: '720p', label: '720p', width: 1280, height: 720, frameRate: 30 },
  '1080p30': { id: '1080p30', label: '1080p 30 fps', width: 1920, height: 1080, frameRate: 30 },
  '1080p60': { id: '1080p60', label: '1080p 60 fps', width: 1920, height: 1080, frameRate: 60 },
};

export interface VoiceChannel {
  id: VoiceChannelId;
  name: string;
  roomName: string;
}

export const VOICE_CHANNELS: VoiceChannel[] = [
  { id: 'gaming', name: 'Gaming', roomName: 'getfried-gaming' },
  { id: 'stream', name: 'Stream', roomName: 'getfried-stream' },
  { id: 'studio', name: 'Studio', roomName: 'getfried-studio' },
];

export interface UserProfile {
  gamertag: string;
  avatarDataUrl: string;
}

export interface RoomParticipant {
  identity: string;
  gamertag: string;
  avatarDataUrl: string;
  isLocal: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  hasScreenShare: boolean;
}

export interface ChatMessage {
  id: string;
  author: string;
  avatarDataUrl: string;
  text: string;
  timestamp: string;
  system?: boolean;
}
