import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'yeongcha-gaemi', // 콘솔 appName과 같아야 업로드돼요
  webView: {},
  navigationBar: { withBackButton: true, withHomeButton: true, withTitle: false, theme: 'light' },
  permissions: [],
  webBundleDir: 'dist',
});
