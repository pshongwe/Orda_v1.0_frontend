import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { buildOrder, createOrder, listOrders, orderTotal } from '../src/api/orders.mjs';
import config from '../config/orders-api.cjs';

const { resolveOrdersEndpoint } = config;
const products = [
  { item_id: '101', name: 'Tea', price: 1.99, quantity: 3 },
  { item_id: '102', name: 'Fries', price: 2.99, quantity: 2 }
];

test('orders endpoint supports local proxy and existing deployment aliases', () => {
  assert.equal(resolveOrdersEndpoint({}), '/api/v1/orders');
  assert.equal(resolveOrdersEndpoint({ ENV: 'prod' }), 'https://orda-v10-backend-prod.onrender.com/api/v1/orders');
  assert.equal(resolveOrdersEndpoint({ ENV: 'dev', VUE_APP_ORDERS_API: 'https://example.test/api/v1/orders' }),
    'https://example.test/api/v1/orders');
});

test('builds the backend order shape with accurate cents', () => {
  assert.equal(orderTotal(products), 11.95);
  const order = buildOrder(products, 'c1', new Date('2026-12-19T10:00:00Z'));
  assert.deepEqual(order, {
    customer_id: 'c1', items: products, total: 11.95,
    date: '2026-12-19T10:00:00.000Z', status: 'pending'
  });
  assert.throws(() => buildOrder([], 'c1'), /Select at least one/);
  assert.throws(() => buildOrder([{ ...products[0], quantity: 0 }], 'c1'), /invalid quantity/);
});

test('POST errors cannot be interpreted as successful orders', async () => {
  for (const status of [400, 500]) {
    await assert.rejects(createOrder('/api/v1/orders', {}, async () => ({
      ok: false, status, json: async () => ({ message: 'failed' })
    })), error => error.status === status);
  }
});

test('invalid or missing confirmation does not clear an order as successful', async () => {
  await assert.rejects(createOrder('/api/v1/orders', {}, async () => ({
    ok: true, status: 201, json: async () => ({ message: 'unconfirmed' })
  })), /did not return an order ID/);
  await assert.rejects(createOrder('/api/v1/orders', {}, async () => ({
    ok: true, status: 201, json: async () => { throw new SyntaxError('bad JSON'); }
  })), /valid JSON/);
  await assert.rejects(createOrder('/api/v1/orders', {}, async () => { throw new Error('offline'); }), /reach the orders API/);
});

test('list distinguishes empty results, HTTP errors and malformed data', async () => {
  assert.deepEqual(await listOrders('/api/v1/orders', async () => ({ ok: true, json: async () => [] })), []);
  await assert.rejects(listOrders('/api/v1/orders', async () => ({ ok: false, status: 503 })), /HTTP 503/);
  await assert.rejects(listOrders('/api/v1/orders', async () => ({ ok: true, json: async () => ({ orders: [] }) })), /unexpected list response/);
});

test('HTTP contract: POST a versioned order and GET the saved order', async t => {
  const received = [];
  const server = createServer(async (req, res) => {
    if (req.url !== '/api/v1/orders') {
      res.writeHead(404).end();
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'POST') {
      assert.equal(req.headers['content-type'], 'application/json');
      let body = '';
      for await (const chunk of req) body += chunk;
      const order = { ...JSON.parse(body), order_id: 'order-1' };
      received.push(order);
      res.writeHead(201).end(JSON.stringify(order));
    } else {
      res.writeHead(200).end(JSON.stringify(received));
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/orders`;
  const order = buildOrder(products, 'c1');
  assert.equal((await createOrder(url, order)).order_id, 'order-1');
  assert.deepEqual(await listOrders(url), [{ ...order, order_id: 'order-1' }]);
});
