/**
 * Native-app glue (iOS, Android, macOS) built with `vite build --mode app`.
 *
 * IS_APP is a build-time constant, so the Chrome extension bundle drops every
 * branch below, along with the Capacitor plugins they import.
 */
export const IS_APP = import.meta.env.MODE === 'app';

/** Write a text file to the app cache and hand it to the system share sheet. */
async function shareTextFile(filename, text) {
  const [{ Directory, Encoding, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title: filename, files: [uri] });
}

function downloadTextFile(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking immediately can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Save a text file the way the platform expects. Resolves to false when the
 * user dismisses the share sheet, so callers do not report a save.
 */
export async function saveTextFile(filename, text) {
  if (!IS_APP) {
    downloadTextFile(filename, text);
    return true;
  }
  try {
    await shareTextFile(filename, text);
    return true;
  } catch (error) {
    if (/cancel/i.test(String(error?.message))) return false;
    throw error;
  }
}

/**
 * Android's back button: `onBack` returns true when it handled the press;
 * otherwise the app is sent to the background. Returns an unsubscribe.
 */
export function onHardwareBack(onBack) {
  if (!IS_APP) return () => {};
  let handle = null;
  let cancelled = false;

  import('@capacitor/app').then(async ({ App }) => {
    const listener = await App.addListener('backButton', () => {
      if (!onBack()) App.minimizeApp();
    });
    if (cancelled) listener.remove();
    else handle = listener;
  });

  return () => {
    cancelled = true;
    handle?.remove();
  };
}

/** Keep the clock and battery icons legible against the app's own theme. */
export function syncSystemBars(isDark) {
  if (!IS_APP) return;
  import('@capacitor/core').then(({ SystemBars, SystemBarsStyle }) =>
    SystemBars.setStyle({ style: isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
  );
}

/**
 * Keyboard hint for integer fields. The iPhone number pad has no minus key,
 * so negative coefficients could not be typed; fall back to the full keyboard.
 */
export const INTEGER_INPUT_MODE =
  IS_APP && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? 'text' : 'numeric';
