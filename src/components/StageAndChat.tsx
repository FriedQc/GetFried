import { useState, type FormEvent, type RefObject } from 'react';
import type {
  BitrateKbps,
  ChatMessage,
  RoomParticipant,
  VideoPresetId,
  VoiceChannelId,
} from '../types';
import { VIDEO_PRESETS, VOICE_CHANNELS } from '../types';

interface StageAndChatProps {
  activeChannel: VoiceChannelId;
  connectedChannel: VoiceChannelId | null;
  connecting: boolean;
  participants: RoomParticipant[];
  bitrateKbps: BitrateKbps;
  videoPreset: VideoPresetId;
  sharingScreen: boolean;
  error: string | null;
  screenVideoRef: RefObject<HTMLVideoElement | null>;
  messages: ChatMessage[];
  onChangeBitrate: (kbps: BitrateKbps) => void;
  onChangeVideoPreset: (preset: VideoPresetId) => void;
  onJoinChannel: (channelId: VoiceChannelId) => void;
  onToggleScreenShare: () => void;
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
  error,
  screenVideoRef,
  messages,
  onChangeBitrate,
  onChangeVideoPreset,
  onJoinChannel,
  onToggleScreenShare,
  onSendMessage,
}: StageAndChatProps) {
  const [draft, setDraft] = useState('');
  const activeChannelObj = VOICE_CHANNELS.find((c) => c.id === activeChannel);
  const isConnectedActive = connectedChannel === activeChannel;
  const someoneSharing = sharingScreen || participants.some((p) => p.hasScreenShare);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <div className="workspace">
      <main className="stage-area">
        <header className="stage-topbar">
          <div className="stage-title">
            <span># {activeChannelObj?.name || 'Gaming'}</span>
            <span className="stage-badge">
              {isConnectedActive ? `${participants.length} en vocal` : 'Hors ligne'}
            </span>
          </div>

          <div className="stage-controls">
            <div className="segmented" role="group" aria-label="Bitrate">
              <button
                type="button"
                className={bitrateKbps === 6000 ? 'active' : ''}
                onClick={() => onChangeBitrate(6000)}
              >
                6000
              </button>
              <button
                type="button"
                className={bitrateKbps === 8000 ? 'active' : ''}
                onClick={() => onChangeBitrate(8000)}
              >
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
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>

            {isConnectedActive && (
              <button
                type="button"
                className={`btn-stage ${sharingScreen ? 'active' : ''}`}
                onClick={onToggleScreenShare}
              >
                {sharingScreen ? 'Arrêter le stream' : 'Partager écran'}
              </button>
            )}
          </div>
        </header>

        {error && <div className="stage-error">{error}</div>}

        <div className="stage-body">
          <div className={`video-frame ${someoneSharing ? 'has-stream' : ''}`}>
            <video
              ref={screenVideoRef}
              autoPlay
              playsInline
              muted
              className={someoneSharing ? 'visible' : ''}
            />
            {!someoneSharing && (
              <div className="join-card">
                <h2>{activeChannelObj?.name || 'Gaming'}</h2>
                <p>
                  {bitrateKbps} kbps • {VIDEO_PRESETS[videoPreset].label}
                </p>
                {!isConnectedActive ? (
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={connecting}
                    onClick={() => onJoinChannel(activeChannel)}
                  >
                    {connecting ? 'Connexion...' : 'Rejoindre le salon'}
                  </button>
                ) : (
                  <div className="stage-participants">
                    {participants.map((p) => (
                      <div key={p.identity} className="stage-tile">
                        <div className="stage-tile-avatar">
                          {p.avatarDataUrl ? (
                            <img src={p.avatarDataUrl} alt={p.gamertag} />
                          ) : (
                            <span>{p.gamertag.slice(0, 1).toUpperCase()}</span>
                          )}
                        </div>
                        <span>{p.gamertag}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <aside className="chat-panel">
        <div className="chat-header">Chat du salon</div>
        <div className="chat-messages">
          {messages.map((m) => (
            <div key={m.id} className={`chat-msg ${m.system ? 'system' : ''}`}>
              <div className="chat-msg-meta">
                <span className="chat-author">{m.author}</span>
                <span className="chat-time">{m.timestamp}</span>
              </div>
              <div className="chat-text">{m.text}</div>
            </div>
          ))}
        </div>
        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Écrire un message..."
          />
          <button type="submit" className="btn-primary">
            Envoyer
          </button>
        </form>
      </aside>
    </div>
  );
}
