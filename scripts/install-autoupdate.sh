#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$UNIT_DIR"

cat > "$UNIT_DIR/cortex-okla-update.service" <<EOF
[Unit]
Description=Check and install Cortex-OKLA GitHub releases
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
WorkingDirectory=$ROOT
ExecStart=$ROOT/scripts/update.sh
EOF

cat > "$UNIT_DIR/cortex-okla-update.timer" <<'EOF'
[Unit]
Description=Daily Cortex-OKLA update check

[Timer]
OnBootSec=10m
OnUnitActiveSec=1d
RandomizedDelaySec=1h
Persistent=true

[Install]
WantedBy=timers.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now cortex-okla-update.timer
systemctl --user list-timers cortex-okla-update.timer --no-pager

if [[ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null || true)" != "yes" ]]; then
  echo "Note: systemd user timers may pause after logout. To keep updates running while logged out, an administrator can enable lingering with: sudo loginctl enable-linger $USER"
fi
