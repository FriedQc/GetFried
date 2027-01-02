import { useState, type FormEvent, type RefObject, useRef } from 'react';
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

function gfRenderAttachmentMessage(raw: string, map: Record<string, { url: string; name: string; mime: string }>) {
  const re = /\[Fichier:([^:\]]+):([^\]]+)\]/g;
  const nodes: Array<{ type: 'text'; value: string } | { type: 'file'; id: string; name: string }> = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    if (m.index > last) nodes.push({ type: 'text', value: raw.slice(last, m.index) });
    nodes.push({ type: 'file', id: m[1], name: m[2] });
    last = m.index + m[0].length;
  }
  if (last < raw.length) nodes.push({ type: 'text', value: raw.slice(last) });
  if (!nodes.some((n) => n.type === 'file')) return raw;
  return (
    <span className="gf-chat-attachment">
      {nodes.map((n, i) => {
        if (n.type === 'text') return <span key={i}>{n.value}</span>;
        const att = map[n.id];
        if (!att) return <span key={i} className="gf-chat-attachment-link">{n.name}</span>;
        return (
          <span key={i} className="gf-chat-attachment-card">
            {att.mime.startsWith('image/') && (
              <a href={att.url} target="_blank" rel="noreferrer">
                <img src={att.url} alt={n.name} className="gf-chat-attachment-img" />
              </a>
            )}
            <a href={att.url} download={n.name} target="_blank" rel="noreferrer" className="gf-chat-attachment-link">
              Ouvrir / Télécharger {n.name}
            </a>
          </span>
        );
      })}
    </span>
  );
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
  const [dockMenu, setDockMenu] = useState<'cam' | 'audio' | 'screen' | null>(null);
const [draft, setDraft] = useState('');
  const gfAttachmentUrlsRef = useRef<Record<string, { url: string; name: string; mime: string }>>({});
const [chatOpen, setChatOpen] = useState(true);
const [layoutMode, setLayoutMode] = useState<StageLayoutMode>('auto');
const [focusedId, setFocusedId] = useState<string | null>(null);const activeChannelObj = VOICE_CHANNELS.find((c) => c.id === activeChannel);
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
};return (
<div className="workspace">
  <main className="stage-area">
    <header className="stage-topbar">
      <div className="stage-title">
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
              
            </div>
          )}
        </div>
      )}

      {isConnectedActive && (
    <div className="stage-dock">
      <div className="gf-dock-group">
        <button
          type="button"
          className={'gf-circle-btn ' + (cameraEnabled ? 'active' : '')}
          onClick={() => { setDockMenu(null); onToggleCamera(selectedCameraId || undefined); }}
          aria-label={cameraEnabled ? 'Couper la caméra' : 'Activer la caméra'}
          title={cameraEnabled ? 'Caméra ON' : 'Caméra'}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M23 7l-7 5 7 5V7z" />
            <rect x="1" y="5" width="15" height="14" rx="2" />
          </svg>
        </button>
        <button
          type="button"
          className="gf-arrow-btn"
          aria-label="Choisir la caméra"
          onClick={() => setDockMenu((m) => (m === 'cam' ? null : 'cam'))}
        >
          ▾
        </button>
        {dockMenu === 'cam' && (
<div className="gf-dock-popover" role="menu">
  {videoInputs.map((cam, i) => (
    <button
      key={cam.deviceId || i}
      type="button"
      className={'gf-dock-option ' + (selectedCameraId === cam.deviceId ? 'is-selected' : '')}
      onClick={() => {
        onToggleCamera(cam.deviceId);
        setDockMenu(null);
      }}
    >
      {cam.label || ('Caméra ' + (i + 1))}
    </button>
  ))}
</div>
)}
      </div>

      <div className="gf-dock-group">
        <button
          type="button"
          disabled={!cameraEnabled}
          className={'gf-circle-btn ' + (cameraEnabled && streamAudioEnabled ? 'active' : '')}
          onClick={() => { setDockMenu(null); onToggleStreamAudio(selectedStreamAudioId || undefined); }}
          aria-label="Audio du stream"
          title={cameraEnabled ? 'Entrée audio du stream' : 'Active la caméra pour Audio Stream'}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
          </svg>
        </button>
        <button
          type="button"
          disabled={!cameraEnabled}
          className="gf-arrow-btn"
          aria-label="Entrée audio stream"
          onClick={() => setDockMenu((m) => (m === 'audio' ? null : 'audio'))}
        >
          ▾
        </button>
        {dockMenu === 'audio' && (
<div className="gf-dock-popover" role="menu">
  {audioInputs.map((m, i) => (
    <button
      key={m.deviceId || i}
      type="button"
      className={'gf-dock-option ' + (selectedStreamAudioId === m.deviceId ? 'is-selected' : '')}
      onClick={() => {
        onToggleStreamAudio(m.deviceId);
        setDockMenu(null);
      }}
    >
      {m.label || ('Entrée audio ' + (i + 1))}
    </button>
  ))}
</div>
)}
      </div>

      <div className="gf-dock-group">
        <button
          type="button"
          className={'gf-circle-btn ' + (sharingScreen ? 'active' : '')}
          onClick={() => { setDockMenu(null); onToggleScreenShare(); }}
          aria-label={sharingScreen ? 'Arrêter le partage' : 'Partager écran'}
          title={sharingScreen ? 'Arrêter Live' : 'Partager écran'}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </svg>
        </button>
        <button
          type="button"
          className="gf-arrow-btn"
          aria-label="Options partage écran"
          onClick={() => setDockMenu((m) => (m === 'screen' ? null : 'screen'))}
        >
          ▾
        </button>
{dockMenu === 'screen' && (
<div className="gf-dock-popover" role="menu">
  <button
    type="button"
    className="gf-dock-option"
    onClick={() => {
      setDockMenu(null);
      onToggleScreenShare();
    }}
  >
    {sharingScreen ? 'Changer de fenêtre / écran' : 'Choisir un écran ou fenêtre'}
  </button>
</div>
)}
      </div>

      <button
        type="button"
        className="gf-circle-btn is-hangup"
        onClick={onDisconnect}
        aria-label="Quitter"
        title="Quitter"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
          <line x1="23" y1="1" x2="1" y2="23" />
        </svg>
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
          <div className="chat-text">{gfRenderAttachmentMessage(String((m as { text?: string; content?: string }).text ?? (m as { content?: string }).content ?? ''), gfAttachmentUrlsRef.current)}</div>
        </div>
      ))}
    </div>
    <form className="chat-form" onSubmit={handleSubmit}>
      <input
                type="file"
                id="gf-chat-file-input"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                    const url = URL.createObjectURL(file);
                    gfAttachmentUrlsRef.current[id] = { url, name: file.name, mime: file.type };
                    setDraft((prev) => (prev ? `${prev} [Fichier:${id}:${file.name}]` : `[Fichier:${id}:${file.name}]`));
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                className="gf-attach-btn"
                title="Joindre un fichier"
                aria-label="Joindre un fichier"
                onClick={() => document.getElementById('gf-chat-file-input')?.click()}
              >+</button>
              <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Écrire un message..." />
      <button type="submit" className="btn-primary">Envoyer</button>
    </form>
  </aside>
</div>
);
}
