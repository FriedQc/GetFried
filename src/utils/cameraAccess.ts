export async function requestAndListCameras(preferredDeviceId?: string): Promise<{
stream: MediaStream;
cameras: MediaDeviceInfo[];
}> {
const constraints: MediaStreamConstraints = {
video: preferredDeviceId ? { deviceId: { exact: preferredDeviceId } } : true,
audio: false,
};
const stream = await navigator.mediaDevices.getUserMedia(constraints);
const devices = await navigator.mediaDevices.enumerateDevices();
const cameras = devices.filter((d) => d.kind === 'videoinput');
return { stream, cameras };
}
