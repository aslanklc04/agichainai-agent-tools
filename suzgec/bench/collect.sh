#!/usr/bin/env bash
# Collects the REAL fixtures used by bench/run.mjs (not committed: third-party and large files).
set -euo pipefail
cd "$(dirname "$0")"
F=fixtures; mkdir -p $F/{html,json,log}
SITE=${SITE_REPO:-../../../agichainai-website}
for f in index.html borrow/index.html bond/index.html exchange/index.html exchange/try.html exchange/route.html exchange/agents.html dex/index.html; do cp "$SITE/$f" "$F/html/$(echo $f | tr / _)"; done
for f in whitepaper faq tokenomics terms; do cp "$SITE/pages/$f.html" "$F/html/pages_$f.html"; done
R=aslanklc04/agichainai-agent-tools
gh api "repos/$R/commits?per_page=100" > $F/json/gh-commits.json
gh api "repos/$R/actions/runs?per_page=100" > $F/json/gh-runs.json
gh api "repos/aslanklc04/agichainai-website/commits?per_page=100" > $F/json/gh-site-commits.json
gh api "repos/$R/branches?per_page=100" > $F/json/gh-branches.json
gh api "repos/$R/git/trees/main?recursive=1" > $F/json/gh-tree.json
git show origin/rd/2026-12-13-pazar:checks/pazar-2026-12-13.json > $F/json/bazaar.json
git show origin/checks:checks/2026-12-13.json > $F/json/live-check.json
for id in $(gh api "repos/$R/actions/runs?per_page=6" --jq '.workflow_runs[].id'); do
  j=$(gh api repos/$R/actions/runs/$id/jobs --jq '.jobs[0].id'); gh api repos/$R/actions/jobs/$j/logs > $F/log/run-$id.log || true
done
echo "fixtures ready in bench/$F"
