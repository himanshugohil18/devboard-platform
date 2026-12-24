# 3. CI/CD and DevSecOps — The Automated Delivery Workflow

## 3.1 Design principle

The pipeline follows a GitOps model:

**Git push → validate and scan → build/push immutable images → update image references in Git → Argo CD reconciles the cluster.**

GitHub Actions does not directly deploy with kubectl to the EKS cluster in this design. The Git commit is the deployment trigger and audit trail.

## 3.2 Workflow stages

The main workflow is `.github/workflows/devsecops.yml`. It runs on pushes to `mega-project` for application/workflow paths, on pull requests, and via manual dispatch.

| Stage | Tool / workflow | Purpose |
|---|---|---|
| Tag preparation | GitHub Actions | Creates immutable tag `sha-<7-char-commit>` |
| Code quality | code-quality.yml | Language lint/static quality checks |
| Secret scan | secret-scanning.yml / Gitleaks | Detect accidental secrets in code |
| Dependency checks | dependency-scan.yml | Identify vulnerable dependencies |
| Docker checks | docker-scans.yml, Hadolint, Trivy | Dockerfile lint and image security scan |
| Sonar analysis | sonar-scan.yml | Static analysis and quality reporting |
| Tests | code-tests.yml | Automated application tests |
| Image build/push | docker-push.yml | Builds backend, frontend and AI service images; pushes to Docker Hub |
| GitOps image bump | gitops-bump.yml | Updates image tags in raw manifests and Helm values, commits to Git |
| Deployment reconciliation | Argo CD | Detects Git change and syncs cluster state |

Pull requests run validation jobs but the image-push and GitOps-bump stages are skipped. Pushes run the delivery stages after the required checks succeed.

## 3.3 Why immutable image tags matter

The pipeline creates tags like `sha-a1b2c3d` from the source commit. A deployment can then be traced to a specific code revision. The mutable `latest` tag is also published for convenience, but deployment references are bumped to the immutable SHA tag.

## 3.4 GitOps image bump behavior

The GitOps workflow updates:
- `k8s/backend-deployment.yml`
- `k8s/frontend-deployment.yml`
- `k8s/ai-service-deployment.yml`
- `helm/devboard/values.yaml`

It commits the image references back to the triggering branch. Argo CD then observes the Git change and reconciles the corresponding Application. The workflow uses a concurrency group and rebase/retry logic to reduce competing pushes.

## 3.5 Terraform CI

`.github/workflows/terraform-ci.yml` runs formatting and validation for both Terraform root and bootstrap directories. It also runs TFLint, Checkov and Trivy configuration scanning. It intentionally has no AWS credentials: formatting and static validation do not need access to remote state or live infrastructure.

## 3.6 DAST

`.github/workflows/dast.yml` supports manual OWASP ZAP baseline scans. The operator supplies a target URL. It is a baseline DAST workflow, not a claim of exhaustive penetration testing. Only scan systems you own or are explicitly authorized to test.

## 3.7 Required GitHub configuration

The checked-in workflows refer to repository variables/secrets such as:
- Variable: `DOCKERHUB_USERNAME`
- Secret: `DOCKERHUB_TOKEN`
- Secret: `SONAR_TOKEN`
- Variable or secret as configured by workflow: `SONAR_HOST_URL`

Use GitHub repository Settings → Secrets and variables → Actions. Never commit token values to YAML, shell scripts, screenshots or this documentation. The repository provides `make ci-secrets` / `scripts/ci-secrets.sh` for an authenticated GitHub CLI setup when environment variables are supplied.

## 3.8 How to inspect a pipeline run

```bash
# GitHub CLI
gh auth status
gh run list --branch mega-project
gh run view <run-id>
gh run view <run-id> --log
```

Or use GitHub → Actions → DevSecOps workflow.

## 3.9 What to explain in an interview

A strong explanation is:

“CI and CD are separated. CI validates code, tests it, scans secrets/dependencies/container images and performs static analysis. Once the checks pass, the pipeline builds service images and publishes immutable commit-based tags. A GitOps job updates the desired image versions in the repository. Argo CD detects that Git change and reconciles Kubernetes. This keeps the cluster deployment declarative and gives us a traceable Git commit for every release.”
