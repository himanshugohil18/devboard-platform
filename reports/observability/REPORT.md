# DevBoard — Observability, Logging, Monitoring & Performance Report

**Project:** DevBoard  
**Repository:** `himanshugohil18/devboard-platform`  
**Branch:** `mega-project`  
**Application:** `https://devboard.careerosai.site`  
**AWS region:** `us-west-2` (Oregon)  
**Kubernetes:** Amazon EKS cluster `devboard`, Kubernetes 1.34  
**Reporting window:** 23–24 December 2026  
**Report status:** Evidence-backed engineering snapshot; open observability gaps are listed separately.

---

## 1. Executive summary

During the reporting window, the DevBoard platform was exercised with smoke, load, stress, and fixed-arrival-rate API tests. The strongest supplied result is the five-minute 200 RPS test against the read-only search endpoint:

- 59,999 completed requests against a 60,000-request target.
- 200.00 iterations/second configured and displayed by k6.
- 0% failed requests in the k6 summary.
- 408.38 ms average HTTP latency.
- 565.83 ms P95 HTTP latency.
- 252 peak VUs shown by the k6 run.
- No interrupted iterations.

A separate 50 RPS, five-minute run completed 15,000 requests with 0% failures, 334.88 ms average latency and 491.16 ms P95.

The tests are encouraging for this specific API and time window. They do not establish maximum capacity, multi-hour reliability, or an organization-wide availability SLO. Several Grafana panels were still showing `No data`; those are tracked in [KNOWN-GAPS.md](KNOWN-GAPS.md), not hidden behind a blanket “observability complete” claim.

## 2. Scope and tested endpoint

The API load tests used the live application domain and the read-only search route:

```http
GET /api/search?project_id=1&q=dashboard
Host: devboard.careerosai.site
```

The k6 checks validated:
- HTTP status 200.
- JSON response parsing.
- A `results` array in the response.

The tests did not exercise write-heavy task creation, authentication flows, AI inference, PostgreSQL write contention, or every frontend user journey. Results must be interpreted within that scope.

## 3. Test methodology and measured results

### 3.1 Historical VU-based runs (23 December work)

Previously recorded k6 results:

| Profile | Completed requests | P95 | P99 | Failed |
|---|---:|---:|---:|---:|
| 10 VUs | 1,321 | 394.07 ms | 823.14 ms | 0% |
| 20 VUs | 2,569 | 369.81 ms | 460.32 ms | 0% |

These were VU-based load/stress runs. Their arrival rates were not recorded in the available summary, so they are not compared as fixed RPS tests.

A separate smoke run was recorded as 132 requests, P95 414.31 ms, 0% failures, and 264/264 checks passed. Its exact run timestamp/profile was not preserved in the available evidence.

### 3.2 Fixed-arrival-rate API tests (24 December)

| Metric | 50 RPS run | 200 RPS run |
|---|---:|---:|
| Configured arrival rate | 50 iterations/s | 200 iterations/s |
| Duration | 5 minutes | 5 minutes |
| Target requests | 15,000 | 60,000 |
| Completed requests | 15,000 | 59,999 |
| Actual k6 HTTP throughput | 52.42 req/s | 200 req/s |
| Average latency | 334.88 ms | 408.38 ms |
| P95 latency | 491.16 ms | 565.83 ms |
| P99 latency | Not captured in shown summary | Not captured in generated summary |
| Failed request rate | 0.00% | 0.00% |
| Checks | 30,000/30,000 passed | API checks passed; detailed check total not in saved summary |
| Interrupted iterations | 1 dropped iteration reported | 0 |

**Interpretation:** Moving from 50 to 200 RPS increased average latency by approximately 22% and P95 by approximately 15%, while the supplied k6 summaries continued to report zero failed requests. The 50 RPS output showed one dropped iteration; the 200 RPS output showed 59,999 of 60,000 expected iterations completed. This small shortfall is recorded rather than rounded away.

### 3.3 Test thresholds

The controlled 50 RPS script used:
- Failure rate below 1%.
- P95 below 1.5 seconds.
- Five-minute fixed arrival rate.

The 200 RPS script used the same failure and P95 abort thresholds and configured 250 pre-allocated VUs with a 350 VU maximum. The observed maximum was 252 VUs.

### 3.4 Limitations

- This is a short-duration test, not a soak test.
- The test originates from one k6 load generator; generator capacity/network can affect results.
- Only the search API endpoint was targeted.
- P99 for the 200 RPS run was not included in the saved summary.
- No independent external synthetic-monitoring report was attached.
- Zero k6 failures do not prove zero application errors for all traffic paths.

## 4. Platform and infrastructure context

The EKS environment recorded for this project:

- Cluster: `devboard`
- Region: `us-west-2`
- Kubernetes: 1.34
- Four worker nodes were present in the recorded setup: three `t3.large` nodes and one `r7i.large` node reserved for observability workloads.
- The observability node was labelled `workload=observability` and tainted `dedicated=observability:NoSchedule`.
- The application namespace is `devboard-helm`.
- Observability components run in namespace `observability`; the ECK logging stack uses `elastic-logs`.

This is the recorded environment context, not a claim that node sizing was independently re-measured during each k6 run.

## 5. Observability architecture

### 5.1 Metrics and dashboards

Prometheus Operator, Prometheus, kube-state-metrics, and node-exporter provide infrastructure and Kubernetes metrics. Grafana is the visualization layer.

Configured Prometheus settings include:
- Scrape interval: 30 seconds.
- Evaluation interval: 30 seconds.
- Retention: 24 hours.
- Remote-write receiver enabled.
- Persistent storage configured with a 10 GiB gp3 PVC.

The 24-hour retention is suitable for short troubleshooting windows, not durable monthly SLO reporting.

### 5.2 OpenTelemetry traces and metrics

The OpenTelemetry Collector Agent is deployed as a DaemonSet and collects Kubernetes/container logs and host metrics, enriching telemetry with Kubernetes metadata before forwarding it to the gateway.

The OpenTelemetry Collector Gateway is deployed as a Deployment. Its configured pipelines include:
- OTLP traces to Tempo.
- Span-metrics connector to derive request counts and latency histograms.
- OTLP metrics and span metrics to Prometheus remote write.
- OTLP logs to Loki.

The span-metrics connector uses explicit latency buckets:
`10ms, 50ms, 100ms, 250ms, 500ms, 1s, 2s, 5s, 10s, 30s, 60s`.

Dimensions include HTTP route, HTTP method, and Kubernetes namespace. The exported histogram metric uses **milliseconds** in its name: `traces_span_metrics_duration_milliseconds_bucket`.

### 5.3 Tracing backend

Tempo is configured with OTLP gRPC ingestion, persistent gp3 storage, and 48-hour trace retention. The metrics generator is disabled in the checked-in values; span metrics are generated by the Collector connector instead.

### 5.4 Logging

Two log paths are configured:

1. **OpenTelemetry path:** Collector Agent log collection forwards to the Gateway; the Gateway's logs pipeline exports OTLP logs to Loki.
2. **Fluent Bit / Elasticsearch path:** Fluent Bit tails Kubernetes container logs, parses CRI records, enriches them with Kubernetes metadata, and forwards them over TLS to the ECK Elasticsearch service using the `devboard-logs` index prefix.

Fluent Bit configuration has TLS verification enabled and obtains the Elasticsearch password through the `ES_PASSWORD` environment variable. No secret values are included in this report.

Fluent Bit was previously observed as a 4/4 DaemonSet. However, the existence of the configuration and running pods does not by itself prove that the expected Elasticsearch index contains fresh records. Index-level delivery verification remains an explicit follow-up.

### 5.5 Grafana dashboards

Dashboards present in the repository include:
- DevBoard — Golden Signals & SLO.
- DevBoard — Traffic Spike & Reliability.
- DevBoard AI — RED.
- Ollama Health.

The supplied screenshots show node CPU, node memory, pod CPU, pod memory, pod restarts, and application request-rate activity. Several request latency, availability, error-rate, and k6-specific panels showed `No data` at the time of capture.

## 6. Observed telemetry during the 200 RPS test

The supplied Prometheus screenshots show activity in:
- `traces_span_metrics_calls_total`
- `traces_span_metrics_duration_milliseconds_bucket`
- `traces_span_metrics_duration_milliseconds_count`
- `traces_span_metrics_duration_milliseconds_sum`
- `http_server_active_requests`

The screenshots also show backend server spans with route labels including `/search`, `/health`, `/tasks`, and `/projects`. The application's incoming route appears as `/search` in span metrics even though the public request path is `/api/search`, likely reflecting the route as observed inside the backend router.

A visible span-metrics query showed many `STATUS_CODE_UNSET` spans. This means the error/availability calculation based only on `STATUS_CODE_ERROR` must not be treated as a definitive success-rate measurement until status-code instrumentation is validated. The report therefore uses k6's own failure result for the test's 0% failure statement.

## 7. Recording rules and SLO status

The checked-in SLO rule file defines:
- `devboard:requests:rate5m`
- `devboard:errors:rate5m`
- `devboard:availability:ratio5m`
- `devboard:latency:p95_5m`

The checked-in P95 expression currently references `traces_span_metrics_duration_seconds_bucket`, while the Collector configuration exports `traces_span_metrics_duration_milliseconds_bucket`. This unit/name mismatch explains why the application P95 panel can return no data. It must be corrected and validated before claiming the application P95 SLI is operational.

The current recording rules also need review to:
- Exclude `/health` probe traffic from user-facing SLI calculations.
- Define which span kinds count as server requests.
- Treat `STATUS_CODE_UNSET` deliberately rather than silently counting it as success.
- Avoid displaying a false 100% availability when there are no observations.
- Align the 500 ms P95 alert threshold with the histogram's milliseconds unit.

Prometheus currently retains 24 hours of data; no monthly availability or long-window SLO claim is made in this report.

## 8. Screenshot evidence

Screenshots supplied in the conversation were reviewed. A compact evidence montage was prepared locally, but binary image upload to this repository was not completed with the available GitHub file-write path. The screenshots include:
- k6 50 RPS run summary.
- k6 200 RPS run summary.
- Golden Signals dashboard view.
- Traffic Spike & Reliability dashboard view.
- Prometheus span-metrics and histogram query views.

See [KNOWN-GAPS.md](KNOWN-GAPS.md) for the outstanding observability work. The image files still need to be added under this report folder's `evidence/` directory to make them browsable directly in GitHub.

## 9. Recommendations and next actions

1. Fix the P95 recording rule to use the milliseconds histogram and convert to seconds only if the dashboard unit requires it.
2. Correct SLI calculations to exclude health probes and handle unset span status safely.
3. Configure k6 Prometheus remote write for future runs so VUs, request rate, P95, P99, and failed-request metrics appear in Grafana.
4. Validate Elasticsearch index `devboard-logs-*` and Loki log ingestion with fresh timestamps.
5. Validate trace search in Tempo for a known API request and correlate trace IDs with logs.
6. Add a repeatable, documented test runner with unique `testid` tags and exported JSON summaries.
7. Consider increasing Prometheus retention and using durable long-term metrics storage before reporting monthly SLOs.
8. Run a longer soak test and test additional endpoints in a controlled environment before making capacity claims.

## 10. Conclusion

The available evidence demonstrates that the DevBoard search API completed a five-minute 200 RPS k6 run with 59,999 completed requests, zero reported request failures, and 565.83 ms P95 latency. The infrastructure and telemetry stack is substantially configured, but several Grafana SLI and k6 panels were not yet populated correctly. This report intentionally separates successful load-test evidence from the remaining monitoring and logging validation tasks.
