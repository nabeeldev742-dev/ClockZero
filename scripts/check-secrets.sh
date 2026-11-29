#!/usr/bin/env bash
# Fails if a real-looking LiteLLM key is in the working tree (tracked or untracked, not ignored)
# or anywhere in git history. Prints file names / commit ids only, never the secret itself.
set -uo pipefail
cd "$(dirname "$0")/.."

KEY_RE='(LITELLM_API_KEY=[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9_-]{16,})'
EXCL=(':(exclude)node_modules' ':(exclude).next' ':(exclude)package-lock.json')
fail=0

files="$(git grep --untracked -l -E "$KEY_RE" -- . "${EXCL[@]}" 2>/dev/null)"
if [ -n "$files" ]; then
  echo "Possible key in these files (contents not printed):"
  echo "$files"
  fail=1
fi

commits="$(git log --all --format=%h -G "$KEY_RE" 2>/dev/null)"
if [ -n "$commits" ]; then
  echo "Possible key in git history, commits: $commits"
  fail=1
fi

[ "$fail" -eq 0 ] && echo "check-secrets: ok"
exit "$fail"
