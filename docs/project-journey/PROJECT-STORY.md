# 1. Project Story — What, Why and How

## 1.1 The idea

DevBoard is a deliberately small project/task management application used to demonstrate a complete cloud-native delivery lifecycle. The goal was not merely to deploy a website. The goal was to connect application development, containerization, infrastructure as code, Kubernetes, GitOps, security automation, secrets management, observability, and performance engineering into one working platform.

The product includes projects, tasks, a Kanban-style workflow, and an optional AI assistant. The repository describes the application as having no login and no cache; this keeps the teaching focus on platform engineering rather than identity/product complexity.

## 1.2 Technology choices and why

| Layer | Technology | Why it is used |
|---|---|---|
| Frontend | React 18, Vite, Tailwind, React Query | Component UI, fast build tooling, API state management |
| Backend | Go, Gin, database/sql, lib/pq | Lightweight HTTP API and PostgreSQL access |
| AI service | Python 3.13, Flask, Gunicorn, SSE | Separate service for streaming assistant responses |
| Model runtime | Ollama, llama3.2:1b | Self-hosted model; no external inference API key required |
| Database | PostgreSQL 16 | Persistent relational application data |
| Local runtime | Docker, Docker Compose, nginx gateway | Reproducible local environment |
| Infrastructure | AWS VPC, EKS, IAM, S3, Secrets Manager | Managed Kubernetes and cloud foundation |
| IaC | Terraform | Repeatable, reviewable infrastructure changes |
| Kubernetes delivery | Helm, Kubernetes manifests, Argo CD | Declarative application deployment and reconciliation |
| Edge routing | Envoy Gateway, Gateway API, AWS load balancer | Public entry point and path-based routing |
| Secrets | AWS Secrets Manager, External Secrets Operator, EKS Pod Identity | Keep credentials out of Git and Kubernetes manifests |
| CI/CD | GitHub Actions, Docker Hub, GitOps image bump | Validate, build, publish, then deploy by Git change |
| Security | Gitleaks, dependency checks, lint, SonarQube, Trivy, Hadolint, OWASP ZAP baseline | Detect secrets, code/dependency/container/IaC issues |
| Observability | OpenTelemetry, Prometheus, Grafana, Tempo, Loki | Metrics, dashboards, distributed traces, and logs |
| Additional logs | Fluent Bit, ECK Elasticsearch/Kibana | Kubernetes log shipping and searchable log storage |
| Load testing | k6 | Smoke, load, stress and fixed-arrival-rate tests |

## 1.3 Architecture overview

```mermaid
flowchart TB
  Dev[Developer push / pull request] --> GH[GitHub Actions]
  GH --> QA[Quality + tests + security scans]
  QA --> IMG[Build and push immutable Docker images]
  IMG --> BUMP[Commit image tag to Git]
  BUMP --> ARGO[Argo CD watches Git]
  TF[Terraform] --> VPC[AWS VPC and EKS]
  VPC --> ARGO
  ARGO --> GW[Envoy Gateway / AWS Load Balancer]
  GW --> FE[React Frontend]
  FE --> API[Go Gin Backend]
  API --> DB[(PostgreSQL)]
  GW --> AI[Python AI Service]
  AI --> OLLAMA[Ollama model]
  SM[AWS Secrets Manager] --> ESO[External Secrets Operator]
  ESO --> PODS[Application pods]
  FE --> OTEL[OpenTelemetry]
  API --> OTEL
  AI --> OTEL
  GW --> OTEL
  OTEL --> PROM[Prometheus]
  OTEL --> TEMPO[Tempo]
  OTEL --> LOKI[Loki]
  PROM --> GRAF[Grafana]
  TEMPO --> GRAF
  LOKI --> GRAF
  FB[Fluent Bit] --> ES[Elasticsearch / Kibana]
```

## 1.4 End-to-end request flow

1. A user opens `https://devboard.careerosai.site`.
2. DNS resolves the application hostname to the public gateway/load-balancer endpoint.
3. Envoy Gateway evaluates Gateway API resources and routes `/` to the frontend.
4. The frontend calls the Go API through the configured API path.
5. The backend handles the request and reads/writes PostgreSQL as required.
6. Requests under `/api/ai/*` are routed to the Python AI service; it uses Ollama for local model inference and can stream output with Server-Sent Events.
7. Credentials are supplied to workloads from AWS Secrets Manager through External Secrets Operator and Pod Identity, not committed to Git.
8. Application/platform telemetry is collected and sent through OpenTelemetry; metrics, traces and logs are queried in their respective backends and viewed through Grafana.

## 1.5 Why each platform stage was necessary

### Containerization
The app has multiple independently built services and a database. Containers package runtime dependencies consistently. Compose gives developers a reproducible local stack without installing each language runtime or database directly on the host.

### Infrastructure as Code
A Kubernetes cluster needs a network, subnets, IAM, compute, storage integration and control-plane settings. Terraform makes those resources reviewable and repeatable instead of relying on manual console clicks.

### Kubernetes and EKS
Kubernetes provides scheduling, service discovery, declarative desired state, rollout management and persistent workload orchestration. EKS manages the Kubernetes control plane while the project manages worker and application configuration.

### GitOps
Argo CD continuously compares the desired state in Git with the live cluster and reconciles drift. The CI pipeline does not directly run kubectl against production; it publishes an image and commits the new image reference to Git.

### Secrets management
Database credentials should not be hard-coded in a repository or baked into images. Secrets Manager stores the secret; Pod Identity grants the External Secrets workload AWS access; External Secrets Operator materializes a Kubernetes Secret for the application.

### Observability
A running pod is not proof that a user request is healthy. Metrics show trends and saturation, traces show request paths and latency across services, and logs provide event-level detail. Grafana brings these signals into dashboards.

### Performance testing
k6 provides repeatable traffic profiles and measurable latency/error outcomes. VU-based tests model concurrent virtual users; arrival-rate tests target a defined request/iteration rate. They are not interchangeable.

## 1.6 Infrastructure design recorded for the project

- AWS region: `us-west-2`.
- EKS cluster: `devboard`, Kubernetes `1.34`.
- VPC CIDR: `10.0.0.0/16`.
- Three availability zones with public, private and intra subnet tiers.
- One NAT Gateway to reduce cost (a cost-saving learning choice, not a production high-availability recommendation).
- Managed node group initially configured for `t3.large`, desired 3, minimum 2, maximum 4.
- Encrypted gp3 node root volumes; gp3 StorageClass for persistent claims.
- EKS add-ons: CoreDNS, kube-proxy, VPC CNI, Pod Identity Agent, Metrics Server and EBS CSI Driver.
- EKS control-plane audit and authenticator logs configured for 7-day retention.
- Terraform remote state stored in S3 with native lockfile support.

During the later observability expansion, the recorded cluster had four workers: three `t3.large` and one `r7i.large` node dedicated to observability via node label/taint. An attempt to add another managed node group encountered an On-Demand vCPU quota limit; the decision was to reuse available capacity rather than keep creating nodes.

## 1.7 Deployment model: two supported learning paths

The repository intentionally contains both:

- **Raw Kubernetes manifests:** `k8s/` and Argo CD Application `devboard-raw`.
- **Helm deployment:** `helm/devboard/` and Argo CD Application `devboard-helm`.

This is useful for comparing imperative-looking YAML resources with parameterized chart templates. Do not enable both stacks casually: they may create duplicate public load balancers and consume extra resources. The recorded live app was `devboard-helm` in namespace `devboard-helm`.
