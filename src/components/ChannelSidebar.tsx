import { useState } from 'react';
import type { MediaDeviceOption, RoomParticipant, UserProfile, VoiceChannelId } from '../types';
import { VOICE_CHANNELS } from '../types';

interface ChannelSidebarProps {
profile: UserProfile | null;
activeChannel: VoiceChannelId;
connectedChannel: VoiceChannelId | null;
connecting: boolean;
participants: RoomParticipant[];
micMuted: boolean;
deafened: boolean;
sharingScreen: boolean;
cameraEnabled: boolean;
streamAudioEnabled: boolean;
audioInputs: MediaDeviceOption[];
audioOutputs: MediaDeviceOption[];
videoInputs: MediaDeviceOption[];
selectedMicId: string;
selectedSpeakerId: string;
selectedCameraId: string;
selectedStreamAudioId: string;
onSelectChannel: (channelId: VoiceChannelId) => void;
onJoinChannel: (channelId: VoiceChannelId) => void;
onDisconnect: () => void;
onToggleMic: () => void;
onToggleDeafen: () => void;
onToggleCamera: (deviceId?: string) => void;
onToggleStreamAudio: (deviceId?: string) => void;
onToggleScreenShare: () => void;
onSelectAudioInput: (deviceId: string) => void;
onSelectAudioOutput: (deviceId: string) => void;
onOpenProfile: () => void;
onOpenSettings: () => void;
}

export function ChannelSidebar({
profile,
activeChannel,
connectedChannel,
connecting,
participants,
micMuted,
deafened,
sharingScreen,
cameraEnabled,
streamAudioEnabled,
audioInputs,
audioOutputs,
videoInputs,
selectedMicId,
selectedSpeakerId,
selectedCameraId,
selectedStreamAudioId,
onSelectChannel,
onJoinChannel,
onDisconnect,
onToggleMic,
onToggleDeafen,
onToggleCamera,
onToggleStreamAudio,
onToggleScreenShare,
onSelectAudioInput,
onSelectAudioOutput,
onOpenProfile,
onOpenSettings,
}: ChannelSidebarProps) {
const [openMenu, setOpenMenu] = useState<'mic' | 'speaker' | null>(null);
const activeChannelObj = VOICE_CHANNELS.find((c) => c.id === connectedChannel);

return (
<aside className="sidebar">
  <div className="sidebar-header">
    <span className="brand-mark">GF</span>
    <span className="brand-title">GetFried</span>
  </div>

  <div className="channel-section-title">Salons vocaux</div>
  <div className="channel-list">
    {VOICE_CHANNELS.map((channel) => {
      const isConnectedHere = connectedChannel === channel.id;
      const isSelected = activeChannel === channel.id;

      return (
        <div key={channel.id} className="channel-group">
          <button
            type="button"
            className={'channel-item ' + (isSelected ? 'selected ' : '') + (isConnectedHere ? 'connected' : '')}
            onClick={() => {
              onSelectChannel(channel.id);
              if (!isConnectedHere && !connecting) {
                onJoinChannel(channel.id);
              }
            }}
          >
            <span className="channel-icon">#</span>
            <span className="channel-name">{channel.name}</span>
            {isConnectedHere && (
              <div className="channel-trailing-avatars">
                {participants.map((p) => (
                  <span key={p.identity} className={'mini-avatar ' + (p.isSpeaking ? 'speaking' : '')}>
                    {p.avatarDataUrl ? (
                      <img src={p.avatarDataUrl} alt={p.gamertag} />
                    ) : (
                      p.gamertag.slice(0, 1).toUpperCase()
                    )}
                  </span>
                ))}
              </div>
            )}
          </button>

          {isConnectedHere && (
            <div className="channel-members">
              {participants.map((p) => (
                <div key={p.identity} className={'member-row ' + (p.isSpeaking ? 'speaking' : '')}>
                  <div className={'member-avatar ' + (p.isSpeaking ? 'speaking' : '')}>
                    {p.avatarDataUrl ? (
                      <img src={p.avatarDataUrl} alt={p.gamertag} />
                    ) : (
                      <span>{p.gamertag.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <span className="member-name">{p.gamertag}</span>
                  <span className="member-state">
                    {p.isMuted ? 'Mute' : p.hasScreenShare ? 'Live' : p.hasCamera ? 'Cam' : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    })}
  </div>

  <div className="sidebar-footer">
    {connectedChannel && (
      <div className="voice-status-box">
        <div className="voice-status-top">
          <div>
            <div className="voice-status-label">Voix connectée</div>
            <div className="voice-status-room">{activeChannelObj?.name}</div>
          </div>
          <button type="button" className="btn-hangup" onClick={onDisconnect} title="Quitter le salon">
            Fin
          </button>
        </div>

        <div className="stream-preview-card">
          <div className="stream-preview-label">
            {sharingScreen ? 'Partage d’écran actif' : cameraEnabled ? 'Caméra active' : 'Aperçu stream'}
          </div>
          <div className="stream-hover-menu">
            <button type="button" className={micMuted ? 'danger' : ''} onClick={onToggleMic}>
              Mic
            </button>
            <button type="button" className={deafened ? 'danger' : ''} onClick={onToggleDeafen}>
              Audio
            </button>
            <button type="button" className={sharingScreen ? 'accent' : ''} onClick={onToggleScreenShare}>
              Écran
            </button>
            <button type="button" className={cameraEnabled ? 'accent' : ''} onClick={() => onToggleCamera()}>
              Cam
            </button>
            <button type="button" className="danger" onClick={onDisconnect}>
              Fin
            </button>
          </div>
          <div className="stream-media-pickers">
            <select
              value={selectedCameraId}
              onChange={(e) => onToggleCamera(e.target.value)}
              aria-label="Choisir la caméra"
            >
              {videoInputs.map((cam) => (
                <option key={cam.deviceId} value={cam.deviceId}>{cam.label}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!cameraEnabled}
              className={cameraEnabled && streamAudioEnabled ? 'accent' : ''}
              onClick={() => onToggleStreamAudio()}
              title={cameraEnabled ? 'Entrée audio externe du stream' : 'Active la caméra pour activer l’audio du stream'}
            >
              {cameraEnabled ? (streamAudioEnabled ? 'Audio Stream ON' : 'Audio Stream') : 'Cam requise'}
            </button>
            {cameraEnabled && (
              <select
                value={selectedStreamAudioId}
                onChange={(e) => onToggleStreamAudio(e.target.value)}
                aria-label="Entrée audio stream"
              >
                {audioInputs.map((m) => (
                  <option key={m.deviceId} value={m.deviceId}>{m.label}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>
    )}

    <div className="footer-controls-bar">
      <div className="circle-control-wrap">
        <button
          type="button"
          className={'circle-btn ' + (micMuted ? 'muted' : '')}
          onClick={onToggleMic}
          title={micMuted ? 'Micro coupé' : 'Micro actif'}
        >
          🎤
        </button>
        <button
          type="button"
          className="chevron-btn"
          onClick={() => setOpenMenu(openMenu === 'mic' ? null : 'mic')}
          aria-label="Entrée micro"
        >
          ▾
        </button>
        {openMenu === 'mic' && (
          <div className="device-popover">
            <div className="popover-title">Entrée micro</div>
            {audioInputs.map((d) => (
              <button
                key={d.deviceId}
                type="button"
                className={d.deviceId === selectedMicId ? 'selected' : ''}
                onClick={() => {
                  void onSelectAudioInput(d.deviceId);
                  setOpenMenu(null);
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="circle-control-wrap">
        <button
          type="button"
          className={'circle-btn ' + (deafened ? 'muted' : '')}
          onClick={onToggleDeafen}
          title={deafened ? 'Audio coupé' : 'Audio actif'}
        >
          🎧
        </button>
        <button
          type="button"
          className="chevron-btn"
          onClick={() => setOpenMenu(openMenu === 'speaker' ? null : 'speaker')}
          aria-label="Sortie audio"
        >
          ▾
        </button>
        {openMenu === 'speaker' && (
          <div className="device-popover">
            <div className="popover-title">Sortie écouteurs</div>
            {audioOutputs.map((d) => (
              <button
                key={d.deviceId}
                type="button"
                className={d.deviceId === selectedSpeakerId ? 'selected' : ''}
                onClick={() => {
                  void onSelectAudioOutput(d.deviceId);
                  setOpenMenu(null);
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <button type="button" className="gear-btn" onClick={onOpenSettings} title="Réglages">
        ⚙
      </button>
    </div>

    <button type="button" className="user-footer-card" onClick={onOpenProfile}>
      <div className="member-avatar">
        {profile?.avatarDataUrl ? (
          <img src={profile.avatarDataUrl} alt={profile.gamertag} />
        ) : (
          <span>{(profile?.gamertag || 'G').slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <div className="user-footer-meta">
        <div className="user-footer-name">{profile?.gamertag || 'Profil'}</div>
        <div className="user-footer-sub">Modifier le profil</div>
      </div>
    </button>
  </div>
</aside>
);
}
