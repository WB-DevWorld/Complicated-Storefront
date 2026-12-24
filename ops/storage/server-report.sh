#!/usr/bin/env bash
# Read-only storage report for one server. It deletes, changes and restarts nothing.
# It prints sizes, counts, dates and names of Docker images and volumes. It prints no file
# contents, environment values, addresses or keys. Run as root; takes one to five minutes.
export LC_ALL=C
nice -n 19 true 2>/dev/null && N="nice -n 19" || N=""
command -v ionice >/dev/null && N="$N ionice -c3"
h() { printf '\n== %s\n' "$*"; }
d() { [ -d "$1" ] && printf '%8s  %s\n' "$($N du -xsh "$1" 2>/dev/null | cut -f1)" "$1"; return 0; }

h "Report $(date -u +%FT%TZ)"
. /etc/os-release 2>/dev/null; echo "${PRETTY_NAME:-unknown}, kernel $(uname -r), $(uptime -p 2>/dev/null)"
h "Disks";  df -hT  -x tmpfs -x devtmpfs -x overlay -x squashfs
h "Inodes"; df -hi  -x tmpfs -x devtmpfs -x overlay -x squashfs
h "Largest folders (this disk only)"
$N du -xh -d2 / 2>/dev/null | sort -rh | head -25
h "Known places"
for p in /var/log /var/log/journal /var/cache/apt /var/lib/apt /var/crash /var/lib/systemd/coredump /tmp /var/tmp \
  /var/lib/docker /var/lib/containerd /etc/dokploy /etc/dokploy/logs /etc/dokploy/compose /etc/dokploy/applications /var/backups /root /home /snap; do d "$p"; done
for p in /opt/*/ /srv/*/; do d "${p%/}"; done
echo "Swap:"; swapon --show=NAME,TYPE,SIZE,USED 2>/dev/null
echo "Kernels installed: $(dpkg -l 'linux-image-[0-9]*' 2>/dev/null | grep -c '^ii')"
h "Deleted files still held open"
command -v lsof >/dev/null && lsof -nP +L1 2>/dev/null | awk 'NR>1&&$7~/^[0-9]+$/&&!s[$2 $9]++{n++;t+=$7} END{printf "%d files, %.1f MB\n",n,t/1048576}' || echo "lsof is not installed"

if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
  h "Docker"; docker version --format 'Engine {{.Server.Version}}'; docker info --format 'Storage {{.Driver}}, default log driver {{.LoggingDriver}}'
  echo "Build-cache and log settings in daemon.json:"
  python3 - <<'PY' 2>/dev/null || echo "none, or not readable"
import json
c=json.load(open("/etc/docker/daemon.json"))
print(json.dumps({k:c[k] for k in ("builder","log-driver","log-opts","live-restore") if k in c}))
PY
  h "Docker totals"; docker system df
  h "Images by name: count, newest, sizes (layers are shared, so sizes do not add up)"
  docker image ls --format '{{.Repository}}\t{{.CreatedAt}}\t{{.Size}}' | sed -E 's#^[^/	]*[.:][^/	]*/##' |
    awk -F'\t' '{n[$1]++; if(!($1 in f)){f[$1]=substr($2,1,10); z[$1]=$3}} END{for(k in n)printf "%4d  %s  %8s  %s\n",n[k],f[k],z[k],k}' | sort -rn | head -40
  echo "Images no container uses:"; used=$(docker ps -aq | xargs -r docker inspect -f '{{.Image}}' | sort -u)
  docker image ls -a --no-trunc --format '{{.ID}}' | sort -u | grep -vxF "${used:-none}" | wc -l
  h "Volumes: links, size, created, project, name"
  docker system df -v --format '{{range .Volumes}}{{.Links}}|{{.Size}}|{{.Name}}{{println}}{{end}}' | grep . | while IFS='|' read -r l s v; do
    m=$(docker volume inspect -f '{{slice .CreatedAt 0 10}} {{with index .Labels "com.docker.compose.project"}}{{.}}{{else}}-{{end}}' "$v" 2>/dev/null)
    case "$v" in *[!0-9a-f]*) ;; ????????????????????????????????????????????????????????????????) v="anonymous-${v:0:12}";; esac
    printf '%s  %9s  %s  %s\n' "$l" "$s" "$m" "$v"
  done | sort -k2,2 -rh | head -120
  h "Stopped containers"; docker ps -a -f status=exited -f status=created -f status=dead --format '{{.Size}}  {{.Status}}  {{.Names}}' -s | head -40
  h "Container logs: largest"; $N find "$(docker info -f '{{.DockerRootDir}}')/containers" -name '*-json.log*' -printf '%s %f\n' 2>/dev/null | sort -rn | head -8 |
    while read -r b f; do printf '%6d MB  %s\n' $((b/1048576)) "$(docker inspect -f '{{.Name}}' "${f%%-json*}" 2>/dev/null)"; done
  h "Build cache by kind and last use"
  docker system df -v --format '{{range .BuildCache}}{{.CacheType}}|{{.Size}}|{{.LastUsedSince}}|{{.InUse}}{{println}}{{end}}' | grep . | awk -F'|' '
    function b(s){x=s+0;return s~/GB/?x*1e3:s~/MB/?x:s~/kB/?x/1e3:x/1e6}
    {a=$3~/(week|month|year)/?"over a week":$3~/day/?"days":"today";k=$1" / "a;n[k]++;t[k]+=b($2)} END{for(k in n)printf "%8.0f MB  %4d  %s\n",t[k],n[k],k}' | sort -rn
fi
h "Timers that may clean or back up"; systemctl list-timers --all --no-legend 2>/dev/null | grep -oE '[A-Za-z0-9_@.-]+\.timer' | sort -u | tr '\n' ' '; echo
h "Finished. Nothing was changed."
