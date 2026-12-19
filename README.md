# frontend 

## Project setup
```
npm install
```

### Compiles and hot-reloads for development
```
npm run serve
```

### Compiles and minifies for production
```
npm run build
```

### Lints and fixes files
```
npm run lint
```

### Customize configuration
See [Configuration Reference](https://cli.vuejs.org/config/).

## Orders API configuration

Start the backend on port 5000 and use `npm run serve` for local development. The frontend sends requests to `/api/v1/orders` via the development proxy.

For a separately hosted frontend, set `VUE_APP_ORDERS_API` to the full backend orders endpoint before building, for example:

```sh
VUE_APP_ORDERS_API=https://your-backend.example/api/v1/orders npm run build
```

The existing `ENV=dev` and `ENV=prod` deployment aliases remain supported; an explicit orders endpoint takes priority. A production build without either setting requires a same-origin API proxy.

Use Node 22 and run `npm test` to exercise the order-client contract without a live database. The demo menu and fixed demo customer are retained; catalog/customer integration is a separate feature.
