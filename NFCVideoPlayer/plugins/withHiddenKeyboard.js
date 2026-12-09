/**
 * Keeps the on-screen keyboard hidden when the app opens or comes back to the
 * front. The card reader's hidden text field holds focus all the time, and
 * Android would otherwise pop the keyboard up for it on launch. Admin text
 * fields still open the keyboard when tapped.
 */
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = function withHiddenKeyboard(config) {
  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    const current = activity.$['android:windowSoftInputMode'] ?? 'adjustResize';
    const adjust = current
      .split('|')
      .filter((part) => !part.startsWith('state'))
      .join('|');
    activity.$['android:windowSoftInputMode'] = ['stateAlwaysHidden', adjust]
      .filter(Boolean)
      .join('|');
    return cfg;
  });
};
