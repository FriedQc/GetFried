import { useEffect, useState } from 'react';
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
audioInputs: MediaDeviceOption[];
audioOutputs: MediaDeviceOption[];
selectedMicId: string;
selectedSpeakerId: string;
onSelectChannel: (channelId: VoiceChannelId) => void;
onDisconnect: () => void;
onToggleMic: () => void;
onToggleDeafen: () => void;
onSelectAudioInput: (deviceId: string) => void;
onSelectAudioOutput: (deviceId: string) => void;
onOpenProfile: () => void;
onOpenSettings: () => void;
}

function formatDuration(totalSec: number) {
const h = Math.floor(totalSec / 3600);
const m = Math.floor((totalSec % 3600) / 60);
const s = totalSec % 60;
const pad = (n: number) => String(n).padStart(2, '0');
return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
}

export function ChannelSidebar({
profile,
activeChannel,
connectedChannel,
connecting,
participants,
micMuted,
deafened,
audioInputs,
audioOutputs,
selectedMicId,
selectedSpeakerId,
onSelectChannel,
onDisconnect,
onToggleMic,
onToggleDeafen,
onSelectAudioInput,
onSelectAudioOutput,
onOpenProfile,
onOpenSettings,
}: ChannelSidebarProps) {
const [openMenu, setOpenMenu] = useState<'mic' | 'speaker' | null>(null);
const [elapsedSec, setElapsedSec] = useState(0);
const activeChannelObj = VOICE_CHANNELS.find((c) => c.id === connectedChannel);

useEffect(() => {
if (!connectedChannel) {
  setElapsedSec(0);
  return;
}
setElapsedSec(0);
const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
return () => window.clearInterval(id);
}, [connectedChannel]);

return (
<aside className="sidebar">
  <div className="sidebar-header is-banner">
        <img src="/Banniere.jpeg" alt="GetFried" className="sidebar-brand-banner" />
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
            disabled={connecting}
            onClick={() => onSelectChannel(channel.id)}
          >
            <span className="channel-icon">#</span>
            <span className="channel-name">{channel.name}</span>

            {isConnectedHere ? (
              <span className="channel-timer">{formatDuration(elapsedSec)}</span>
            ) : (
              participants.length > 0 && channel.id === activeChannel && (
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
              )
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
            <div className="voice-status-label">Voix connectée • {formatDuration(elapsedSec)}</div>
            <div className="voice-status-room">{activeChannelObj?.name}</div>
          </div>
          <button type="button" className="btn-hangup" onClick={onDisconnect} title="Quitter le salon">
            Fin
          </button>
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
