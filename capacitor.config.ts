import type { CapacitorConfig } from '@capacitor/cli';
import { KeyboardResize } from '@capacitor/keyboard';

const config: CapacitorConfig = {
  appId: 'com.ucred.app',
  appName: 'Ucred',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: '#0A0A0A',
      style: 'DARK',
    },
    Keyboard: {
      resize: KeyboardResize.None,
    },
  },
};

export default config;
