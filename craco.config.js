const path = require('path');

const portfolioNodeModules = path.resolve(__dirname, 'node_modules');
const notebookRendererSrc = path.resolve(__dirname, '../notebook-renderer/src');

module.exports = {
  webpack: {
    alias: {
      'notebook-renderer': notebookRendererSrc,
      // Single React instance for the host app + library (avoids invalid hook call).
      react: path.join(portfolioNodeModules, 'react'),
      'react-dom': path.join(portfolioNodeModules, 'react-dom'),
    },
    configure: (webpackConfig) => {
      const scopePluginIndex = webpackConfig.resolve.plugins.findIndex(
        ({ constructor }) => constructor && constructor.name === 'ModuleScopePlugin',
      );
      if (scopePluginIndex >= 0) {
        webpackConfig.resolve.plugins.splice(scopePluginIndex, 1);
      }

      const { oneOf } = webpackConfig.module.rules.find((rule) => rule.oneOf);
      const babelRule = oneOf.find(
        (rule) => rule.loader && rule.loader.includes('babel-loader') && rule.include,
      );
      if (babelRule) {
        babelRule.include = [babelRule.include, notebookRendererSrc];
      }

      return webpackConfig;
    },
  },
};
