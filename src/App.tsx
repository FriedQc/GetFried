import { useCallback, useState } from 'react';
import type { BitrateKbps, ChatMessage, VideoPresetId, VoiceChannelId } from './types';
import { useProfile } from './hooks/useProfile';
import { useLiveKit } from './hooks/useLiveKit';
import { ProfileModal } from './components/ProfileModal';
import { ChannelSidebar } from './components/ChannelSidebar';
import { StageAndChat } from './components/StageAndChat';

export function App() {
const { profile, saveProfile, uploadAvatar } = useProfile();
const [profileModalOpen, setProfileModalOpen] = useState(false);
const [settingsOpen, setSettingsOpen] = useState(false);

const [activeChannel, setActiveChannel] = useState<VoiceChannelId>('gaming');
const [bitrateKbps, setBitrateKbps] = useState<BitrateKbps>(8000);
const [videoPreset, setVideoPreset] = useState<VideoPresetId>('1080p60');

const [messages, setMessages] = useState<ChatMessage[]>(() => [
{ id: 'welcome', author: 'Système', avatarDataUrl: '', text: 'Bienvenue dans GetFried v2.', timestamp: '', system: true },
]);

const appendSystemMessage = useCallback((text: string) => {
setMessages((prev) => [
  ...prev,
  {
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    author: 'Système',
    avatarDataUrl: '',
    text,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    system: true,
  },
]);
}, []);

const appendChatMessage = useCallback((msg: ChatMessage) => {
setMessages((prev) => [...prev, msg]);
}, []);

const livekit = useLiveKit({
profile,
activeChannel,
bitrateKbps,
videoPreset,
onSystemMessage: appendSystemMessage,
onChatMessage: appendChatMessage,
});

const showOnboarding = !profile || profileModalOpen;

return (
<div className="app-shell">
  <ChannelSidebar
    profile={profile}
    activeChannel={activeChannel}
    connectedChannel={livekit.connectedChannel}
    connecting={livekit.connecting}
    participants={livekit.participants}
    micMuted={livekit.micMuted}
    deafened={livekit.deafened}
    sharingScreen={livekit.sharingScreen}
    cameraEnabled={livekit.cameraEnabled}
    streamAudioEnabled={livekit.streamAudioEnabled}
    audioInputs={livekit.audioInputs}
    audioOutputs={livekit.audioOutputs}
    videoInputs={livekit.videoInputs}
    selectedMicId={livekit.selectedMicId}
    selectedSpeakerId={livekit.selectedSpeakerId}
    selectedCameraId={livekit.selectedCameraId}
    selectedStreamAudioId={livekit.selectedStreamAudioId}
    onSelectChannel={setActiveChannel}
    onJoinChannel={(ch) => { setActiveChannel(ch); void livekit.joinChannel(ch); }}
    onDisconnect={() => { void livekit.disconnectRoom(); }}
    onToggleMic={() => { void livekit.toggleMic(); }}
    onToggleDeafen={livekit.toggleDeafen}
    onToggleCamera={(id) => { void livekit.toggleCamera(id); }}
    onToggleStreamAudio={(id) => { void livekit.toggleStreamAudio(id); }}
    onToggleScreenShare={() => { void livekit.toggleScreenShare(); }}
    onSelectAudioInput={livekit.selectAudioInput}
    onSelectAudioOutput={livekit.selectAudioOutput}
    onOpenProfile={() => setProfileModalOpen(true)}
    onOpenSettings={() => setSettingsOpen(true)}
  />

  <StageAndChat
    activeChannel={activeChannel}
    connectedChannel={livekit.connectedChannel}
    connecting={livekit.connecting}
    participants={livekit.participants}
    bitrateKbps={bitrateKbps}
    videoPreset={videoPreset}
    sharingScreen={livekit.sharingScreen}
    cameraEnabled={livekit.cameraEnabled}
    streamAudioEnabled={livekit.streamAudioEnabled}
    audioInputs={livekit.audioInputs}
    videoInputs={livekit.videoInputs}
    selectedCameraId={livekit.selectedCameraId}
    selectedStreamAudioId={livekit.selectedStreamAudioId}
    error={livekit.error}
    screenVideoRef={livekit.screenVideoRef}
    cameraVideoRef={livekit.cameraVideoRef}
    messages={messages}
    onChangeBitrate={setBitrateKbps}
    onChangeVideoPreset={setVideoPreset}
    onJoinChannel={(ch) => { setActiveChannel(ch); void livekit.joinChannel(ch); }}
    onDisconnect={() => { void livekit.disconnectRoom(); }}
    onToggleScreenShare={() => { void livekit.toggleScreenShare(); }}
    onToggleCamera={(id) => { void livekit.toggleCamera(id); }}
    onToggleStreamAudio={(id) => { void livekit.toggleStreamAudio(id); }}
    onSendMessage={(text) => { void livekit.sendChatMessage(text); }}
  />

  {settingsOpen && (
    <div className="profile-backdrop" onClick={() => setSettingsOpen(false)}>
      <div className="profile-card" onClick={(e) => e.stopPropagation()}>
        <h2>Réglages</h2>
        <p>Options supplémentaires à venir (filtres audio, qualité, raccourcis).</p>
        <div className="profile-actions">
          <button type="button" className="btn-primary" onClick={() => setSettingsOpen(false)}>Fermer</button>
        </div>
      </div>
    </div>
  )}

  {showOnboarding && (
    <ProfileModal
      initialProfile={profile}
      onSave={(gamertag, avatarDataUrl) => {
        saveProfile(gamertag, avatarDataUrl);
        setProfileModalOpen(false);
      }}
      onUploadAvatar={uploadAvatar}
      onClose={profile ? () => setProfileModalOpen(false) : undefined}
    />
  )}
</div>
);
}

export default App;
