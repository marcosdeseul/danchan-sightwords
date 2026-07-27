#!/usr/bin/env sh
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <image-tag> <archive-path>" >&2
  exit 64
fi

image_tag=$1
archive_path=$2
checksum_path=${archive_path}.sha256
commit_sha=${image_tag#sight-words:}

if [ "$image_tag" != "sight-words:${commit_sha}" ] ||
  ! printf '%s\n' "$commit_sha" | grep -Eq '^[0-9a-f]{12}$'; then
  echo "Image tag must be sight-words:<12-character-lowercase-commit>." >&2
  exit 65
fi

docker buildx build \
  --platform linux/arm64 \
  --build-arg "SIGHT_WORDS_COMMIT=${commit_sha}" \
  --load \
  --tag "$image_tag" \
  .

revision=$(
  docker image inspect \
    --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' \
    "$image_tag"
)
[ "$revision" = "$commit_sha" ] || {
  echo "Image revision does not match ${commit_sha}." >&2
  exit 67
}

docker save --output "$archive_path" "$image_tag"

if command -v shasum >/dev/null 2>&1; then
  checksum=$(shasum -a 256 "$archive_path" | awk '{print $1}')
elif command -v sha256sum >/dev/null 2>&1; then
  checksum=$(sha256sum "$archive_path" | awk '{print $1}')
else
  echo "Neither shasum nor sha256sum is available" >&2
  exit 69
fi

printf '%s\n' "$checksum" >"$checksum_path"

echo "Created $archive_path containing $image_tag"
echo "Created $checksum_path"
