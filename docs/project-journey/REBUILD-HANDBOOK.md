# 2. Rebuild Handbook — From a Fresh Machine to DevBoard on EKS

This is a guided reproducibility path. Run commands from the repository root unless a `cd` is shown. The repository's [Deploy.md](../../Deploy.md) is the detailed authoritative runbook; this file provides the project narrative and the essential command sequence.

## 2.1 Prerequisites

Install and authenticate:

- Git
- Docker Engine/Desktop and Docker Compose
- Make
- AWS CLI v2
- Terraform >= 1.11
- kubectl
- Helm
- jq, curl, openssl, dig
- GitHub CLI (optional for setting Actions secrets)
- k6 (for load tests)

Check versions:

```bash
git --version
docker version
docker compose version
make --version
aws --version
terraform version
kubectl version --client
helm version
jq --version
```

Configure AWS credentials using an IAM identity with permissions for the resources in this project. For a learning environment the original runbook used an administrator-level identity; for a real organization, prefer scoped least-privilege roles.

```bash
aws configure
aws sts get-caller-identity
aws configure get region
```

Use `us-west-2` unless intentionally changing every region reference. A mismatch between Terraform, AWS CLI, External Secrets ClusterSecretStore and backend settings can cause resources/secrets to appear missing.

## 2.2 Clone the correct repository and branch

```bash
git clone https://github.com/himanshugohil18/devboard-platform.git
cd devboard-platform
git checkout mega-project
git pull --ff-only origin mega-project
git status
```

Confirm Argo CD repository URLs and branch references:

```bash
grep -rn 'repoURL: https://github.com' gitops/argocd
grep -rn 'targetRevision:' gitops/argocd
```

Argo CD reads the remote Git repository, not unpushed local commits:

```bash
git push -u origin mega-project
git ls-remote --exit-code --heads origin mega-project
```

## 2.3 Run locally first (recommended)

The local runtime validates the application before cloud resources are created.

```bash
make help
make setup
make up
make ps
make smoke
```

Open `http://localhost:8080`. The backend health endpoint is `http://localhost:8081/health`.

Useful validation commands:

```bash
curl -i http://localhost:8081/health
curl -i http://localhost:8080/
curl -i 'http://localhost:8080/api/tasks?project_id=1'
docker compose ps
docker compose logs --tail=100
```

Optional AI profile (first run downloads the configured Ollama model, around 1.3 GB):

```bash
make up-ai
curl -i http://localhost:8080/api/ai/health
```

Stop local services:

```bash
make down
```

Do not use `make reset` unless you intentionally want to wipe the local DevBoard database volume.

## 2.4 Understand the Terraform layout

- `terraform/bootstrap/`: creates the S3 bucket used for remote state.
- `terraform/`: VPC, EKS, node group, add-ons, IAM Pod Identity associations, Secrets Manager secret metadata, gp3 StorageClass and Argo CD Helm release.
- `terraform/backend.hcl`: generated backend configuration; intentionally gitignored.
- `terraform/terraform.tfvars`: region, cluster, Kubernetes version and node sizing.

The configured S3 backend uses the key `devboard/mega-project/terraform.tfstate` and `use_lockfile=true`.

## 2.5 Create remote Terraform state

```bash
cd terraform/bootstrap
terraform init
terraform plan -var='region=us-west-2'
terraform apply -var='region=us-west-2'
terraform output -raw backend_hcl > ../backend.hcl
cd ..
terraform init -reconfigure -backend-config=backend.hcl
```

Check the bucket versioning and backend configuration before continuing. Keep `backend.hcl` private and out of Git.

## 2.6 Plan and provision AWS infrastructure

Review the variables first:

```bash
cat terraform/terraform.tfvars
terraform fmt -check -recursive
terraform validate
terraform plan
```

Only after reviewing the plan and expected cost:

```bash
terraform apply
aws eks update-kubeconfig --name devboard --region us-west-2
kubectl config current-context
kubectl get nodes -o wide
kubectl get storageclass
kubectl -n kube-system get pods
```

The recorded initial Terraform apply completed with **83 added, 0 changed, 0 destroyed**. Treat that as the historical result for this environment, not a guaranteed count on a fresh account or a different Terraform state.

## 2.7 Store the PostgreSQL credentials safely

Terraform creates the Secrets Manager secret name; the value is set separately. The checked-in deployment runbook uses a random hexadecimal password and stores a JSON object.

```bash
PGPASS="$(openssl rand -hex 32)"
aws secretsmanager put-secret-value \
  --secret-id devboard/postgres \
  --region us-west-2 \
  --secret-string "$(jq -nc --arg p "$PGPASS" \
    '{username:"devboard",password:$p,dbname:"devboard"}')"
unset PGPASS
```

Verify only the key names; never print the password into logs or screenshots:

```bash
aws secretsmanager get-secret-value \
  --secret-id devboard/postgres --region us-west-2 \
  --query SecretString --output text | jq 'keys'
```

## 2.8 Deploy the platform and application

### Automated path

The repository provides an orchestrating script:

```bash
# From repository root; confirm AWS account, region and current branch first.
aws sts get-caller-identity
aws configure get region
git status
REGION=us-west-2 CLUSTER=devboard BRANCH=mega-project make cluster-up
```

The script bootstraps remote state, applies Terraform, updates kubeconfig, ensures the database secret exists, rewires Argo CD to the current GitHub fork/branch, pushes the branch, and calls `scripts/deploy.sh`. Review [scripts/cluster-up.sh](../../scripts/cluster-up.sh) before running it in a new account.

Optional HTTPS workflow:

```bash
make cluster-https
```

The HTTPS script requires control of the DNS record. If DNS is hosted outside Route 53, create the printed CNAME at the DNS provider and wait for propagation.

### Manual path

For a step-by-step explanation, follow [Deploy.md](../../Deploy.md). The main stages are:

1. Install Envoy Gateway and Gateway API resources.
2. Ensure Argo CD is ready and configured for the repository/branch.
3. Install External Secrets Operator and validate the ClusterSecretStore.
4. Apply the Argo CD app-of-apps.
5. Select either the raw manifest application or the Helm application.
6. Wait for deployments, PVCs and Gateway address.
7. Validate the public application.

Useful commands:

```bash
kubectl get applications -n argocd
kubectl get pods -A
kubectl get pvc -A
kubectl get gateway -A
kubectl get httproute -A
kubectl get clustersecretstore
kubectl describe clustersecretstore aws-secrets-manager
```

**Important:** The current live project was recorded with Argo CD application `devboard-helm` in namespace `devboard-helm`. The standalone `scripts/deploy.sh` path in the repository also documents the raw-manifest application in namespace `devboard`. Pick the intended path and inspect the corresponding Argo CD Application manifest before applying. Avoid deploying both unless you explicitly want two separate stacks and have budgeted for the additional load balancer.

## 2.9 DNS and public endpoint checks

```bash
kubectl get gateway -A
kubectl get svc -A | grep LoadBalancer
dig +short devboard.careerosai.site
curl -I https://devboard.careerosai.site
curl -fsS https://devboard.careerosai.site/api/search?project_id=1\&q=dashboard
```

The observed live route returned HTTP 200 and a JSON response containing a `results` array.

## 2.10 Verify GitOps reconciliation

```bash
kubectl -n argocd get applications
kubectl -n argocd describe application devboard-helm
kubectl -n devboard-helm get deploy,po,svc,pvc
kubectl -n devboard-helm get events --sort-by=.lastTimestamp | tail -30
```

Argo CD Sync and Health are different dimensions. A Synced app can still have a Degraded health status if a child resource is unhealthy or a health check reports an issue. Investigate the underlying resource rather than assuming Sync status alone means the workload is healthy.

## 2.11 Observe the platform

Port-forward dashboards/services when needed:

```bash
kubectl port-forward -n observability svc/observability-grafana 3000:80
kubectl port-forward -n observability svc/observability-prometheus-k-prometheus 9090:9090
kubectl port-forward -n observability svc/tempo 3200:3200
```

Open:
- Grafana: `http://localhost:3000`
- Prometheus: `http://localhost:9090`
- Tempo query API: `http://localhost:3200`

Check workloads:

```bash
kubectl get pods -n observability -o wide
kubectl get pods -n elastic-logs -o wide
kubectl get ds -A
kubectl get pvc -A
```

## 2.12 Run k6 tests safely

Install k6 and start with a smoke test before any higher-load profile:

```bash
k6 version
k6 run tests/load/k6-smoke.js
```

The API test script targets the read-only search route:

```bash
BASE_URL=https://devboard.careerosai.site \
  k6 run tests/load/k6-api.js
```

The repository also contains a 1→5→10→20 VU staged frontend test:

```bash
BASE_URL=https://devboard.careerosai.site \
  k6 run tests/load/k6-stress.js
```

For a fixed-arrival-rate test, use a reviewed, rate-capped script and an approved test window. VUs are concurrent virtual users; RPS is request arrival rate. Do not equate 500 VUs with 500 RPS. Do not run an unbounded test against a live production service.

## 2.13 Troubleshooting commands

```bash
# Kubernetes and scheduling
kubectl get nodes -o wide
kubectl describe pod -n devboard-helm <pod-name>
kubectl get events -A --sort-by=.lastTimestamp | tail -50

# Application logs
kubectl logs -n devboard-helm deploy/<deployment-name> --since=30m
kubectl logs -n devboard-helm <pod-name> --previous

# Storage and secrets
kubectl get pvc -A
kubectl describe pvc -n devboard-helm <pvc-name>
kubectl get externalsecret -A
kubectl describe clustersecretstore aws-secrets-manager

# GitOps
kubectl -n argocd get applications
kubectl -n argocd describe application devboard-helm

# Terraform
terraform -chdir=terraform state list
terraform -chdir=terraform plan
```

Common causes seen during this project included region mismatches, unpushed Git commits, PVC/AZ scheduling, Secrets Manager/Pod Identity configuration, service/route labels in telemetry, and node-group quota constraints.

## 2.14 Cost and cleanup safety

The repository estimates approximately **$330/month (~$11/day)** for the EKS learning environment. Costs vary by region, usage, load balancers, storage and data transfer.

Do not leave the cluster running when it is not needed. Read [gitops/15-cleanup.md](../../gitops/15-cleanup.md) and the cleanup script before executing cleanup. `make cluster-down` is destructive: it removes Argo CD applications/namespaces, releases load balancers and PVCs, and runs Terraform destroy. It is not a routine stop command. Preserve any data or state you need before teardown.
