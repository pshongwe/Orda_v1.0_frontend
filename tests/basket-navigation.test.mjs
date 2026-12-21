import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compile, createRenderer, h, nextTick } from 'vue';
import { createRouter, createMemoryHistory } from 'vue-router';
import { submitSelection } from '../src/api/order-state.mjs';

// Minimal in-memory renderer: exercises the actual Vue Router and KeepAlive
// lifecycle without a browser or a new DOM dependency.
function element(type, text = '') {
  return { type, text, children: [], parent: null };
}

function remove(node) {
  if (!node.parent) return;
  const children = node.parent.children;
  children.splice(children.indexOf(node), 1);
  node.parent = null;
}

const renderer = createRenderer({
  createElement: element,
  createText: text => element('#text', text),
  createComment: text => element('#comment', text),
  insert(node, parent, anchor = null) {
    remove(node);
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    parent.children.splice(index < 0 ? parent.children.length : index, 0, node);
    node.parent = parent;
  },
  remove,
  setText(node, text) { node.text = text; },
  setElementText(node, text) {
    for (const child of node.children) child.parent = null;
    node.children = [];
    node.text = text;
  },
  parentNode: node => node.parent,
  nextSibling(node) {
    return node.parent?.children[node.parent.children.indexOf(node) + 1] || null;
  },
  patchProp() {}
});

test('failed basket and pending submission survive Orders navigation; Orders remounts', async () => {
  const appSource = await readFile(new URL('../src/App.vue', import.meta.url), 'utf8');
  const viewSource = await readFile(new URL('../src/views/RestaurantView.vue', import.meta.url), 'utf8');
  const restaurantName = viewSource.match(/name:\s*['"]([^'"]+)['"]/)[1];
  let restaurant;
  let restaurantMounts = 0;
  let ordersMounts = 0;
  const Restaurant = {
    data: () => ({
      products: [{ item_id: '101', name: 'Tea', price: 1.99, active: true, quantity: 3 }],
      submitting: false,
      submissionError: '',
      submittedOrderId: ''
    }),
    computed: {
      activeProducts() { return this.products.filter(p => p.active); }
    },
    mounted() { restaurant = this; restaurantMounts++; },
    render() { return h('div', this.submissionError); }
  };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => h('div') } },
      { path: '/about', component: { render: () => h('div') } },
      { path: '/restaurant', component: { name: restaurantName, render: () => h(Restaurant) } },
      { path: '/orders', component: {
        mounted() { ordersMounts++; },
        render: () => h('div', 'Orders')
      } }
    ]
  });
  const template = appSource.match(/<template>([\s\S]*?)<\/template>/)[1];
  const app = renderer.createApp({ render: compile(template) });
  app.use(router);
  const navigate = async path => {
    await router.push(path);
    await nextTick();
  };
  await navigate('/restaurant');
  app.mount(element('root'));
  await nextTick();
  try {
    const first = restaurant;
    await submitSelection(restaurant, '/api/v1/orders', 'c1', async () => ({ ok: false, status: 503 }));
    await navigate('/orders');
    await navigate('/restaurant');
    assert.equal(restaurantMounts, 1, 'restaurant must not remount');
    assert.equal(restaurant, first);
    assert.equal(restaurant.products[0].quantity, 3);
    assert.equal(restaurant.products[0].active, true);
    assert.match(restaurant.submissionError, /Check Orders before retrying/);

    let finish;
    let requests = 0;
    const send = () => { requests++; return new Promise(resolve => { finish = resolve; }); };
    const pending = submitSelection(restaurant, '/api/v1/orders', 'c1', send);
    await navigate('/orders');
    await navigate('/restaurant');
    assert.equal(ordersMounts, 2, 'Orders must remount and fetch fresh data');
    assert.equal(restaurant.submitting, true);
    await submitSelection(restaurant, '/api/v1/orders', 'c1', send);
    assert.equal(requests, 1);
    await navigate('/orders');
    finish({ ok: true, json: async () => ({ order_id: 'confirmed-1' }) });
    await pending;
    await navigate('/restaurant');
    assert.equal(restaurant.submittedOrderId, 'confirmed-1');
    assert.equal(restaurant.products[0].active, false);
    assert.equal(restaurant.products[0].quantity, 1);
  } finally {
    app.unmount();
  }
});
