import http from 'k6/http';
import { check, sleep } from 'k6';
const BASE_URL = (__ENV.BASE_URL || 'https://devboard.careerosai.site').replace(/\/$/, '');
export const options = {
  scenarios: { controlled_ramp: { executor: 'ramping-vus', startVUs: 1,
    stages: [{ duration: '1m', target: 5 }, { duration: '2m', target: 10 }, { duration: '2m', target: 20 }, { duration: '1m', target: 0 }] } },
  thresholds: { http_req_failed: ['rate<0.02'], http_req_duration: ['p(95)<1500', 'p(99)<3000'] },
};
export default function () {
  const res = http.get(BASE_URL, { tags: { service: 'frontend', route: '/' } });
  check(res, { 'frontend responds successfully': r => r.status >= 200 && r.status < 400 });
  sleep(1);
}
