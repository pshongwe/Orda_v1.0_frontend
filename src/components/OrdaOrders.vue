<template>
  <div id="app">
    <p v-if="loading" role="status">Loading orders…</p>
    <div v-else-if="error" role="alert">
      <p>{{ error }}</p>
      <button type="button" @click="fetchOrders">Retry</button>
    </div>
    <p v-else-if="orders.length === 0">No orders yet.</p>
    <table v-else>
      <thead>
        <tr>
          <th>Order ID</th>
          <th>Customer ID</th>
          <th>Items</th>
          <th>Total</th>
          <th>Date</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in orders" :key="order.order_id">
          <td>{{ order.order_id }}</td>
          <td>{{ order.customer_id }}</td>
          <td>
            <ul>
              <li v-for="(item, index) in order.items" :key="index">
                {{ item.quantity }} x {{ item.name }} at ${{ item.price }}
              </li>
            </ul>
          </td>
          <td>${{ order.total }}</td>
          <td>{{ order.date }}</td>
          <td>{{ order.status }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script>
import { loadOrders } from '../api/order-state.mjs';

export default {
  name: 'OrdaOrders',
  data() {
    return {
      orders: [],
      loading: false,
      error: ''
    };
  },
  methods: {
    fetchOrders() {
      return loadOrders(this, process.env.VUE_APP_ORDERS_API);
    }
  },
  mounted() {
    this.fetchOrders();
  }
}
</script>

<style scoped>
table {
  margin-left: auto;
  margin-right: auto;
  width: 80%;
  border-collapse: collapse;
}

thead {
  background-color: #f4f4f4;
}

th, td {
  padding: 8px;
  text-align: left;
  border-bottom: 1px solid #ddd;
}

tr:hover {
  background-color: #f5f5f5;
}

th {
  height: 50px;
}
</style>