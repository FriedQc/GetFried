export const DEVICE_PREFS_KEY = 'getfried_device_prefs_v1';

export type SavedDevicePrefs = {
micId?: string;
speakerId?: string;
cameraId?: string;
streamAudioId?: string;
};

export function loadDevicePrefs(): SavedDevicePrefs {
try {
const raw = localStorage.getItem(DEVICE_PREFS_KEY);
return raw ? (JSON.parse(raw) as SavedDevicePrefs) : {};
} catch {
return {};
}
}

export function saveDevicePrefs(patch: SavedDevicePrefs): void {
try {
const next = { ...loadDevicePrefs(), ...patch };
localStorage.setItem(DEVICE_PREFS_KEY, JSON.stringify(next));
} catch {
// Ignore storage quota / private mode errors
}
}
