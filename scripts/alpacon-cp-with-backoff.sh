#!/usr/bin/env bash
set -Eeuo pipefail

if (($# != 3)); then
  printf 'Usage: %s <username> <source> <server:destination>\n' "$0" >&2
  exit 2
fi

readonly DEPLOY_USERNAME=$1
readonly SOURCE_PATH=$2
readonly DESTINATION=$3
readonly TIMEOUT_SECONDS=${SIGHT_WORDS_ALPACON_UPLOAD_TIMEOUT_SECONDS:-1200}

[[ ${TIMEOUT_SECONDS} =~ ^[1-9][0-9]*$ ]] ||
  {
    printf 'SIGHT_WORDS_ALPACON_UPLOAD_TIMEOUT_SECONDS must be a positive integer\n' >&2
    exit 2
  }

deadline=$((SECONDS + TIMEOUT_SECONDS))

while ((SECONDS < deadline)); do
  set +e
  copy_output=$(
    alpacon cp \
      -u "${DEPLOY_USERNAME}" \
      "${SOURCE_PATH}" \
      "${DESTINATION}" 2>&1
  )
  copy_status=$?
  set -e

  if ((copy_status == 0)); then
    [[ -z ${copy_output} ]] || printf '%s\n' "${copy_output}"
    exit 0
  fi

  if [[ ${copy_output} =~ Request\ was\ throttled\.\ Expected\ available\ in\ ([0-9]+)\ seconds\. ]]; then
    retry_seconds=${BASH_REMATCH[1]}
    remaining_seconds=$((deadline - SECONDS))
    if ((retry_seconds >= remaining_seconds)); then
      break
    fi
    printf 'Alpacon throttled upload; retrying in %s seconds.\n' \
      "${retry_seconds}" >&2
    sleep "${retry_seconds}"
    continue
  fi

  [[ -z ${copy_output} ]] || printf '%s\n' "${copy_output}" >&2
  exit "${copy_status}"
done

printf 'Timed out waiting to upload %s through Alpacon\n' "${SOURCE_PATH}" >&2
exit 124
