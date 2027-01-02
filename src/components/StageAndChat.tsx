import { CameraPickerBar } from './CameraPickerBar';
import { useState, type FormEvent, type RefObject } from 'react';
import type {
BitrateKbps,
ChatMessage,
MediaDeviceOption,
RoomParticipant,
VideoPresetId,
VoiceChannelId,
} from '../types';
import { VIDEO_PRESETS, VOICE_CHANNELS } from '../types';

type StageLayoutMode = 'auto' | 'split' | 'focus';

interface StageAndChatProps {
activeChannel: VoiceChannelId;
connectedChannel: VoiceChannelId | null;
connecting: boolean;
participants: RoomParticipant[];
bitrateKbps: BitrateKbps;
videoPreset: VideoPresetId;
sharingScreen: boolean;
cameraEnabled: boolean;
streamAudioEnabled: boolean;
audioInputs: MediaDeviceOption[];
videoInputs: MediaDeviceOption[];
selectedCameraId: string;
selectedStreamAudioId: string;
error: string | null;
screenVideoRef: RefObject<HTMLVideoElement | null>;
cameraVideoRef: RefObject<HTMLVideoElement | null>;
messages: ChatMessage[];
onChangeBitrate: (kbps: BitrateKbps) => void;
onChangeVideoPreset: (preset: VideoPresetId) => void;
onJoinChannel: (channelId: VoiceChannelId) => void;
onDisconnect?: () => void;
onToggleScreenShare: () => void;
onToggleCamera: (deviceId?: string) => void;
onToggleStreamAudio: (deviceId?: string) => void;
onSendMessage: (text: string) => void;
}

export function StageAndChat({
activeChannel,
connectedChannel,
connecting,
participants,
bitrateKbps,
videoPreset,
sharingScreen,
cameraEnabled,
streamAudioEnabled,
audioInputs,
videoInputs,
selectedCameraId,
selectedStreamAudioId,
error,
screenVideoRef,
cameraVideoRef,
messages,
onChangeBitrate,
onChangeVideoPreset,
onJoinChannel,
onDisconnect = () => {},
onToggleScreenShare,
onToggleCamera,
onToggleStreamAudio,
onSendMessage,
}: StageAndChatProps) {
const [draft, setDraft] = useState('');
const [chatOpen, setChatOpen] = useState(true);
const [layoutMode, setLayoutMode] = useState<StageLayoutMode>('auto');
const [focusedId, setFocusedId] = useState<string | null>(null);
const [copiedInvite, setCopiedInvite] = useState(false);

const activeChannelObj = VOICE_CHANNELS.find((c) => c.id === activeChannel);
const isConnectedActive = connectedChannel === activeChannel;
const activeMediaParticipants = participants.filter((p) => p.hasScreenShare || p.hasCamera);
const someoneSharing = sharingScreen || participants.some((p) => p.hasScreenShare);
const soloLocalMedia =
isConnectedActive &&
participants.length === 1 &&
participants[0]?.isLocal &&
(cameraEnabled || sharingScreen);

const resolvedLayout: StageLayoutMode =
layoutMode === 'auto'
  ? activeMediaParticipants.length >= 2
    ? 'split'
    : participants.length === 1
      ? 'focus'
      : 'split'
  : layoutMode;

const handleSubmit = (e: FormEvent) => {
e.preventDefault();
const trimmed = draft.trim();
if (!trimmed) return;
onSendMessage(trimmed);
setDraft('');
};

const handleCopyInvite = async () => {
try {
  const url = window.location.origin + window.location.pathname + '?room=' + encodeURIComponent(activeChannel);
  await navigator.clipboard.writeText(url);
  setCopiedInvite(true);
  window.setTimeout(() => setCopiedInvite(false), 1800);
} catch {
  setCopiedInvite(false);
}
};

return (
<div className="workspace">
  <main className="stage-area">
    <header className="stage-topbar">
      <div className="stage-title">
      <CameraPickerBar />
        <span># {activeChannelObj?.name || 'Gaming'}</span>
        <span className="stage-badge">
          {isConnectedActive ? participants.length + ' en vocal' : 'Aperçu du salon'}
        </span>
      </div>

      <div className="stage-controls">
        <div className="segmented" role="group" aria-label="Bitrate">
          <button type="button" className={bitrateKbps === 6000 ? 'active' : ''} onClick={() => onChangeBitrate(6000)}>
            6000
          </button>
          <button type="button" className={bitrateKbps === 8000 ? 'active' : ''} onClick={() => onChangeBitrate(8000)}>
            8000
          </button>
        </div>

        <select
          className="preset-select"
          value={videoPreset}
          onChange={(e) => onChangeVideoPreset(e.target.value as VideoPresetId)}
          aria-label="Qualité vidéo"
        >
          {Object.values(VIDEO_PRESETS).map((preset) => (
            <option key={preset.id} value={preset.id}>{preset.label}</option>
          ))}
        </select>

        <button
          type="button"
          className={'chat-toggle-btn ' + (chatOpen ? 'active' : '')}
          onClick={() => setChatOpen((prev) => !prev)}
          aria-expanded={chatOpen}
          title={chatOpen ? 'Fermer le chat du salon' : 'Ouvrir le chat du salon'}
        >
          {chatOpen ? 'Masquer chat' : 'Chat'}
        </button>

        {isConnectedActive && activeMediaParticipants.length > 0 && (
          <div className="layout-switcher" role="group" aria-label="Disposition">
            <button type="button" className={layoutMode === 'auto' ? 'active' : ''} onClick={() => setLayoutMode('auto')}>
              Auto
            </button>
            <button type="button" className={layoutMode === 'split' ? 'active' : ''} onClick={() => setLayoutMode('split')}>
              Côte à côte
            </button>
            <button type="button" className={layoutMode === 'focus' ? 'active' : ''} onClick={() => setLayoutMode('focus')}>
              Focus
            </button>
          </div>
        )}
      </div>
    </header>

    {error && <div className="stage-error">{error}</div>}

    <div className="stage-body">
      {!isConnectedActive ? (
        <div className="join-card">
          <h2>{activeChannelObj?.name || 'Gaming'}</h2>
          <p>
            {participants.length > 0
              ? participants.map((p) => p.gamertag).join(', ') + ' dans le salon'
              : bitrateKbps + ' kbps • ' + VIDEO_PRESETS[videoPreset].label}
          </p>
          <button type="button" className="btn-primary" disabled={connecting} onClick={() => onJoinChannel(activeChannel)}>
            {connecting ? 'Connexion...' : 'Rejoindre le salon'}
          </button>
        </div>
      ) : (
        <div className="gf-stage-wrap">
          <div
            className={
              'gf-stage ' +
              (soloLocalMedia ? 'is-solo-media ' : '') +
              'count-' +
              Math.min(participants.length, 4) +
              ' mode-' +
              resolvedLayout
            }
          >
            {participants.map((p) => {
              const isFocused = focusedId === p.identity;
              const showScreen = p.isLocal && sharingScreen;
              const showCam = p.isLocal && cameraEnabled && !sharingScreen;
              const hasLiveMedia = showScreen || showCam || p.hasScreenShare || p.hasCamera;

              return (
                <div
                  key={p.identity}
                  className={
                    'gf-tile ' +
                    (p.isSpeaking ? 'is-speaking ' : '') +
                    (hasLiveMedia ? 'has-media ' : '') +
                    (isFocused ? 'is-focused' : '')
                  }
                  onClick={() => setFocusedId(isFocused ? null : p.identity)}
                >
                  {showScreen && (
                    <video ref={screenVideoRef} autoPlay playsInline muted className="gf-tile-video" />
                  )}
                  {showCam && (
                    <video ref={cameraVideoRef} autoPlay playsInline muted className="gf-tile-video" />
                  )}
                  {!showScreen && !showCam && (
                    <div className="gf-tile-center">
                      <div className={'gf-tile-avatar ' + (p.isSpeaking ? 'is-speaking' : '')}>
                        {p.avatarDataUrl ? (
                          <img src={p.avatarDataUrl} alt={p.gamertag} />
                        ) : (
                          <span>{p.gamertag.slice(0, 1).toUpperCase()}</span>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="gf-tile-footer">
                    <span className="gf-tile-name">{p.gamertag}</span>
                    {p.isMuted && <span className="gf-tile-tag mute">Mute</span>}
                    {!p.isMuted && p.hasScreenShare && <span className="gf-tile-tag live">Live</span>}
                    {!p.isMuted && !p.hasScreenShare && p.hasCamera && <span className="gf-tile-tag cam">Cam</span>}
                  </div>
                </div>
              );
            })}

            {!someoneSharing && (
              <video ref={screenVideoRef} autoPlay playsInline muted className="hidden-media-sink" />
            )}
            {!cameraEnabled && (
              <video ref={cameraVideoRef} autoPlay playsInline muted className="hidden-media-sink" />
            )}
          </div>

          {participants.length === 1 && !soloLocalMedia && (
            <div className="gf-solo-bar">
              <button type="button" className="gf-invite-btn" onClick={() => { void handleCopyInvite(); }}>
                {copiedInvite ? 'Lien copié' : 'Inviter dans le salon vocal'}
              </button>
            </div>
          )}
        </div>
      )}

      {isConnectedActive && (
        <div className="stage-dock">
          <select
            className="preset-select"
            value={selectedCameraId}
            onChange={(e) => onToggleCamera(e.target.value)}
            aria-label="Caméra ou OBS Virtual Camera"
          >
            {videoInputs.map((cam) => (
              <option key={cam.deviceId} value={cam.deviceId}>{cam.label}</option>
            ))}
          </select>

          <button
            type="button"
            className={'dock-btn ' + (cameraEnabled ? 'active' : '')}
            onClick={() => onToggleCamera()}
          >
            {cameraEnabled ? 'Cam ON' : 'Caméra'}
          </button>

          <button
            type="button"
            disabled={!cameraEnabled}
            className={'dock-btn ' + (cameraEnabled && streamAudioEnabled ? 'active' : '')}
            onClick={() => onToggleStreamAudio()}
            title={cameraEnabled ? 'Entrée audio du stream' : 'Active la caméra pour activer Audio Stream'}
          >
            {cameraEnabled ? (streamAudioEnabled ? 'Audio Stream ON' : 'Audio Stream') : 'Audio Stream (Cam)'}
          </button>

          {cameraEnabled && (
            <select
              className="preset-select"
              value={selectedStreamAudioId}
              onChange={(e) => onToggleStreamAudio(e.target.value)}
              aria-label="Entrée audio stream"
            >
              {audioInputs.map((m) => (
                <option key={m.deviceId} value={m.deviceId}>{m.label}</option>
              ))}
            </select>
          )}

          <button
            type="button"
            className={'dock-btn ' + (sharingScreen ? 'active' : '')}
            onClick={onToggleScreenShare}
          >
            {sharingScreen ? 'Arrêter Live' : 'Partager écran'}
          </button>

          <button type="button" className="dock-btn danger" onClick={onDisconnect}>
            Quitter
          </button>
        </div>
      )}
    </div>
  </main>

  <aside className={'chat-panel ' + (chatOpen ? 'is-open' : 'is-closed')}>
    <div className="chat-header">Chat du salon</div>
    <div className="chat-messages">
      {messages.map((m) => (
        <div key={m.id} className={'chat-msg ' + (m.system ? 'system' : '')}>
          <div className="chat-msg-meta">
            <span className="chat-author">{m.author}</span>
            <span className="chat-time">{m.timestamp}</span>
          </div>
          <div className="chat-text">{m.text}</div>
        </div>
      ))}
    </div>
    <form className="chat-form" onSubmit={handleSubmit}>
      <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Écrire un message..." />
      <button type="submit" className="btn-primary">Envoyer</button>
    </form>
  </aside>
</div>
);
}
