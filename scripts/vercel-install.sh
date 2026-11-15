#!/bin/sh
set -e
if [ -z "$GITHUB_ENGINE_TOKEN" ]; then
  echo "GITHUB_ENGINE_TOKEN is not set for this deployment" >&2
  exit 1
fi
AUTH="https://git:${GITHUB_ENGINE_TOKEN}@github.com/Opet-Studios/"
git config --global url."$AUTH".insteadOf "https://github.com/Opet-Studios/"
git config --global --add url."$AUTH".insteadOf "ssh://git@github.com/Opet-Studios/"
npm ci
