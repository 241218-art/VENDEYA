import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const baseUrl = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const vus = Number(__ENV.VUS || 1);
const holdDuration = __ENV.HOLD_DURATION || '30s';
const rampDuration = __ENV.RAMP_DURATION || '5s';
const rawToken = __ENV.API_TOKEN || '';
const token = rawToken.replace(/^Bearer\s+/i, '').trim();
const businessFlowDuration = new Trend('business_flow_duration', true);

if (!token) {
  throw new Error('Define API_TOKEN en el entorno local antes de ejecutar la prueba.');
}

if (!Number.isInteger(vus) || vus < 1 || vus > 200) {
  throw new Error('VUS debe ser un entero entre 1 y 200.');
}

export const options = {
  discardResponseBodies: true,
  stages: [
    { duration: rampDuration, target: vus },
    { duration: holdDuration, target: vus },
    { duration: rampDuration, target: 0 }
  ],
  thresholds: {
    http_req_duration: [{
      threshold: 'p(95)<=3000',
      abortOnFail: true,
      delayAbortEval: '15s'
    }],
    http_req_failed: [{
      threshold: 'rate<0.01',
      abortOnFail: true,
      delayAbortEval: '15s'
    }],
    business_flow_duration: [{
      threshold: 'p(95)<=3000',
      abortOnFail: true,
      delayAbortEval: '15s'
    }],
    checks: ['rate>0.99']
  }
};

export default function () {
  const params = {
    headers: { Authorization: `Bearer ${token}` },
    timeout: '3s',
    tags: { flow: 'admin-read-only' }
  };
  const startedAt = Date.now();

  const dashboard = http.get(`${baseUrl}/api/dashboard`, params);
  const products = http.get(`${baseUrl}/api/productos`, params);
  const inventory = http.get(`${baseUrl}/api/inventario`, params);
  const categories = http.get(`${baseUrl}/api/categorias`, params);
  const today = new Date().toISOString().slice(0, 10);
  const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const sales = http.get(`${baseUrl}/api/reportes/ventas?desde=${lastWeek}&hasta=${today}`, params);

  check(dashboard, { 'dashboard responde 200': (response) => response.status === 200 });
  check(products, { 'productos responde 200': (response) => response.status === 200 });
  check(inventory, { 'inventario responde 200': (response) => response.status === 200 });
  check(categories, { 'categorías responde 200': (response) => response.status === 200 });
  check(sales, { 'reporte de ventas responde 200': (response) => response.status === 200 });

  businessFlowDuration.add(Date.now() - startedAt);
  sleep(1);
}
