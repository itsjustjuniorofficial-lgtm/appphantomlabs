// Adds settings that depend on where the app is built. Everything else is in app.json.
// EXPO_BASE_URL is set when building the website for GitHub Pages: "/<repo>" when it's
// served from https://<user>.github.io/<repo>/, or empty with a custom domain.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL ?? '' },
});
