# Known gaps and follow-up checklist

These items were visible in the supplied dashboard/Prometheus evidence or follow from comparing the checked-in configuration with the observed metric names. They are not marked complete.

## Prometheus / Grafana

- [ ] Fix `devboard:latency:p95_5m`: the rule references `traces_span_metrics_duration_seconds_bucket`, while the Collector exports `traces_span_metrics_duration_milliseconds_bucket`.
- [ ] Confirm dashboard P95 unit conversion (milliseconds vs seconds).
- [ ] Correct availability/error SLI handling for `STATUS_CODE_UNSET`.
- [ ] Exclude `/health` probe traffic from user-facing request SLI.
- [ ] Make no-traffic/no-series states display N/A rather than a misleading 100%.
- [ ] Configure k6 Prometheus remote write; the supplied screenshots show empty `k6_*` queries.
- [ ] Validate all RED/Golden Signals panels with a fresh tagged test.

## Logs and traces

- [ ] Verify fresh logs are queryable in Loki for a known application pod and time window.
- [ ] Verify Elasticsearch index `devboard-logs-*` exists and receives fresh Fluent Bit records.
- [ ] Verify a known API trace can be found in Tempo and correlated with its application logs.
- [ ] Confirm Collector exporter success/queue/retry/drop metrics during load.

## Reliability and capacity

- [ ] Run a longer soak test in an approved test window.
- [ ] Add coverage for write endpoints, AI service, and representative frontend journeys.
- [ ] Record P99 for fixed-arrival-rate tests.
- [ ] Capture node/pod CPU, memory, throttling, restarts, HPA/replica counts, and PostgreSQL connection/latency metrics during the same test window.
- [ ] Increase Prometheus retention or add durable long-term storage before reporting monthly SLOs.

## Interpretation notes

- A k6 result with 0% failed requests is not equivalent to a complete service availability SLO.
- `STATUS_CODE_UNSET` is not proof of success.
- The Grafana application request-rate graph is derived from server spans and should not be assumed to equal k6's offered request rate without matching labels, route filters, and time windows.
- Existing configuration and running pods do not independently prove successful log delivery to Loki or Elasticsearch.
