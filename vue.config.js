const { defineConfig } = require('@vue/cli-service');
const { resolveOrdersEndpoint } = require('./config/orders-api.cjs');

// Vue CLI injects VUE_APP_* variables into the browser bundle.
process.env.VUE_APP_ORDERS_API = resolveOrdersEndpoint(process.env);

module.exports = defineConfig({
  devServer: {
    client: {
      progress: true,
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      }
    }
  },
  transpileDependencies: true
});
