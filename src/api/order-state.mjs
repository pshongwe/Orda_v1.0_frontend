import { buildOrder, createOrder, listOrders } from './orders.mjs';

export async function loadOrders(state, endpoint, fetchImpl = fetch) {
  if (state.loading) return;
  state.loading = true;
  state.error = '';
  try {
    state.orders = await listOrders(endpoint, fetchImpl);
  } catch (error) {
    state.error = error.message || 'Unable to load orders.';
  } finally {
    state.loading = false;
  }
}

export async function submitSelection(state, endpoint, customerId, fetchImpl = fetch) {
  if (state.submitting || !state.activeProducts.length) return;
  state.submitting = true;
  state.submissionError = '';
  state.submittedOrderId = '';
  try {
    const order = buildOrder(state.activeProducts, customerId);
    const saved = await createOrder(endpoint, order, fetchImpl);
    state.submittedOrderId = saved.order_id;
    for (const product of state.products) {
      product.active = false;
      product.quantity = 1;
    }
  } catch (error) {
    // A transport or response error does not prove the server didn't save it.
    state.submissionError = (error.message || 'Order could not be confirmed.')
      + ' Check Orders before retrying. Your selection has been kept.';
  } finally {
    state.submitting = false;
  }
}
