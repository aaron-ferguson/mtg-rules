#!/usr/bin/env bash
# Tests for block-destructive-git-commands.sh.
#
# Each case feeds a JSON envelope on stdin, matching how Claude Code invokes a PreToolUse
# hook, and asserts on exit code (and, for refusals, that stderr names
# git-conventions.md). The amend and rebase cases need a real repository with and without
# an upstream, so they build throwaway ones under a temp dir and pass it as the envelope's
# `cwd`. Run: hooks/block-destructive-git-commands.test.sh

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/block-destructive-git-commands.sh"

PASSED=0
FAILED=0

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

fail() {
  printf '  FAIL: %s\n' "$1"
  FAILED=$((FAILED + 1))
}

pass() {
  PASSED=$((PASSED + 1))
}

envelope() {
  local command="$1" cwd="$2"
  # -Rs, not -R: a multi-line command must encode as one JSON string, not one per line.
  printf '{"tool_name":"Bash","cwd":%s,"tool_input":{"command":%s}}' \
    "$(printf '%s' "$cwd" | jq -Rs .)" "$(printf '%s' "$command" | jq -Rs .)"
}

# Feeds a Bash tool-call envelope for the given command, run from the given cwd (default:
# a non-repository temp dir), and asserts on exit status, optionally checking stderr
# contains a substring.
assert_command() {
  local name="$1" command="$2" expected_status="$3" expected_substring="${4:-}" cwd="${5:-$WORK}"
  local out status

  printf '%s\n' "$name"
  out="$(envelope "$command" "$cwd" | "$HOOK" 2>&1)"
  status=$?

  if [ "$status" -ne "$expected_status" ]; then
    fail "expected exit $expected_status, got $status. Output:
$out"
  elif [ -n "$expected_substring" ] && ! printf '%s' "$out" | grep -qF -- "$expected_substring"; then
    fail "expected output to contain '$expected_substring'. Output:
$out"
  else
    pass
  fi
}

quiet_git() {
  git -c user.name=test -c user.email=test@example.invalid -c init.defaultBranch=main \
    -c commit.gpgsign=false "$@" >/dev/null 2>&1
}

# A clone whose `main` tracks a bare remote and whose HEAD is already pushed.
make_published_repo() {
  local remote="$WORK/remote.git" clone="$WORK/published"
  quiet_git init --bare "$remote"
  quiet_git clone "$remote" "$clone"
  quiet_git -C "$clone" commit --allow-empty -m one
  quiet_git -C "$clone" push -u origin HEAD:main
  printf '%s' "$clone"
}

# The published clone with one more commit that has not been pushed.
make_unpushed_commit_repo() {
  local clone="$WORK/unpushed"
  quiet_git clone "$WORK/remote.git" "$clone"
  quiet_git -C "$clone" commit --allow-empty -m two
  printf '%s' "$clone"
}

# A repository whose branch has no upstream at all.
make_local_repo() {
  local repo="$WORK/local"
  quiet_git init "$repo"
  quiet_git -C "$repo" commit --allow-empty -m one
  printf '%s' "$repo"
}

PUBLISHED="$(make_published_repo)"
UNPUSHED="$(make_unpushed_commit_repo)"
LOCAL="$(make_local_repo)"

# Builds a PATH holding symlinks to every external tool the hook needs except $1.
stub_path_missing() {
  local missing="$1" dir tool real
  dir="$(mktemp -d "$WORK/stub.XXXXXX")"
  for tool in bash jq sed cat git; do
    [ "$tool" = "$missing" ] && continue
    real="$(command -v "$tool" 2>/dev/null)" || continue
    ln -s "$real" "$dir/$tool"
  done
  printf '%s' "$dir"
}

# --- FR1 / AC1, AC2: force push ------------------------------------------------------------

test_push_force_refused() {
  assert_command "refuses 'git push --force'" "git push --force" 2 "git-conventions.md"
}

test_push_f_refused() {
  assert_command "refuses 'git push -f'" "git push -f origin main" 2 "git-conventions.md"
}

test_push_force_names_safer_alternative() {
  assert_command "refusal names --force-with-lease" "git push --force" 2 "--force-with-lease"
}

test_push_short_cluster_with_f_refused() {
  assert_command "refuses 'git push -uf origin main'" "git push -uf origin main" 2 "git-conventions.md"
}

test_push_force_chained_refused() {
  assert_command "refuses a force push chained after another command" \
    "git fetch && git push origin main --force" 2 "git-conventions.md"
}

test_push_plus_refspec_refused() {
  assert_command "refuses a force push spelled as a '+' refspec" "git push origin +main" 2 "git-conventions.md"
}

test_push_with_git_global_option_refused() {
  assert_command "refuses 'git -C dir push -f'" "git -C some/dir push -f" 2 "git-conventions.md"
}

test_push_force_with_lease_permitted() {
  assert_command "permits 'git push --force-with-lease'" "git push --force-with-lease" 0
}

test_push_plain_permitted() {
  assert_command "permits 'git push origin main'" "git push origin main" 0
}

# --- FR2 / AC3: reset --hard -----------------------------------------------------------------

test_reset_hard_refused() {
  assert_command "refuses 'git reset --hard'" "git reset --hard HEAD~1" 2 "git-conventions.md"
}

test_reset_soft_permitted() {
  assert_command "permits 'git reset --soft HEAD~1'" "git reset --soft HEAD~1" 0
}

test_reset_path_permitted() {
  assert_command "permits 'git reset -- file'" "git reset -- file.md" 0
}

# --- FR3 / AC4: --no-verify --------------------------------------------------------------------

test_commit_no_verify_refused() {
  assert_command "refuses 'git commit --no-verify'" "git commit --no-verify -m x -- a.md" 2 "git-conventions.md"
}

test_push_no_verify_refused() {
  assert_command "refuses 'git push --no-verify'" "git push --no-verify" 2 "git-conventions.md"
}

test_commit_short_n_refused() {
  assert_command "refuses 'git commit -n', the short form of --no-verify" "git commit -nm x -- a.md" 2 "git-conventions.md"
}

test_no_verify_inside_message_permitted() {
  assert_command "permits a commit whose quoted message mentions --no-verify" \
    "git commit -m \"Refuse --no-verify in a hook\" -- a.md" 0
}

test_heredoc_message_permitted() {
  assert_command "permits a heredoc commit message whose body line reads like a force push" \
    "git commit -m \"\$(cat <<'EOF'
Explain the rule
git push --force is refused now
EOF
)\" -- a.md" 0
}

# --- FR4 / AC5: amend refused only on a published commit ---------------------------------------

test_amend_published_refused() {
  assert_command "refuses 'git commit --amend' when HEAD is already on the upstream" \
    "git commit --amend --no-edit" 2 "git-conventions.md" "$PUBLISHED"
}

test_amend_unpushed_permitted() {
  assert_command "permits 'git commit --amend' when HEAD is ahead of the upstream" \
    "git commit --amend --no-edit" 0 "" "$UNPUSHED"
}

test_amend_no_upstream_permitted() {
  assert_command "permits 'git commit --amend' on a branch with no upstream" \
    "git commit --amend --no-edit" 0 "" "$LOCAL"
}

test_amend_follows_cd_refused() {
  assert_command "checks the repository a chained 'cd' moves to" \
    "cd $PUBLISHED && git commit --amend --no-edit" 2 "git-conventions.md" "$LOCAL"
}

test_amend_follows_git_c_refused() {
  assert_command "checks the repository 'git -C' names" \
    "git -C $PUBLISHED commit --amend --no-edit" 2 "git-conventions.md" "$LOCAL"
}

test_amend_outside_repo_refused() {
  assert_command "refuses an amend it cannot check (no repository)" \
    "git commit --amend --no-edit" 2 "git-conventions.md" "$WORK"
}

# --- FR5 / AC6: rebase refused only with an upstream -------------------------------------------

test_rebase_with_upstream_refused() {
  assert_command "refuses 'git rebase' on a branch with an upstream" \
    "git rebase main" 2 "git-conventions.md" "$PUBLISHED"
}

test_rebase_interactive_with_upstream_refused() {
  assert_command "refuses 'git rebase -i' on a branch with an upstream" \
    "git rebase -i HEAD~1" 2 "git-conventions.md" "$UNPUSHED"
}

test_rebase_no_upstream_permitted() {
  assert_command "permits 'git rebase' on a branch with no upstream" \
    "git rebase main" 0 "" "$LOCAL"
}

test_rebase_outside_repo_refused() {
  assert_command "refuses a rebase it cannot check (no repository)" \
    "git rebase main" 2 "git-conventions.md" "$WORK"
}

# --- FR9 / AC7: fails closed ---------------------------------------------------------------------

test_missing_jq_blocks() {
  local stub out status
  stub="$(stub_path_missing jq)"
  printf 'blocks the command when jq is missing\n'
  out="$(printf '{"tool_name":"Bash","tool_input":{"command":"git status"}}' | PATH="$stub" "$HOOK" 2>&1)"
  status=$?
  if [ "$status" -ne 2 ]; then
    fail "expected exit 2, got $status. Output:
$out"
  elif ! printf '%s' "$out" | grep -qF "jq"; then
    fail "expected output to name jq. Output:
$out"
  elif ! printf '%s' "$out" | grep -qi 'install'; then
    fail "expected output to say how to install jq. Output:
$out"
  else
    pass
  fi
}

test_unparseable_input_blocks() {
  local out status
  printf 'blocks input that is not JSON\n'
  out="$(printf 'not json at all' | "$HOOK" 2>&1)"
  status=$?
  if [ "$status" -ne 2 ]; then
    fail "expected exit 2, got $status. Output:
$out"
  else
    pass
  fi
}

test_unterminated_quote_blocks() {
  assert_command "blocks a command whose quoting it cannot scan" \
    "git push --force \"unterminated" 2 "cannot scan"
}

# --- Trigger absent: allowed silently -------------------------------------------------------------

test_non_bash_tool_allowed() {
  local out status
  printf 'allows a non-Bash tool call\n'
  out="$(printf '{"tool_name":"Read","tool_input":{"file_path":"x"}}' | "$HOOK" 2>&1)"
  status=$?
  if [ "$status" -ne 0 ]; then
    fail "expected exit 0, got $status. Output:
$out"
  else
    pass
  fi
}

test_unrelated_bash_command_allowed() {
  assert_command "allows an unrelated Bash command" "ls -la" 0
}

test_non_git_mention_allowed() {
  assert_command "allows a non-git command mentioning a refused flag" "grep -rn -- --no-verify docs" 0
}

test_push_force_refused
test_push_f_refused
test_push_force_names_safer_alternative
test_push_short_cluster_with_f_refused
test_push_force_chained_refused
test_push_plus_refspec_refused
test_push_with_git_global_option_refused
test_push_force_with_lease_permitted
test_push_plain_permitted
test_reset_hard_refused
test_reset_soft_permitted
test_reset_path_permitted
test_commit_no_verify_refused
test_push_no_verify_refused
test_commit_short_n_refused
test_no_verify_inside_message_permitted
test_heredoc_message_permitted
test_amend_published_refused
test_amend_unpushed_permitted
test_amend_no_upstream_permitted
test_amend_follows_cd_refused
test_amend_follows_git_c_refused
test_amend_outside_repo_refused
test_rebase_with_upstream_refused
test_rebase_interactive_with_upstream_refused
test_rebase_no_upstream_permitted
test_rebase_outside_repo_refused
test_missing_jq_blocks
test_unparseable_input_blocks
test_unterminated_quote_blocks
test_non_bash_tool_allowed
test_unrelated_bash_command_allowed
test_non_git_mention_allowed

printf '\n%d passed, %d failed\n' "$PASSED" "$FAILED"
[ "$FAILED" -eq 0 ]
