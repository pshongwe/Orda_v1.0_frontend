import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOrders, submitSelection } from '../src/api/order-state.mjs';

function selection() {
  return {
    products: [{ item_id: '101', name: 'Tea', price: 1.99, quantity: 2, active: true }],
    get activeProducts() { return this.products.filter(p => p.active); },
    submitting: false,
    submissionError: '',
    submittedOrderId: ''
  };
}

test('pending submission rejects duplicate clicks and confirmed order clears basket', async () => {
  const state = selection();
  let calls = 0;
  let finish;
  const fetchImpl = () => {
    calls++;
    return new Promise(resolve => { finish = resolve; });
  };
  const pending = submitSelection(state, '/api/v1/orders', 'c1', fetchImpl);
  assert.equal(state.submitting, true);
  await submitSelection(state, '/api/v1/orders', 'c1', fetchImpl);
  assert.equal(calls, 1);
  assert.equal(state.products[0].quantity, 2);
  finish({ ok: true, json: async () => ({ order_id: 'created-123' }) });
  await pending;
  assert.equal(state.submitting, false);
  assert.equal(state.submittedOrderId, 'created-123');
  assert.equal(state.products[0].active, false);
  assert.equal(state.products[0].quantity, 1);
});

test('failed and unconfirmed requests preserve basket and show actionable error', async () => {
  for (const response of [
    { ok: false, status: 500 },
    { ok: true, json: async () => ({ message: 'unknown response' }) }
  ]) {
    const state = selection();
    await submitSelection(state, '/api/v1/orders', 'c1', async () => response);
    assert.equal(state.submitting, false);
    assert.equal(state.submittedOrderId, '');
    assert.equal(state.products[0].active, true);
    assert.equal(state.products[0].quantity, 2);
    assert.match(state.submissionError, /Check Orders before retrying/);
  }
});

test('empty selection does not issue a request', async () => {
  const state = selection();
  state.products[0].active = false;
  await submitSelection(state, '/api/v1/orders', 'c1', async () => {
    assert.fail('unexpected request');
  });
  assert.equal(state.submitting, false);
});

test('list loading, error and retry states remain distinct', async () => {
  const state = { orders: [], loading: false, error: '' };
  let finish;
  const pending = loadOrders(state, '/api/v1/orders', () => new Promise(resolve => {
    finish = resolve;
  }));
  assert.equal(state.loading, true);
  finish({ ok: false, status: 503 });
  await pending;
  assert.equal(state.loading, false);
  assert.match(state.error, /HTTP 503/);
  await loadOrders(state, '/api/v1/orders', async () => ({ ok: true, json: async () => [] }));
  assert.equal(state.error, '');
  assert.deepEqual(state.orders, []);
});
