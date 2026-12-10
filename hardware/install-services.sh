#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Run as root (sudo ./hardware/install-services.sh)" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
SERVICE_USER="${SUDO_USER:-$(stat -c '%U' "${REPO_DIR}")}"
NPM_BIN="$(command -v npm || true)"
PYTHON_BIN="$(command -v python3 || true)"

if [[ -z "${NPM_BIN}" ]]; then
  echo "ERROR: npm not found in PATH" >&2
  exit 1
fi
if [[ -z "${PYTHON_BIN}" ]]; then
  echo "ERROR: python3 not found in PATH" >&2
  exit 1
fi

if [[ ! -d "${REPO_DIR}/server/node_modules" ]]; then
  echo "Installing server production dependencies..."
  su - "${SERVICE_USER}" -c "npm --prefix '${REPO_DIR}/server' ci --omit=dev"
fi

if [[ ! -f /etc/default/nyc-subway-matrix ]]; then
  cp "${REPO_DIR}/hardware/matrix.env.example" /etc/default/nyc-subway-matrix
  echo "Created /etc/default/nyc-subway-matrix"
fi

sed \
  -e "s|User=pi|User=${SERVICE_USER}|g" \
  -e "s|/home/pi/nyc-subway-led-sign|${REPO_DIR}|g" \
  -e "s|/usr/bin/npm|${NPM_BIN}|g" \
  "${REPO_DIR}/hardware/systemd/nyc-subway-proxy.service" \
  > /etc/systemd/system/nyc-subway-proxy.service

sed \
  -e "s|/home/pi/nyc-subway-led-sign|${REPO_DIR}|g" \
  -e "s|/usr/bin/python3|${PYTHON_BIN}|g" \
  "${REPO_DIR}/hardware/systemd/nyc-subway-matrix.service" \
  > /etc/systemd/system/nyc-subway-matrix.service

systemctl daemon-reload
systemctl enable --now nyc-subway-proxy.service
systemctl enable --now nyc-subway-matrix.service

echo "Installed and started nyc-subway-proxy.service and nyc-subway-matrix.service."
echo "Check logs with: journalctl -u nyc-subway-proxy -u nyc-subway-matrix -f"
