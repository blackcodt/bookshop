import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mxdigitalgroup.beatspree.book',
  appName: 'Skyline Records Book',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
