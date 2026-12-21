function resolveOrdersEndpoint(env) {
  if (env.VUE_APP_ORDERS_API?.trim()) {
    return env.VUE_APP_ORDERS_API.trim();
  }
  if (env.ENV === 'prod' || env.ENV === 'dev') {
    return `https://orda-v10-backend-${env.ENV}.onrender.com/api/v1/orders`;
  }
  // Vue CLI's development proxy serves this path without cross-origin requests.
  return '/api/v1/orders';
}

module.exports = { resolveOrdersEndpoint };
