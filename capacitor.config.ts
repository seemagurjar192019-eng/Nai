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
      google: {
        webClientId: '888412820160-05ul6etd3rvjq98oaff2vk58p2bclusk.apps.googleusercontent.com',
      },
    },
  },
};

export default config;
