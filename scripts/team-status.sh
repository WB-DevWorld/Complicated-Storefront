#!/usr/bin/env bash
# Reads the launch repositories (read only) and prints what changed since a time.
# Usage: scripts/team-status.sh [since], for example: scripts/team-status.sh "35 minutes ago"
set -uo pipefail

since="${1:-35 minutes ago}"
cache="${TEAM_CACHE:-/tmp/team-status}"
base="https://github.com/WB-DevWorld"
failed=0
mkdir -p "$cache"

# repository | branch with the live status | status file
teams="
CETECH_Medusa|claude/project-thread-vemhgr|docs/handover/LAUNCH-STATUS.md
ContentDomains|status/launch-2026-12-26|LAUNCH-STATUS.md
CETECH-ERPNext|claude/launch-status|docs/status/LAUNCH_STATUS.md
AccessLobby|claude/project-thread-2wrvl3|docs/handoff/LAUNCH-STATUS.md
cetech-woocommerce-delivery-engine|status/launch-2026-12-26|LAUNCH-STATUS.md
cetech_commerce_bridge||
cetech_pim||
"

while IFS='|' read -r repo branch file; do
  [ -n "$repo" ] || continue
  dir="$cache/$repo.git"
  [ -d "$dir" ] || git init -q --bare "$dir"
  echo "== $repo"
  if git -C "$dir" fetch -q --depth 60 "$base/$repo" "+HEAD:refs/heads/default"; then
    git -C "$dir" log -1 --format='main: %h %cI %s' default
    git -C "$dir" log --since="$since" --format='  new: %h %s' default
  else
    echo "main: COULD NOT BE READ"; failed=1
  fi
  [ -n "$branch" ] || continue
  if git -C "$dir" fetch -q --depth 60 "$base/$repo" "+refs/heads/$branch:refs/heads/live"; then
    git -C "$dir" log -1 --format='live status: %h %cI' live
    git -C "$dir" show "live:$file" > "$cache/$repo.status.md" || { echo "live status: FILE MISSING"; failed=1; }
    # Any request addressed to this repository.
    grep -niE 'complicated|storefront team|next\.js (shop|store)' "$cache/$repo.status.md" | sed 's/^/  names us: /'
  else
    echo "live status: COULD NOT BE READ"; failed=1
  fi
done <<< "$teams"

echo "Status files saved in $cache"
exit "$failed"
