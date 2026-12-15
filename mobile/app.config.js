const baseConfig = require("./app.json").expo;

module.exports = () => {
  const projectId = process.env.EAS_PROJECT_ID;

  return {
    ...baseConfig,
    extra: {
      ...(baseConfig.extra || {}),
      ...(projectId ? { eas: { projectId } } : {}),
    },
  };
};
