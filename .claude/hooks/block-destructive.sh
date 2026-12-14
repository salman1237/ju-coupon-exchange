#!/usr/bin/env bash
# PreToolUse hook for Bash calls. Hard rule the agent cannot talk itself out of:
# block destructive commands outright. exit 2 = blocked (per harness convention).
set -euo pipefail

input="$(cat)"
cmd="$(printf '%s' "$input" | grep -o '"command"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 || true)"

is_blocked() {
  local pattern="$1"
  printf '%s' "$cmd" | grep -qiE "$pattern"
}

if is_blocked 'rm[[:space:]]+-rf[[:space:]]+(/|\*|~)' \
  || is_blocked 'git[[:space:]]+push[[:space:]]+.*--force' \
  || is_blocked 'git[[:space:]]+reset[[:space:]]+--hard' \
  || is_blocked 'git[[:space:]]+clean[[:space:]]+-[a-z]*f' \
  || is_blocked 'docker[[:space:]]+compose[[:space:]]+down[[:space:]]+.*-v' \
  || is_blocked 'drop[[:space:]]+database' \
  || is_blocked 'prisma[[:space:]]+migrate[[:space:]]+reset'; then
  echo "BLOCKED by .claude/hooks/block-destructive.sh: this command is destructive." >&2
  echo "If this is genuinely needed, ask the user to run it manually." >&2
  exit 2
fi

exit 0
