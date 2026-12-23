#!/usr/bin/env bash
# Refresh content/report.md before the daily run reads it (REST-only). Run from a clean checkout of main.
# Starts track.yml, which only reads from Buffer and never posts. A red run is normal when it finds a NEW problem:
# the report is saved anyway, so freshness is judged by the report's own timestamp, not by the run's result.
set -uo pipefail
REPO="${REPO:-$(git remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')}"
stamp() { sed -n 's/^Updated \([0-9-]* [0-9:]*\) UTC.*/\1/p' content/report.md; }
START=$(date -u +"%Y-%m-%d %H:%M")
gh api -X POST "repos/$REPO/actions/workflows/track.yml/dispatches" -f ref=main || echo "could not start track.yml"
for _ in $(seq 20); do
  sleep 15; git pull -q --ff-only origin main || true
  if [[ ! "$(stamp)" < "$START" ]]; then echo "report is fresh: $(stamp) UTC"; exit 0; fi
done
echo "WARNING: report is not fresh, last updated $(stamp) UTC"
