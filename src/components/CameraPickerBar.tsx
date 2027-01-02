import { useEffect, useRef, useState } from 'react';
import { requestAndListCameras } from '../utils/cameraAccess';

export function CameraPickerBar() {
const videoRef = useRef<HTMLVideoElement | null>(null);
const streamRef = useRef<MediaStream | null>(null);
const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
const [selectedId, setSelectedId] = useState<string>('');
const [status, setStatus] = useState<string>('Caméra inactive');

async function startCamera(deviceId?: string) {
try {
  streamRef.current?.getTracks().forEach((t) => t.stop());
  const { stream, cameras: list } = await requestAndListCameras(deviceId);
  streamRef.current = stream;
  setCameras(list);
  const activeId = deviceId || stream.getVideoTracks()[0]?.getSettings().deviceId || '';
  setSelectedId(activeId);
  if (videoRef.current) {
    videoRef.current.srcObject = stream;
    await videoRef.current.play().catch(() => {});
  }
  setStatus(stream.getVideoTracks()[0]?.label || 'Caméra active');
} catch (err) {
  setStatus(err instanceof Error ? err.message : 'Accès caméra refusé');
}
}

useEffect(() => {
return () => {
  streamRef.current?.getTracks().forEach((t) => t.stop());
};
}, []);

return (
<div className="gf-cam-bar">
  <button type="button" onClick={() => startCamera(selectedId || undefined)}>
    Activer / Autoriser
  </button>
  <select
    aria-label="Choisir la caméra"
    value={selectedId}
    onChange={(e) => startCamera(e.target.value)}
  >
    <option value="">Caméra par défaut</option>
    {cameras.map((cam, idx) => (
      <option key={cam.deviceId || idx} value={cam.deviceId}>
        {cam.label || `Caméra ${idx + 1}`}
      </option>
    ))}
  </select>
  <video
    ref={videoRef}
    muted
    playsInline
    style={{ width: 96, height: 54, objectFit: 'cover', borderRadius: 6, background: '#080a09' }}
  />
  <span style={{ fontSize: 11, color: '#cbd5e1' }}>{status}</span>
</div>
);
}
