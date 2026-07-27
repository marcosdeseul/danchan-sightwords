#!/usr/bin/env bash
set -Eeuo pipefail

if (($# != 2)); then
  echo "Usage: $0 <12-character-commit> <output-directory>" >&2
  exit 64
fi

commit_sha=$1
output_directory=$2

if [[ ! ${commit_sha} =~ ^[0-9a-f]{12}$ ]]; then
  echo "Commit must be exactly 12 lowercase hexadecimal characters." >&2
  exit 65
fi

mkdir -p "${output_directory}"
output_directory=$(cd "${output_directory}" && pwd)

image_tag="sight-words:${commit_sha}"
archive_path="${output_directory}/sight-words-${commit_sha}.tar"
checksum_path="${archive_path}.sha256"

docker buildx build \
  --platform linux/arm64 \
  --build-arg "SIGHT_WORDS_COMMIT=${commit_sha}" \
  --tag "${image_tag}" \
  --output "type=docker,dest=${archive_path}" \
  .

docker load --input "${archive_path}" >/dev/null
platform=$(docker image inspect --format '{{.Os}}/{{.Architecture}}' "${image_tag}")
revision=$(
  docker image inspect \
    --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' \
    "${image_tag}"
)

if [[ ${platform} != linux/arm64 ]]; then
  echo "Expected linux/arm64 image, found ${platform}." >&2
  exit 66
fi

if [[ ${revision} != "${commit_sha}" ]]; then
  echo "Expected image revision ${commit_sha}, found ${revision}." >&2
  exit 67
fi

sha256sum "${archive_path}" | awk '{print $1}' >"${checksum_path}"

printf 'image_tag=%s\n' "${image_tag}"
printf 'archive_path=%s\n' "${archive_path}"
printf 'checksum_path=%s\n' "${checksum_path}"
