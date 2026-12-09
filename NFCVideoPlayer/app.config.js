/**
 * Two build flavours from one codebase (see eas.json):
 *  - test  (default): plain app for interactive testing, e.g. on the Tab A8.
 *  - kiosk (KIOSK_MODE=1): adds start-on-power-up / lock task mode via
 *    plugins/withKioskMode.js, for a dedicated tablet made device owner.
 * app.json stays the base config; this only adds to it.
 */
module.exports = ({ config }) => {
  const kiosk = process.env.KIOSK_MODE === '1';
  return {
    ...config,
    plugins: kiosk ? [...(config.plugins ?? []), './plugins/withKioskMode'] : config.plugins,
    extra: { ...config.extra, buildFlavor: kiosk ? 'kiosk' : 'test' },
  };
};
