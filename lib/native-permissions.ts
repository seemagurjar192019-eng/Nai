import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource, type Photo } from '@capacitor/camera';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface NativeMediaCaptureResult {
  success: boolean;
  base64Data?: string;
  dataUrl?: string;
  format?: string;
  error?: string;
  source: 'native-camera' | 'native-gallery' | 'web-input';
}

function isPermissionAllowed(state: string | undefined): boolean {
  return state === 'granted' || state === 'limited';
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

/**
 * Checks and requests Camera & Photos permissions natively on Capacitor Android / iOS,
 * with zero-crash browser fallback via standard HTML file input.
 */
export async function captureBillPhoto(options: {
  fromGallery?: boolean;
}): Promise<NativeMediaCaptureResult> {
  const fromGallery = Boolean(options.fromGallery);

  if (Capacitor.isNativePlatform()) {
    try {
      const check = await Camera.checkPermissions();
      const needsPermission = fromGallery
        ? !isPermissionAllowed(check.photos)
        : !isPermissionAllowed(check.camera);

      if (needsPermission) {
        const req = await Camera.requestPermissions({
          permissions: fromGallery ? ['photos'] : ['camera'],
        });
        if (
          (!fromGallery && !isPermissionAllowed(req.camera)) ||
          (fromGallery && !isPermissionAllowed(req.photos))
        ) {
          return {
            success: false,
            error: fromGallery
              ? 'Photo Gallery permission was denied. Enable Photos access in App Settings.'
              : 'Camera permission was denied. Enable Camera access in App Settings.',
            source: fromGallery ? 'native-gallery' : 'native-camera',
          };
        }
      }

      const photo: Photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: fromGallery ? CameraSource.Photos : CameraSource.Camera,
        width: 1600,
        correctOrientation: true,
      });

      if (!photo.base64String) {
        return {
          success: false,
          error: 'No image data captured.',
          source: fromGallery ? 'native-gallery' : 'native-camera',
        };
      }

      const mime = photo.format ? `image/${photo.format}` : 'image/jpeg';
      const dataUrl = `data:${mime};base64,${photo.base64String}`;

      return {
        success: true,
        base64Data: photo.base64String,
        dataUrl,
        format: photo.format,
        source: fromGallery ? 'native-gallery' : 'native-camera',
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.toLowerCase().includes('cancel') || message.toLowerCase().includes('user cancelled')) {
        return {
          success: false,
          error: 'User cancelled image selection',
          source: fromGallery ? 'native-gallery' : 'native-camera',
        };
      }
      if (message.toLowerCase().includes('denied') || message.toLowerCase().includes('permission')) {
        return {
          success: false,
          error: fromGallery
            ? 'Photo Gallery permission is required. Allow Photos access in Android App Settings.'
            : 'Camera permission is required. Allow Camera access in Android App Settings.',
          source: fromGallery ? 'native-gallery' : 'native-camera',
        };
      }
      return {
        success: false,
        error: message || 'Failed to capture photo via native camera.',
        source: fromGallery ? 'native-gallery' : 'native-camera',
      };
    }
  }

  // Web fallback using invisible HTML input
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ success: false, error: 'Document not available.', source: 'web-input' });
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (!fromGallery) {
      input.capture = 'environment';
    }

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve({ success: false, error: 'No file selected.', source: 'web-input' });
        return;
      }

      try {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64Data = dataUrl.split(',')[1] || '';
          resolve({
            success: true,
            dataUrl,
            base64Data,
            format: file.type.split('/')[1] || 'jpeg',
            source: 'web-input',
          });
        };
        reader.onerror = () => {
          resolve({ success: false, error: 'Failed to read image file.', source: 'web-input' });
        };
        reader.readAsDataURL(file);
      } catch (e: unknown) {
        resolve({
          success: false,
          error: e instanceof Error ? e.message : 'Error reading selected file.',
          source: 'web-input',
        });
      }
    };

    input.click();
  });
}

/**
 * Checks and prompts for native microphone permissions on demand.
 */
export async function requestNativeMicrophonePermission(): Promise<{
  granted: boolean;
  error?: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { granted: false, error: 'Audio recording is not supported in this browser environment.' };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // Stop tracks immediately after verifying permission so other components have hardware access
    stream.getTracks().forEach((t) => t.stop());
    return { granted: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.name : 'NotAllowedError';
    if (msg === 'NotAllowedError' || msg === 'PermissionDeniedError' || msg === 'SecurityError') {
      return {
        granted: false,
        error: 'Microphone permission was denied. Please allow microphone access to use voice ledger.',
      };
    }
    if (msg === 'NotFoundError' || msg === 'DevicesNotFoundError') {
      return {
        granted: false,
        error: 'No microphone hardware found on this device.',
      };
    }
    return {
      granted: false,
      error: 'Microphone could not be accessed. Check hardware or device App Settings.',
    };
  }
}

/**
 * Saves and shares files natively (receipts, statements, backup JSON) via Capacitor Filesystem & Share,
 * falling back to Web Share API or download anchor on desktop/web.
 */
export async function saveAndShareDocument(options: {
  fileName: string;
  content: string; // Plain text or JSON or base64
  isBase64?: boolean;
  mimeType?: string;
  title?: string;
  text?: string;
}): Promise<{ success: boolean; error?: string }> {
  const { fileName, content, isBase64 = false, mimeType = 'text/plain', title = 'Ucred', text = '' } = options;

  if (Capacitor.isNativePlatform()) {
    try {
      const saved = await Filesystem.writeFile({
        path: fileName,
        data: content,
        directory: Directory.Cache,
        encoding: isBase64 ? undefined : Encoding.UTF8,
      });

      try {
        await Share.share({
          title,
          text: text || fileName,
          url: saved.uri,
          dialogTitle: `Share ${title}`,
        });
        return { success: true };
      } catch (shareErr: unknown) {
        const shareMsg = shareErr instanceof Error ? shareErr.message : String(shareErr);
        if (shareMsg.toLowerCase().includes('cancel')) {
          return { success: true };
        }
        // Fallback: persist copy in Documents/Ucred if share sheet cannot open
        await Filesystem.writeFile({
          path: `Ucred/${fileName}`,
          data: content,
          directory: Directory.Documents,
          encoding: isBase64 ? undefined : Encoding.UTF8,
          recursive: true,
        });
        return { success: true };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('cancel')) {
        return { success: true };
      }
      return { success: false, error: msg || 'Failed to save or share file on device.' };
    }
  }

  // Web / Mobile Browser / Embedded Preview: always deliver the actual file, never text-only share
  try {
    const blob = isBase64
      ? base64ToBlob(content, mimeType)
      : new Blob([content], { type: mimeType });

    // Primary: standard anchor download (works on desktop, Android Chrome, and download-enabled frames)
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 15_000);
      return { success: true };
    } catch {
      // Fall through to File Web Share API if anchor download throws
    }

    if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.share) {
      const file = new File([blob], fileName, { type: mimeType });
      const navWithFiles = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (navWithFiles.canShare?.({ files: [file] })) {
        await navigator.share({ title, text: text || fileName, files: [file] });
        return { success: true };
      }
    }

    return { success: false, error: 'File download is not supported in this browser view.' };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('abort') || msg.toLowerCase().includes('cancel')) {
      return { success: true };
    }
    return {
      success: false,
      error: msg || 'File export failed.',
    };
  }
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

/**
 * Safely opens external links (WhatsApp, UPI apps, phone dialer, SMS, or external web pages)
 * cleanly across Capacitor Android/iOS builds and browsers without calling window.open.
 */
export async function openExternalNativeUrl(rawUrl: string): Promise<void> {
  const url = String(rawUrl || '').trim();
  if (!url || url === '#' || typeof window === 'undefined') return;

  const isTelOrSmsOrUpi = /^(tel:|sms:|mailto:|upi:|whatsapp:)/i.test(url);
  const isWhatsAppWeb = /^https:\/\/(?:wa\.me|api\.whatsapp\.com)\b/i.test(url);

  if (Capacitor.isNativePlatform()) {
    if (!isTelOrSmsOrUpi && !isWhatsAppWeb && /^https?:\/\//i.test(url)) {
      try {
        const { Browser } = await import('@capacitor/browser');
        await Browser.open({ url });
        return;
      } catch {
        // Fallback to anchor launch below
      }
    }
    try {
      window.location.href = url;
      return;
    } catch {
      // Fallback below
    }
  }

  try {
    const a = document.createElement('a');
    a.href = url;
    if (!isTelOrSmsOrUpi) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 300);
  } catch {
    if (isTelOrSmsOrUpi) {
      window.location.href = url;
    }
  }
}

/**
 * Resolves an internal API endpoint path safely for both web and static Capacitor APKs.
 * On native APKs without a public HTTPS NEXT_PUBLIC_APP_URL configured, returns null so callers
 * skip dead http://localhost/api/... network requests and jump straight to offline/manual UX.
 */
export function resolvePublicApiEndpoint(apiPath: string): string | null {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (!Capacitor.isNativePlatform()) {
    return normalizedPath;
  }
  const envUrl = String(process.env.NEXT_PUBLIC_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (!envUrl || envUrl.includes('MY_APP_URL')) return null;
  try {
    const parsed = new URL(envUrl);
    const host = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      host &&
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      !host.endsWith('.local')
    ) {
      return `${envUrl}${normalizedPath}`;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Shares plain text cleanly using native Capacitor Share sheet on APK/iOS or Web Share / WhatsApp fallback.
 */
export async function shareTextNatively(options: {
  title?: string;
  text: string;
  fallbackUrl?: string;
}): Promise<boolean> {
  const { title = 'Ucred', text, fallbackUrl } = options;
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title,
        text,
        dialogTitle: title,
      });
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.toLowerCase().includes('cancel')) return true;
      if (fallbackUrl) {
        await openExternalNativeUrl(fallbackUrl);
        return true;
      }
      return false;
    }
  }
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return true;
    } catch {
      // Fallback below
    }
  }
  if (fallbackUrl) {
    await openExternalNativeUrl(fallbackUrl);
    return true;
  }
  return false;
}

/**
 * Copies text to clipboard safely across modern browsers and restricted Android WebViews.
 */
export async function copyTextNatively(text: string): Promise<boolean> {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) return true;
    } catch {
      return false;
    }
  }
  return false;
}


