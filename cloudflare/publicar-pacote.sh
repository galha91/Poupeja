#!/usr/bin/env bash
# Guarda o pacote da API no ramo pacote-api e escreve o commit (é a ele que a Edge Function fica presa).
set -euo pipefail
node "$(dirname "$0")/pacote-api.mjs" /tmp/pacote.js
d=$(mktemp -d); git worktree add -q --detach "$d"; trap 'git worktree remove --force "$d"' EXIT
git fetch -q origin +refs/heads/pacote-api:refs/remotes/origin/pacote-api; cd "$d"; git checkout -q --detach refs/remotes/origin/pacote-api; cp /tmp/pacote.js pacote.js; git add .
git diff --cached --quiet || { git commit -qm "Pacote da API"; git push -q origin HEAD:pacote-api; }
git rev-parse HEAD
