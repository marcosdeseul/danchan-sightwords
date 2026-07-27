#!/usr/bin/env bash
set -Eeuo pipefail

if (($# != 2)); then
  echo "Usage: $0 <health-url> <12-character-commit>" >&2
  exit 64
fi

health_url=$1
expected_commit=$2
poll_seconds=${SIGHT_WORDS_HEALTH_POLL_SECONDS:-10}
timeout_seconds=${SIGHT_WORDS_HEALTH_TIMEOUT_SECONDS:-600}
request_url=

[[ ${health_url} == https://* ]] || {
  echo "Health URL must use HTTPS." >&2
  exit 65
}
[[ ${expected_commit} =~ ^[0-9a-f]{12}$ ]] || {
  echo "Expected commit must be exactly 12 lowercase hexadecimal characters." >&2
  exit 65
}
[[ ${poll_seconds} =~ ^[0-9]+$ && ${timeout_seconds} =~ ^[0-9]+$ ]] || {
  echo "Health polling intervals must be non-negative integers." >&2
  exit 65
}

if [[ ${health_url} == *\?* ]]; then
  request_url="${health_url}&release=${expected_commit}"
else
  request_url="${health_url}?release=${expected_commit}"
fi

deadline=$((SECONDS + timeout_seconds))
while ((SECONDS <= deadline)); do
  response=$(
    curl \
      --fail \
      --silent \
      --show-error \
      --header 'Cache-Control: no-cache' \
      "${request_url}" 2>/dev/null || true
  )

  if jq -e --arg commit "${expected_commit}" \
    '.ok == true and .commit == $commit' <<<"${response}" >/dev/null 2>&1; then
    printf 'Routed production health reports commit %s.\n' "${expected_commit}"
    exit 0
  fi

  sleep "${poll_seconds}"
done

echo "Timed out waiting for routed production commit ${expected_commit}." >&2
exit 124
