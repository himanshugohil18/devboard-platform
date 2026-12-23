# DevBoard Observability, SLI, SLO and Load Testing

## Existing stack reused
- Prometheus Operator, Prometheus, kube-state-metrics and node-exporter.
- Grafana for dashboards and exploration.
- OpenTelemetry Collector agent and gateway for OTLP, Kubernetes enrichment and spanmetrics.
- Tempo for distributed traces.
- Fluent Bit to Elasticsearch; existing Loki pipeline remains available.

## Signals
- Metrics: node-exporter, kube-state-metrics, Collector and spanmetrics.
- Traces: Go backend and Python AI service send OTLP to the Collector gateway; spanmetrics derives RED metrics.
- Logs: Fluent Bit ships container logs to Elasticsearch. Collector pipelines can also send OTLP logs to Loki.

## SLI / SLO / SLA
- SLI: measured successful-request ratio and p95 latency from spanmetrics.
- Initial operational SLO target: 99.5% successful requests over a rolling one-hour evaluation window; p95 latency target 500ms.
- SLA: this repository does not declare a customer/legal SLA. An SLA needs an agreed measurement window, exclusions, service credits/remedies and an owner-approved contract.
- At 99.5% availability, the error budget is 0.5% of eligible requests. Prometheus currently retains 24h, so do not claim a 30-day SLO from this data.

## Load testing
Run a low-impact smoke test first:
    k6 run tests/load/k6-smoke.js
Then, only against an environment you own/control and preferably in a maintenance window:
    k6 run tests/load/k6-stress.js
Override target:
    BASE_URL=https://your-approved-host.example k6 run tests/load/k6-smoke.js
The controlled ramp peaks at 20 virtual users; this is not a capacity certification.

## Operational caveats
1. Verify Collector gateway logs and Prometheus targets after Argo CD sync.
2. Confirm spanmetrics series exist before trusting SLI/SLO alerts.
3. Existing backend ServiceMonitor scrapes /metrics, but the Go backend currently exports spans and has no native /metrics handler. Request RED metrics come from Collector spanmetrics. Adjust/remove that scrape or add a native metrics endpoint separately.
4. Alert rules appear in Prometheus/Grafana; notifications still require an Alertmanager or Grafana contact point and notification policy.
5. Do not expose Prometheus, Tempo or Collector internal endpoints publicly.
