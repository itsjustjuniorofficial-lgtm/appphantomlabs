// Adds settings that depend on where the app is built. Everything else is in app.json.
// EXPO_BASE_URL is set when building the website for GitHub Pages, which serves it
// from https://<user>.github.io/<repo>/ instead of the root of a domain.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL ?? '' },
});
