export class OrdersApiError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'OrdersApiError';
    this.status = status;
  }
}

async function requestJson(endpoint, options, fetchImpl) {
  if (!endpoint || typeof endpoint !== 'string') {
    throw new OrdersApiError('The orders API endpoint is not configured.');
  }
  let response;
  try {
    response = await fetchImpl(endpoint, options);
  } catch {
    throw new OrdersApiError('Could not reach the orders API.');
  }
  if (!response.ok) {
    throw new OrdersApiError(`The orders API returned HTTP ${response.status}.`, response.status);
  }
  try {
    return await response.json();
  } catch {
    throw new OrdersApiError('The orders API did not return valid JSON.');
  }
}

export async function listOrders(endpoint, fetchImpl = fetch) {
  const data = await requestJson(endpoint, { method: 'GET' }, fetchImpl);
  if (!Array.isArray(data)) {
    throw new OrdersApiError('The orders API returned an unexpected list response.');
  }
  return data;
}

export async function createOrder(endpoint, order, fetchImpl = fetch) {
  const data = await requestJson(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order)
  }, fetchImpl);
  if (!data || typeof data.order_id !== 'string' || !data.order_id.trim()) {
    throw new OrdersApiError('The API did not return an order ID.');
  }
  return data;
}

export function orderTotal(products) {
  // The demo menu prices are in dollars and cents. Sum integer cents.
  return products.reduce((sum, product) =>
    sum + Math.round(product.price * 100) * product.quantity, 0) / 100;
}

export function buildOrder(products, customerId, date = new Date()) {
  if (!products.length) {
    throw new OrdersApiError('Select at least one item.');
  }
  if (products.some(p => !Number.isInteger(p.quantity) || p.quantity < 1 ||
    !Number.isFinite(p.price) || p.price < 0)) {
    throw new OrdersApiError('Order contains an invalid quantity or price.');
  }
  return {
    customer_id: customerId,
    items: products.map(({ item_id, name, quantity, price }) => ({
      item_id, name, quantity, price
    })),
    total: orderTotal(products),
    date: date.toISOString(),
    status: 'pending'
  };
}
