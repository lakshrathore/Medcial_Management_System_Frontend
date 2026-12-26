// Bridge to the Brio Vet Manager Android app (Capacitor). The website runs inside the app's WebView;
// these helpers only do something there. In a normal browser every check returns false.
//
// App v1.2 adds:
//  - BackgroundGeolocation: GPS from a foreground service, so it keeps running with the screen locked
//  - BrioDevice: notification permission + battery-saver exemption for duty tracking
//  - CapacitorHttp (built in): native HTTP, which Android does not throttle in the background

const cap = () => window.Capacitor;

export const hasPlugin = (name) => {
  try { return !!(cap()?.isNativePlatform?.() && cap().isPluginAvailable?.(name)); } catch { return false; }
};
export const isApp = () => !!cap()?.isNativePlatform?.();
/** Inside app v1.2 or later: GPS keeps running when the phone is locked */
export const hasBackgroundGps = () => hasPlugin('BackgroundGeolocation');

const call = (plugin, method, options = {}) => cap().nativePromise(plugin, method, options);

export async function deviceStatus() {
  if (!hasPlugin('BrioDevice')) return null;
  try { return await call('BrioDevice', 'status'); } catch { return null; }
}
export async function requestNotifications() {
  if (!hasPlugin('BrioDevice')) return null;
  try { return await call('BrioDevice', 'requestNotifications'); } catch { return null; }
}
export async function requestBatteryExemption() {
  if (!hasPlugin('BrioDevice')) return null;
  try { return await call('BrioDevice', 'requestBatteryExemption'); } catch { return null; }
}
export async function openAppSettings() {
  if (!hasBackgroundGps()) return;
  try { await call('BackgroundGeolocation', 'openSettings'); } catch { /* ignore */ }
}

/**
 * Starts background GPS. onPoint({ latitude, longitude, accuracy, speed, bearing, time }) is called for
 * every new fix, also while the screen is locked. onError(code, message) for denied permission / GPS off.
 * Returns the watcher id, which stopBackgroundGps needs.
 */
export function startBackgroundGps({ title, message, distanceFilter = 15 }, onPoint, onError) {
  return cap().nativeCallback('BackgroundGeolocation', 'addWatcher', {
    backgroundTitle: title,
    backgroundMessage: message, // shows the permanent notification and keeps the service in the foreground
    requestPermissions: true,
    stale: false,
    distanceFilter,
  }, (location, error) => {
    if (error) { onError?.(error.code || error.errorCode || '', error.message || String(error)); return; }
    if (location) onPoint(location);
  });
}
export async function stopBackgroundGps(id) {
  if (!id || !hasBackgroundGps()) return;
  try { await call('BackgroundGeolocation', 'removeWatcher', { id }); } catch { /* already stopped */ }
}

/**
 * App v1.2: the app itself sends the duty GPS points (keeps working when Android freezes the page with
 * the screen locked). Returns true when the native uploader took over.
 */
export async function startNativeUploader(url, token, sessionId) {
  if (!hasPlugin('BrioDevice')) return false;
  try { await call('BrioDevice', 'startUploader', { url, token, sessionId: Number(sessionId) }); return true; } catch { return false; }
}
export async function stopNativeUploader() {
  if (!hasPlugin('BrioDevice')) return;
  try { await call('BrioDevice', 'stopUploader'); } catch { /* not running */ }
}

/** POST JSON through the app's native HTTP (not throttled in the background). Throws like axios on failure. */
export async function nativePostJson(url, data, token) {
  const r = await call('CapacitorHttp', 'request', {
    url, method: 'POST', data,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    connectTimeout: 20000, readTimeout: 30000,
  });
  if (r.status >= 200 && r.status < 300) return r;
  const err = new Error(`HTTP ${r.status}`);
  err.response = { status: r.status, data: r.data };
  throw err;
}
