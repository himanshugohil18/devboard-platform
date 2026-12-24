# DevBoard Observability & Performance Report

This folder records the DevBoard platform's logging, monitoring, distributed tracing, infrastructure observations, and load-test evidence for the 23–24 December 2026 work window.

## Contents

- [Full report](REPORT.md) — platform architecture, telemetry pipeline, test methodology, measured results, operational findings, and recommendations.
- [Test results](test-results.csv) — machine-readable summary of the available k6 runs.
- [Known gaps](KNOWN-GAPS.md) — dashboards and telemetry issues that remain open; this report does not label them complete.
- [Evidence](evidence/) — screenshots supplied during the test review.

## Executive result

The supplied k6 output shows the live DevBoard search API sustained a configured 200 requests/second arrival rate for five minutes: 59,999 completed requests, 0% failed requests, 408.38 ms average latency, and 565.83 ms P95 latency. A separate 50 RPS run completed 15,000 requests with 0% failures and 491.16 ms P95.

These are results for the tested endpoint and test window, not a proof of maximum system capacity or a long-duration production SLO.

## Evidence policy

Only values visible in the supplied k6 outputs or previously recorded test results are presented as measured. Configuration facts are identified as configuration, and unverified delivery paths are called out as gaps.
