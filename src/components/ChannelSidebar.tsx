import type { RoomParticipant, UserProfile, VoiceChannelId } from '../types';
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
  onSelectChannel: (channelId: VoiceChannelId) => void;
  onJoinChannel: (channelId: VoiceChannelId) => void;
  onDisconnect: () => void;
  onToggleMic: () => void;
  onToggleDeafen: () => void;
  onToggleScreenShare: () => void;
  onOpenProfile: () => void;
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
  onSelectChannel,
  onJoinChannel,
  onDisconnect,
  onToggleMic,
  onToggleDeafen,
  onToggleScreenShare,
  onOpenProfile,
}: ChannelSidebarProps) {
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
                className={`channel-item ${isSelected ? 'selected' : ''} ${isConnectedHere ? 'connected' : ''}`}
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
                  <span className="channel-count">{participants.length}</span>
                )}
              </button>

              {isConnectedHere && (
                <div className="channel-members">
                  {participants.map((p) => (
                    <div
                      key={p.identity}
                      className={`member-row ${p.isSpeaking ? 'speaking' : ''}`}
                    >
                      <div className="member-avatar">
                        {p.avatarDataUrl ? (
                          <img src={p.avatarDataUrl} alt={p.gamertag} />
                        ) : (
                          <span>{p.gamertag.slice(0, 1).toUpperCase()}</span>
                        )}
                      </div>
                      <span className="member-name">{p.gamertag}</span>
                      <span className="member-state">
                        {p.isMuted ? 'Mute' : p.hasScreenShare ? 'Live' : ''}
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
              <button
                type="button"
                className="btn-hangup"
                onClick={onDisconnect}
                title="Quitter le salon"
              >
                Fin
              </button>
            </div>
            <div className="voice-quick-actions">
              <button
                type="button"
                className={micMuted ? 'active-danger' : ''}
                onClick={onToggleMic}
              >
                {micMuted ? 'Micro OFF' : 'Micro ON'}
              </button>
              <button
                type="button"
                className={deafened ? 'active-danger' : ''}
                onClick={onToggleDeafen}
              >
                {deafened ? 'Sourdine' : 'Audio ON'}
              </button>
              <button
                type="button"
                className={sharingScreen ? 'active-accent' : ''}
                onClick={onToggleScreenShare}
              >
                {sharingScreen ? 'Stop Live' : 'Partager'}
              </button>
            </div>
          </div>
        )}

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
