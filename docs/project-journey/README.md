# DevBoard — End-to-End Project Journey

A complete project story and reproducible implementation guide: what was built, why each layer exists, how the workflow fits together, how to rebuild it, what was measured, and how to explain it in an interview.

**Project repository:** https://github.com/himanshugohil18/devboard-platform  
**Branch:** `mega-project`  
**Live application:** https://devboard.careerosai.site  
**AWS region:** `us-west-2` (Oregon)  
**EKS cluster:** `devboard`

## Start here

1. [Project story and architecture](PROJECT-STORY.md)
2. [Rebuild handbook and commands](REBUILD-HANDBOOK.md)
3. [CI/CD and DevSecOps workflow](CICD-DEVSECOPS.md)
4. [Results, evidence and limitations](RESULTS-AND-LEARNINGS.md)
5. [Interview explanation and Q&A](INTERVIEW-GUIDE.md)

## Existing implementation documentation

The repository already contains detailed source-of-truth runbooks. Use them alongside this project narrative:

- [Main README](../../README.md) — local quick start, architecture, and automated EKS entry point.
- [Deploy.md](../../Deploy.md) — ordered command runbook.
- [GitOps learning guide](../../gitops/README.md) — 15 chapters explaining the platform.
- [Terraform](../../terraform/) — infrastructure as code.
- [Kubernetes manifests](../../k8s/) and [Helm chart](../../helm/devboard/).
- [GitHub Actions](../../.github/workflows/).
- [Observability report](../../reports/observability/README.md).

## Important reproducibility note

This handbook distinguishes the checked-in implementation, the recorded live environment, and measured test results. It does not claim that every optional path was enabled in production. The repository contains both raw-manifest and Helm deployment paths for learning/comparison. The recorded live application used the `devboard-helm` namespace and Argo CD application `devboard-helm`; the automated `scripts/deploy.sh` path also documents a raw-manifest app in namespace `devboard`. Choose one deployment path for a fresh environment unless intentionally testing both.

**Cost warning:** The EKS environment is not free-tier. The repository estimates roughly $11/day while running. Review [cleanup guidance](../../gitops/15-cleanup.md) before creating cloud resources.
