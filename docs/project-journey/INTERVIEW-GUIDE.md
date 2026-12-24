# 5. Interview Guide — Explain DevBoard End to End

## 5.1 30-second introduction

“DevBoard is a cloud-native task management application that I used to demonstrate an end-to-end DevOps and cloud engineering workflow. I containerized its React frontend, Go backend, PostgreSQL database and Python AI service, provisioned AWS infrastructure with Terraform, deployed to EKS using Helm and Argo CD, automated CI/CD and security checks with GitHub Actions, managed credentials through AWS Secrets Manager and External Secrets Operator, and built an observability stack using OpenTelemetry, Prometheus, Grafana, Tempo and Loki. I also used k6 to measure API performance under controlled load.”

## 5.2 Two-minute project explanation

“The project started as a small task tracker with projects, tasks and a Kanban-style workflow. The objective was to take it beyond a local application and demonstrate how a real cloud-native delivery platform is assembled.

First, I separated the application into a React frontend, Go Gin API, PostgreSQL database and a Python AI service. I used Docker and Docker Compose so the complete application could run consistently on a developer machine.

Next, I provisioned the AWS foundation with Terraform. It creates the VPC networking, EKS cluster, managed node group, IAM integrations, storage support and Argo CD. Terraform state is stored remotely in S3 with locking so infrastructure changes are controlled and repeatable.

For deployment, I used Kubernetes resources and a Helm chart. Envoy Gateway exposes the application through Gateway API routes. Argo CD watches the Git repository and reconciles the desired state into EKS. This is GitOps: the deployment state is version-controlled in Git rather than manually changed in the cluster.

For secrets, I integrated AWS Secrets Manager with External Secrets Operator and EKS Pod Identity. This avoids committing database passwords or AWS access keys to the repository.

For CI/CD, GitHub Actions runs code quality, tests, secret scanning, dependency checks, Dockerfile/image scans and SonarQube analysis. It then builds service images with commit-based tags, pushes them to Docker Hub and updates the image references in Git. Argo CD detects that commit and deploys the new version.

Finally, I configured OpenTelemetry, Prometheus, Grafana, Tempo and Loki, plus Fluent Bit and Elasticsearch for Kubernetes logs. I used k6 to test the search API. In the recorded five-minute 200 RPS run, k6 reported 59,999 completed requests, zero failed requests and 565.83 milliseconds P95 latency. I also documented monitoring gaps, including a histogram-unit mismatch and spans with unset status, instead of claiming every SLO dashboard was perfect.”

## 5.3 Five-minute technical walkthrough

### A. Application and containers
- Explain the frontend/backend/database/AI service boundaries.
- Explain why each component has its own image and deployment.
- Show `docker-compose.yml`, Dockerfiles and health checks.
- Demo `make up`, `make smoke`, and the UI.

### B. Terraform and AWS
- Show `terraform/vpc.tf`, `eks.tf`, `pod-identity.tf`, `storage.tf`.
- Explain public/private/intra subnet roles.
- Explain why EKS nodes are in private subnets and how public traffic reaches the Gateway.
- Explain remote S3 state and locking.
- Mention the one-NAT cost trade-off and node quota issue.

### C. Kubernetes and GitOps
- Show raw manifests and Helm chart.
- Explain Deployment, Service, StatefulSet, PVC, Gateway and HTTPRoute.
- Explain Argo CD Application and app-of-apps.
- Explain desired state vs actual state and reconciliation.

### D. CI/CD and DevSecOps
- Open GitHub Actions workflow.
- Explain quality/security/test gates.
- Explain immutable SHA image tags.
- Explain GitOps image bump and why CI does not deploy directly with kubectl.

### E. Secrets and observability
- Explain Secrets Manager → Pod Identity → External Secrets Operator → Kubernetes Secret.
- Explain metrics vs logs vs traces.
- Show Grafana, Prometheus query, Tempo trace search and Loki/Elasticsearch log search.
- Be transparent about open telemetry gaps.

### F. Performance
- Explain VUs vs RPS.
- Show the k6 script and test summary.
- Report endpoint, duration, P95 and failure rate.
- State test limitations and next validation steps.

## 5.4 Common interview questions and strong answers

**Q1. Why did you choose Terraform instead of creating EKS manually?**  
Terraform provides version-controlled infrastructure, repeatable plans, state tracking and reviewable changes. It reduces manual drift and makes the environment easier to recreate.

**Q2. What is the difference between CI and GitOps CD in this project?**  
CI validates code and builds/publishes images. The GitOps step updates desired image versions in Git. Argo CD watches Git and reconciles the cluster. The pipeline does not directly mutate production workloads.

**Q3. Why use Helm if Kubernetes YAML already exists?**  
Raw manifests are explicit and useful for learning. Helm packages related resources into a reusable chart and exposes configurable values for images, replicas, resources and routing. The repository keeps both paths for comparison.

**Q4. How are secrets managed?**  
The secret value lives in AWS Secrets Manager. EKS Pod Identity grants the External Secrets workload access. External Secrets Operator reads the value and creates/refreshes a Kubernetes Secret consumed by the application. The secret is not stored in Git.

**Q5. What is the role of Envoy Gateway?**  
It is the cluster's north-south entry point. Gateway API resources define listeners and path-based routing from the public load balancer to frontend and AI services.

**Q6. Explain metrics, logs and traces.**  
Metrics are numeric time series for rates, latency, errors and resource usage. Logs are timestamped event records. Traces connect spans across services to show the path and latency of a request. Together they provide observability.

**Q7. Why OpenTelemetry?**  
It provides vendor-neutral instrumentation and OTLP transport. The same telemetry can be routed to compatible backends without tying application instrumentation to one vendor.

**Q8. What is the difference between Prometheus and Grafana?**  
Prometheus scrapes/stores time-series metrics and evaluates PromQL/rules. Grafana queries data sources and visualizes them in dashboards and alerts.

**Q9. What is the difference between Tempo and Loki?**  
Tempo stores distributed traces; Loki stores logs. Prometheus stores metrics. Grafana can correlate these signals during investigation.

**Q10. What does P95 mean?**  
P95 is the latency below which 95% of measured requests completed. It is useful for tail latency because averages can hide slow requests.

**Q11. Is 200 VUs the same as 200 RPS?**  
No. VUs represent concurrent virtual users. RPS is the rate at which requests arrive. Each VU may send multiple requests depending on response time, think time and script behavior. A constant-arrival-rate scenario targets a rate directly.

**Q12. What did the 200 RPS test show?**  
For the tested read-only search API over five minutes, the recorded k6 output showed 59,999 completed requests, zero reported failures, average latency 408.38 ms and P95 565.83 ms. It is a short test of one endpoint, not a maximum-capacity or whole-platform SLO claim.

**Q13. What issue did you find in observability?**  
The Collector emitted millisecond histogram metrics, but the recording rule referenced a seconds metric name. That mismatch caused the P95 application panel to show no data. We also saw spans with STATUS_CODE_UNSET, so I did not treat that as a successful response for availability calculations.

**Q14. What is GitOps drift correction?**  
Argo CD compares the live cluster with the desired manifests in Git. If live state differs, Argo CD can report OutOfSync and, when automated sync/self-heal is enabled, reconcile the live state back to the declared state.

**Q15. What would you improve next?**  
Fix SLI histogram units and status-code semantics, exclude health probes, verify logs and traces end to end, make k6 metrics appear in Grafana, add P99 and longer soak tests, and test AI/write-heavy endpoints separately.

## 5.5 STAR story — troubleshooting under pressure

**Situation:** The platform had dashboards with missing application latency data even though the Collector was configured and traces were arriving.

**Task:** Identify whether the issue was missing telemetry, a query problem or an instrumentation issue.

**Action:** I inspected the actual Prometheus metric names and labels, compared them with the Collector's span-metrics configuration and checked the PromQL recording rules. I found a mismatch: the Collector exported a millisecond histogram while the rule queried a seconds histogram. I also identified spans marked STATUS_CODE_UNSET and health-check traffic dominating request counts.

**Result:** I documented the root causes and separated verified k6 performance results from unverified application SLO panels. The follow-up work is clearly tracked instead of reporting false availability or latency values.

## 5.6 Numbers to remember

- AWS region: `us-west-2`.
- EKS cluster: `devboard`, Kubernetes 1.34.
- Initial Terraform apply: 83 added, 0 changed, 0 destroyed.
- Historical 10 VU run: 1,321 requests; P95 394.07 ms; P99 823.14 ms; 0% failures.
- Historical 20 VU run: 2,569 requests; P95 369.81 ms; P99 460.32 ms; 0% failures.
- 50 RPS, five minutes: 15,000 requests; P95 491.16 ms; 0% failures.
- 200 RPS, five minutes: 59,999 requests; P95 565.83 ms; 0% failures.
- Public app: `https://devboard.careerosai.site`.

Always say “in the recorded test” and name the endpoint/duration. Do not describe these numbers as guaranteed capacity or a 30-day production SLO.
