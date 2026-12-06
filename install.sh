#!/usr/bin/env bash
# Installs the NodeJS QuickInstall app, nginx templates and v-add-pm2-app into HestiaCP.
# Must run as root (e.g. `sudo ./install.sh`). Safe to re-run.
# HESTIA_DIR can be overridden (used for testing against a temporary tree).
set -euo pipefail

HESTIA_DIR="${HESTIA_DIR:-/usr/local/hestia}"

BLUE="\e[34m"
GREEN="\e[32m"
ENDCOLOR="\e[0m"
START="[${GREEN}JLFdzDev/${ENDCOLOR}${BLUE}hestiacp-nodejs${ENDCOLOR}]"

echo -e "${GREEN}       ____    ______    __      ____           
      / / /   / ____/___/ /___  / __ \___ _   __
 __  / / /   / /_  / __  /_  / / / / / _ \ | / /
/ /_/ / /___/ __/ / /_/ / / /_/ /_/ /  __/ |/ / 
\____/_____/_/    \__,_/ /___/_____/\___/|___/${ENDCOLOR}"

echo -e "${BLUE}┬ ┬┌─┐┌─┐┌┬┐┬┌─┐┌─┐┌─┐   ┌┐┌┌─┐┌┬┐┌─┐ ┬┌─┐
├─┤├┤ └─┐ │ │├─┤│  ├─┘───││││ │ ││├┤  │└─┐
┴ ┴└─┘└─┘ ┴ ┴┴ ┴└─┘┴     ┘└┘└─┘─┴┘└─┘└┘└─┘${ENDCOLOR}"

echo -e "───────────────────────────────────────────────"

if [ "${EUID:-$(id -u)}" -ne 0 ]; then
  echo "Error: install.sh must be run as root (try: sudo ./install.sh)" >&2
  exit 1
fi

if [ ! -d "${HESTIA_DIR}" ]; then
  echo "Error: ${HESTIA_DIR} not found. Is HestiaCP installed?" >&2
  exit 1
fi

cd "$(dirname "${BASH_SOURCE[0]}")"

APP_DEST="${HESTIA_DIR}/web/src/app/WebApp/Installers"
TPL_DEST="${HESTIA_DIR}/data/templates/web/nginx"
BIN_DEST="${HESTIA_DIR}/bin"

mkdir -p "${APP_DEST}" "${TPL_DEST}" "${BIN_DEST}"

# Replace any previous copy so re-running never leaves stale or nested files.
rm -rf "${APP_DEST}/NodeJs"
cp -r quickinstall-app/NodeJs "${APP_DEST}/"
echo -e "${START} Copy QuickInstall App ✅"

install -m 644 templates/NodeJS.tpl templates/NodeJS.stpl "${TPL_DEST}/"
echo -e "${START} Copy Templates ✅"

find "${APP_DEST}/NodeJs" -type d -exec chmod 755 {} +
find "${APP_DEST}/NodeJs" -type f -exec chmod 644 {} +
echo -e "${START} Templates and QuickInstall App Permissions changed ✅"

install -m 755 bin/v-add-pm2-app "${BIN_DEST}/v-add-pm2-app"
echo -e "${START} Add pm2 manager to ${BIN_DEST} ✅"
