#!/usr/bin/env bash
#
# PreToolUse hook (matcher: Bash). Refuses the commands git-conventions.md's
# "Destructive Commands" section says need an explicit user request:
#   - `git push --force` / `-f` (also inside a short-flag cluster like `-uf`, and the
#     `+<refspec>` spelling); `--force-with-lease` is the permitted alternative.
#   - `git reset --hard`.
#   - `--no-verify` on any git command, and `git commit -n`, its short form.
#   - `git commit --amend` when HEAD is already on the branch's upstream — published.
#   - `git rebase` on a branch that has an upstream tracking ref.
# The person can still run any of these themselves; the hook stops an agent doing it.
#
# "Published" and "shared" are read from the local upstream tracking ref only — never by
# asking the remote (0014's Out of scope). A branch with no upstream, or a detached HEAD
# (a rebase already under way), is local-only and permitted.
#
# FAILS CLOSED (security-conventions.md — "A Security Control That Cannot Run Blocks"):
# a missing `jq`, input that is not JSON, a command whose quoting cannot be scanned, or an
# amend/rebase whose repository cannot be checked is refused rather than allowed.
#
# Scope note: this is a scanner, not a shell parser — the same tradeoff
# block-sweeping-git-stage.sh makes. It drops quoted text (so a commit message mentioning
# a flag is not mistaken for one), splits on `;`, `&&`, `||`, `|`, `&`, parentheses,
# backticks and newlines, follows a chained `cd <dir>` and `git -C <dir>` to find the
# repository, and skips leading `VAR=value` assignments. Deliberate obfuscation — `eval`,
# a quoted flag, a variable holding the command — evades it.

set -uo pipefail
set -f  # word-splitting the command must not glob-expand it

REFUSE=2
ALLOW=0
CONVENTION="git-conventions.md — Destructive Commands need an explicit request from the person"

if ! command -v jq >/dev/null 2>&1; then
  printf "Refused: block-destructive-git-commands.sh cannot run without jq — install it via 'brew install jq' on macOS or 'apt install jq' on Debian/Ubuntu, then retry.\n" >&2
  printf 'A security control that cannot run blocks rather than allowing an uninspected command (security-conventions.md).\n' >&2
  exit "$REFUSE"
fi

refuse() {
  printf 'Refused: %s (%s).\n' "$1" "$CONVENTION" >&2
  exit "$REFUSE"
}

input="$(cat)"

if ! printf '%s' "$input" | jq -e 'type == "object"' >/dev/null 2>&1; then
  refuse "block-destructive-git-commands.sh cannot scan input that is not a JSON object"
fi

tool_name="$(printf '%s' "$input" | jq -r '.tool_name // empty')"
if [ "$tool_name" != "Bash" ]; then
  exit "$ALLOW"
fi

command_str="$(printf '%s' "$input" | jq -r '.tool_input.command // empty')"
if [ -z "$command_str" ]; then
  exit "$ALLOW"
fi

session_cwd="$(printf '%s' "$input" | jq -r '.cwd // empty')"
[ -z "$session_cwd" ] && session_cwd="$PWD"

# Prints the command with every quoted span replaced by the placeholder Q and every
# `\<newline>` continuation joined. Returns 1 on an unterminated quote.
strip_quoted_text() {
  local s="$1" out="" mode="none" i ch
  for ((i = 0; i < ${#s}; i++)); do
    ch="${s:i:1}"
    case "$mode" in
      single)
        [ "$ch" = "'" ] && mode="none"
        ;;
      double)
        if [ "$ch" = "\\" ]; then
          i=$((i + 1))
        elif [ "$ch" = '"' ]; then
          mode="none"
        fi
        ;;
      none)
        if [ "$ch" = "'" ]; then
          mode="single"
          out+="Q"
        elif [ "$ch" = '"' ]; then
          mode="double"
          out+="Q"
        elif [ "$ch" = "\\" ]; then
          i=$((i + 1))
          [ "${s:i:1}" != $'\n' ] && out+="${s:i:1}"
        else
          out+="$ch"
        fi
        ;;
    esac
  done
  [ "$mode" = "none" ] || return 1
  printf '%s' "$out"
}

if ! scannable="$(strip_quoted_text "$command_str")"; then
  refuse "block-destructive-git-commands.sh cannot scan a command with an unterminated quote"
fi

segments="$(printf '%s' "$scannable" | sed -E 's/(&&|\|\||;|\||&|\(|\)|`)/\n/g')"

# Resolves a `cd` target against the current directory. Prints nothing for a target that
# cannot be known without running the shell (`cd -`, a variable).
resolve_dir() {
  local base="$1" target="$2"
  case "$target" in
    "") printf '%s' "${HOME:-}" ;;
    -|*'$'*) ;;
    "~") printf '%s' "${HOME:-}" ;;
    "~/"*) printf '%s/%s' "${HOME:-}" "${target#\~/}" ;;
    /*) printf '%s' "$target" ;;
    *) [ -n "$base" ] && printf '%s/%s' "$base" "$target" ;;
  esac
}

# Exit 0 when the branch checked out in $1 has an upstream, 1 when it has none (or HEAD is
# detached), 2 when the repository cannot be checked. Prints the upstream ref.
upstream_of() {
  local dir="$1" branch
  [ -n "$dir" ] || return 2
  git -C "$dir" rev-parse --is-inside-work-tree >/dev/null 2>&1 || return 2
  branch="$(git -C "$dir" symbolic-ref -q --short HEAD 2>/dev/null)" || return 1
  upstream="$(git -C "$dir" for-each-ref --format='%(upstream)' "refs/heads/$branch" 2>/dev/null)" || return 2
  [ -n "$upstream" ] || return 1
  printf '%s' "$upstream"
}

check_rebase() {
  local dir="$1" status
  upstream_of "$dir" >/dev/null
  status=$?
  case "$status" in
    0) refuse "'git rebase' on a branch with an upstream rewrites shared history — ask the person first" ;;
    2) refuse "'git rebase' outside a repository this hook can check is treated as shared — ask the person first" ;;
  esac
}

check_amend() {
  local dir="$1" upstream status
  upstream="$(upstream_of "$dir")"
  status=$?
  case "$status" in
    1) return ;;
    2) refuse "'git commit --amend' outside a repository this hook can check is treated as published — ask the person first" ;;
  esac
  git -C "$dir" merge-base --is-ancestor HEAD "$upstream" >/dev/null 2>&1
  case "$?" in
    0) refuse "'git commit --amend' would rewrite a commit already on $upstream — make a new commit instead" ;;
    1) return ;;
    *) refuse "'git commit --amend' against an upstream this hook cannot read is treated as published — ask the person first" ;;
  esac
}

# Prints 0 if a single-dash short-flag cluster sets $2 before any flag in $3 that takes
# an argument (whose value would otherwise be read as more flags).
cluster_has_flag() {
  local cluster="${1#-}" wanted="$2" takes_value="$3" i ch
  for ((i = 0; i < ${#cluster}; i++)); do
    ch="${cluster:i:1}"
    [ "$ch" = "$wanted" ] && return 0
    case "$takes_value" in *"$ch"*) return 1 ;; esac
  done
  return 1
}

check_push() {
  local tok
  for tok in "$@"; do
    case "$tok" in
      --force)
        refuse "'git push --force' overwrites the remote — use 'git push --force-with-lease', or ask the person first"
        ;;
      --*) ;;
      -*)
        cluster_has_flag "$tok" f o &&
          refuse "'git push $tok' force-pushes — use 'git push --force-with-lease', or ask the person first"
        ;;
      +*)
        refuse "'git push ... $tok' force-pushes that refspec — use 'git push --force-with-lease', or ask the person first"
        ;;
    esac
  done
}

check_commit() {
  local dir="$1" tok
  shift
  for tok in "$@"; do
    case "$tok" in
      --amend) check_amend "$dir" ;;
      --*) ;;
      -*)
        cluster_has_flag "$tok" n mFcCt &&
          refuse "'git commit $tok' skips the commit hooks (-n is --no-verify) — fix what the hook reports instead"
        ;;
    esac
  done
}

check_git() {
  local dir="$1"
  shift
  local -a args=("$@")
  local i=0 sub tok

  # Global options before the subcommand; -C moves the repository.
  while [ "$i" -lt "${#args[@]}" ]; do
    case "${args[$i]}" in
      -C)
        dir="$(resolve_dir "$dir" "${args[$((i + 1))]:-}")"
        i=$((i + 2))
        ;;
      -c|--git-dir|--work-tree|--namespace) i=$((i + 2)) ;;
      -*) i=$((i + 1)) ;;
      *) break ;;
    esac
  done
  sub="${args[$i]:-}"
  local -a rest=("${args[@]:$((i + 1))}")

  for tok in "${rest[@]+"${rest[@]}"}"; do
    [ "$tok" = "--no-verify" ] &&
      refuse "'git $sub --no-verify' skips the hooks — fix what the hook reports instead"
  done

  case "$sub" in
    push) check_push "${rest[@]+"${rest[@]}"}" ;;
    reset)
      for tok in "${rest[@]+"${rest[@]}"}"; do
        [ "$tok" = "--hard" ] &&
          refuse "'git reset --hard' discards uncommitted work, including another session's — use 'git restore <path>' for your own files"
      done
      ;;
    commit) check_commit "$dir" "${rest[@]+"${rest[@]}"}" ;;
    rebase) check_rebase "$dir" ;;
  esac
}

dir="$session_cwd"
while IFS= read -r segment; do
  # shellcheck disable=SC2206
  tokens=($segment)
  while [ "${#tokens[@]}" -gt 0 ] && [[ "${tokens[0]}" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; do
    tokens=("${tokens[@]:1}")
  done
  [ "${#tokens[@]}" -eq 0 ] && continue

  case "${tokens[0]}" in
    cd) dir="$(resolve_dir "$dir" "${tokens[1]:-}")" ;;
    git) check_git "$dir" "${tokens[@]:1}" ;;
  esac
done <<EOF
$segments
EOF

exit "$ALLOW"
