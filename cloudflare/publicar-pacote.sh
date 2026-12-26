#!/usr/bin/env bash
# Guarda o pacote da API no ramo pacote-api e escreve o commit (é a ele que a Edge Function fica presa).
set -euo pipefail
# Valores públicos (vão para o browser). Sem eles a API não chega à base de dados.
export NEXT_PUBLIC_SUPABASE_URL="${NEXT_PUBLIC_SUPABASE_URL:-https://qpwzqlswobjryrnqpvsk.supabase.co}"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="${NEXT_PUBLIC_SUPABASE_ANON_KEY:-sb_publishable_8NoGng9dbokFIOeLS7ZKiw_nGv4dVfo}"
node "$(dirname "$0")/pacote-api.mjs" /tmp/pacote.js
d=$(mktemp -d); git worktree add -q --detach "$d"; trap 'git worktree remove --force "$d"' EXIT
git fetch -q origin +refs/heads/pacote-api:refs/remotes/origin/pacote-api; cd "$d"; git checkout -q --detach refs/remotes/origin/pacote-api; cp /tmp/pacote.js pacote.js; git add .
git diff --cached --quiet || { git commit -qm "Pacote da API"; git push -q origin HEAD:pacote-api; }
git rev-parse HEAD
