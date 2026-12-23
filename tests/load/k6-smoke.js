import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
const failures = new Rate('devboard_failed_checks');
const responseTime = new Trend('devboard_response_time');
const BASE_URL = (__ENV.BASE_URL || 'https://devboard.careerosai.site').replace(/\/$/, '');
export const options = {
  scenarios: { smoke: { executor: 'ramping-vus', startVUs: 1,
    stages: [{ duration: '30s', target: 2 }, { duration: '1m', target: 2 }, { duration: '15s', target: 0 }] } },
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<1000'], devboard_failed_checks: ['rate<0.01'] },
};
export default function () {
  const res = http.get(BASE_URL, { tags: { service: 'frontend', route: '/' } });
  const ok = check(res, { 'frontend returns 2xx/3xx': r => r.status >= 200 && r.status < 400, 'response under 1s': r => r.timings.duration < 1000 });
  failures.add(!ok); responseTime.add(res.timings.duration); sleep(1);
}
