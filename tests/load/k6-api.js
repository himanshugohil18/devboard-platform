import http from 'k6/http';
import { check, sleep } from 'k6';

// Override with: BASE_URL=https://devboard.careerosai.site k6 run tests/load/k6-api.js
const BASE_URL = (__ENV.BASE_URL || 'https://devboard.careerosai.site').replace(/\/$/, '');
const PROJECT_ID = __ENV.PROJECT_ID || '1';
const SEARCH_QUERY = encodeURIComponent(__ENV.SEARCH_QUERY || 'dashboard');

export const options = {
  stages: [
    { duration: '30s', target: 2 },
    { duration: '1m', target: 5 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const url = `${BASE_URL}/api/search?project_id=${PROJECT_ID}&q=${SEARCH_QUERY}`;
  const response = http.get(url, {
    headers: { Accept: 'application/json' },
    tags: { name: 'GET /api/search', endpoint: 'search' },
  });

  check(response, {
    'search API returns HTTP 200': (r) => r.status === 200,
    'search API returns JSON': (r) =>
      (r.headers['Content-Type'] || '').includes('application/json'),
    'search API response has results array': (r) => {
      try {
        return Array.isArray(r.json('results'));
      } catch (_) {
        return false;
      }
    },
  });

  sleep(1);
}
