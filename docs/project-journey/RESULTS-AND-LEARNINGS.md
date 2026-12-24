# 4. Results, Engineering Learnings and Honest Limitations

## 4.1 Recorded infrastructure results

- Initial Terraform apply: **83 added, 0 changed, 0 destroyed**.
- EKS cluster: `devboard`, Kubernetes 1.34, region `us-west-2`.
- Initial worker pool: three `t3.large` nodes, configured desired size 3 (min 2, max 4).
- Observability extension later recorded four workers, including a dedicated `r7i.large` observability node.
- EKS add-ons included CoreDNS, kube-proxy, VPC CNI, Pod Identity Agent, Metrics Server and EBS CSI.
- gp3 encrypted storage was configured for persistent workloads.
- AWS Secrets Manager and External Secrets Operator were used for PostgreSQL credentials.
- Public application hostname: `https://devboard.careerosai.site`.

These are project-history facts, not a fresh live health check performed by this report.

## 4.2 Application validation

The public search API was tested:

```http
GET https://devboard.careerosai.site/api/search?project_id=1&q=dashboard
```

A recorded response returned HTTP 200 with JSON and a `results` array. A local API test also created a task successfully with HTTP 201 during earlier application validation.

## 4.3 Load-test results

| Test profile | Requests | P95 | P99 | Failed rate | Notes |
|---|---:|---:|---:|---:|---|
| 10 VUs | 1,321 | 394.07 ms | 823.14 ms | 0% | Historical VU-based run |
| 20 VUs | 2,569 | 369.81 ms | 460.32 ms | 0% | Historical VU-based run |
| Smoke | 132 | 414.31 ms | Not captured | 0% | 264/264 checks passed in saved summary |
| 50 RPS, 5 min | 15,000 | 491.16 ms | Not captured | 0% | 30,000/30,000 checks; one dropped iteration reported |
| 200 RPS, 5 min | 59,999 | 565.83 ms | Not captured | 0% | 60,000 target iterations; 252 peak VUs shown |

The 50 and 200 RPS tests targeted the read-only search endpoint. These are endpoint-specific five-minute test results. They do not establish maximum capacity or a long-term availability SLO.

## 4.4 Observability stack

Configured components:
- Prometheus Operator, Prometheus, kube-state-metrics, node-exporter.
- Grafana dashboards.
- OpenTelemetry Collector Agent DaemonSet and Gateway Deployment.
- Tempo for traces.
- Loki for OTLP logs.
- Fluent Bit for Kubernetes container log shipping.
- ECK Elasticsearch and Kibana for searchable logs.

The Collector's span-metrics connector exports millisecond histogram metrics, including `traces_span_metrics_duration_milliseconds_bucket`. Tempo is configured with 48-hour trace retention; Loki with 72-hour retention; Prometheus with 24-hour retention in the checked-in configuration.

## 4.5 Security and reliability decisions

- Secrets are stored in AWS Secrets Manager rather than source control.
- EKS Pod Identity is used for AWS workload access.
- Storage volumes are gp3 and encrypted.
- EKS audit/authenticator control-plane logs are configured for 7-day retention.
- GitHub Actions scans source, dependencies, Docker build artifacts and IaC.
- Argo CD performs Git-based reconciliation.
- The single NAT Gateway is a cost-saving design trade-off; it is not multi-AZ egress resilience.

## 4.6 Issues encountered and how they were approached

| Issue | Investigation / lesson |
|---|---|
| AWS region mismatch | Keep CLI, Terraform, backend and External Secrets region aligned |
| Argo CD ComparisonError / stale desired state | Confirm correct repo URL, branch and pushed commit; Argo CD cannot see local-only commits |
| PVC Pending / EBS scheduling | Check gp3 StorageClass, EBS CSI, Pod Identity and AZ placement; use WaitForFirstConsumer |
| Secrets not appearing in pods | Validate secret value, ClusterSecretStore readiness, Pod Identity association and ExternalSecret status |
| Managed node group quota | Check EC2 On-Demand vCPU quota before adding node groups; reuse capacity when appropriate |
| Grafana panels showing No data | Compare dashboard PromQL to actual metric names/labels and verify remote-write path |
| Application P95 rule empty | Current SLO rule uses a seconds histogram name while Collector emits milliseconds |
| Status codes marked STATUS_CODE_UNSET | Do not treat unset span status as a successful request without validating instrumentation |
| Health probes dominate span counts | Exclude `/health` from user-facing SLI calculations |
| Fluent Bit log delivery | Running DaemonSet is not enough; confirm Elasticsearch index and recent documents |

## 4.7 Known gaps — do not overclaim

The companion observability report lists the open tasks in [reports/observability/KNOWN-GAPS.md](../../reports/observability/KNOWN-GAPS.md). The most important are:

- Fix P95 recording rules and align units.
- Correct availability calculation for unset status codes and health probes.
- Verify Loki and Elasticsearch ingestion using fresh log records.
- Verify Tempo trace lookup and log correlation.
- Populate k6 metrics in Grafana with a working Prometheus remote-write path.
- Add P99 evidence and longer soak testing.
- Extend test coverage beyond the search API.

## 4.8 Engineering takeaway

The biggest lesson is that a successful deployment is only one part of operating a platform. Infrastructure needs to be reproducible, delivery needs to be auditable, secrets need a secure lifecycle, and telemetry needs to be validated end to end. A dashboard panel existing in JSON is not proof that the metric is arriving. A pod being Running is not proof that a user request is healthy. The project made these distinctions visible through real troubleshooting and load testing.
