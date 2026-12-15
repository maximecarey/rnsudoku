module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_PAGES_BASE_PATH;
  if (!baseUrl) return config;

  return {
    ...config,
    experiments: { ...config.experiments, baseUrl },
  };
};
