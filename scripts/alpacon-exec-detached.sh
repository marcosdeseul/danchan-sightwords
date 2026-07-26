#!/usr/bin/env bash
set -Eeuo pipefail

if (($# < 3)); then
  printf 'Usage: %s <username> <server> <command> [args...]\n' "$0" >&2
  exit 2
fi

readonly DEPLOY_USERNAME=$1
readonly TARGET_SERVER=$2
shift 2

readonly POLL_SECONDS=${SIGHT_WORDS_ALPACON_POLL_SECONDS:-10}
readonly TIMEOUT_SECONDS=${SIGHT_WORDS_ALPACON_TIMEOUT_SECONDS:-600}

[[ ${POLL_SECONDS} =~ ^[0-9]+$ ]] ||
  {
    printf 'SIGHT_WORDS_ALPACON_POLL_SECONDS must be a non-negative integer\n' >&2
    exit 2
  }
[[ ${TIMEOUT_SECONDS} =~ ^[1-9][0-9]*$ ]] ||
  {
    printf 'SIGHT_WORDS_ALPACON_TIMEOUT_SECONDS must be a positive integer\n' >&2
    exit 2
  }

submit_json=$(
  alpacon --output json exec \
    --detach \
    -u "${DEPLOY_USERNAME}" \
    "${TARGET_SERVER}" \
    -- \
    "$@"
)
job_id=$(jq -er '.job_id | select(type == "string" and length > 0)' \
  <<<"${submit_json}") ||
  {
    printf 'Alpacon did not return a detached job ID\n' >&2
    exit 1
  }

printf 'Alpacon command submitted: %s\n' "${job_id}"
deadline=$((SECONDS + TIMEOUT_SECONDS))

while ((SECONDS < deadline)); do
  set +e
  command_output=$(alpacon exec logs "${job_id}" 2>&1)
  command_status=$?
  set -e

  if [[ ${command_output} == *"command is still running (status:"* ]] ||
    [[ ${command_output} == *"command is awaiting approval (status:"* ]]; then
    sleep "${POLL_SECONDS}"
    continue
  fi

  if [[ ${command_output} =~ Request\ was\ throttled\.\ Expected\ available\ in\ ([0-9]+)\ seconds\. ]]; then
    retry_seconds=${BASH_REMATCH[1]}
    remaining_seconds=$((deadline - SECONDS))
    if ((retry_seconds >= remaining_seconds)); then
      break
    fi
    sleep "${retry_seconds}"
    continue
  fi

  [[ -z ${command_output} ]] || printf '%s\n' "${command_output}"
  exit "${command_status}"
done

printf 'Timed out waiting for Alpacon command %s\n' "${job_id}" >&2
exit 124
