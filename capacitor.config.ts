import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ucred.app',
  appName: 'Ucred',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SocialLogin: {
      // Configuration for @capgo/capacitor-social-login
    },
  },
};

export default config;
