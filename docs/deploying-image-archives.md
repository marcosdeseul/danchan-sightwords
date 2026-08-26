# Deploying Docker images to the UTM VM

> **Retired.** Production was permanently retired on 2026-08-26. The VM,
> Cloudflare tunnel, and Alpacon pipeline described below no longer exist, and
> the `scripts/` and `ops/` files referenced here were removed in the same
> change. Both remain recoverable at commit `b3e2ebc`. This document is kept
> for reference only; nothing in it is safe to follow as-is.

This guide covers manual and recovery application releases. Routine releases
may also use the restricted workflow in
[Deploying with GitHub Actions](deploying-with-github-actions.md). For
replacement of the whole Ubuntu guest, including PostgreSQL restore, Alpamon
commissioning, backups, and Cloudflare reconnection, follow the
[environment rebuild runbook](rebuilding-the-utm-environment.md).

## Decision

For the first production deployment, the Mac builds the application image and
transfers it to the Ubuntu VM through UTM's shared folder. The VM loads and
runs that image; it does **not** clone or pull the application repository.

This keeps the VM simple and avoids giving it a GitHub deploy key or other
repository credential. It also moves CPU- and memory-intensive image builds
off the 2-CPU, 2 GB VM and onto the Mac mini.

The automatic workflow transfers the same archive format directly through
Alpacon. It does not introduce a registry, VM repository credentials, or a
self-hosted runner.

## What crosses the Mac-to-VM boundary

```text
Mac                                      Ubuntu VM
---                                      ---------
Docker build (linux/arm64)               /mnt/utm/<archive>.tar
        |                                        |
docker save -> UTM shared folder ------> docker load
                                                 |
                                      Compose starts that exact image
```

The application image contains the built frontend, Node.js server, and database
migration files. It does not contain production secrets or PostgreSQL data:

- `.env.production` stays only on the VM and holds the database password and
  session secret.
- PostgreSQL data stays in the VM's named Docker volume.
- Cloudflare's tunnel token is added later, only when publishing the service.

## Version images with Git commit hashes

Build only from a clean, committed checkout. Use the full commit hash (or a
consistent 12-character short hash) in both the image tag and archive name.
That gives every deployment an unambiguous source version and makes rollback a
matter of selecting the previous image tag.

On the Mac, from the repository root:

```bash
git status --short
git rev-parse --verify HEAD

COMMIT_SHA=$(git rev-parse --short=12 HEAD)
IMAGE_TAG="sight-words:${COMMIT_SHA}"
ARCHIVE_PATH="/Users/marco/dev/utm/sight-words-game/sight-words-${COMMIT_SHA}.tar"

./scripts/build-image-archive.sh "$IMAGE_TAG" "$ARCHIVE_PATH"
```

The build script also writes `${ARCHIVE_PATH}.sha256`. Keep and transfer that
checksum sidecar with the archive; the replacement-VM setup script requires it
before loading an image during disaster recovery.

The script passes the same 12-character commit into the image as
`SIGHT_WORDS_COMMIT` and the `org.opencontainers.image.revision` label. It
rejects a tag that does not use the exact `sight-words:<12-character-commit>`
format. Verify the revision label before loading or switching a manual release.

`git status --short` must produce no output before using the commit hash as the
version. Otherwise the image could contain code that does not match its tag.

The script builds a Linux ARM64 image explicitly. This matters because the Mac
mini and Ubuntu VM are both ARM64, while Docker images must still target the
Linux operating system used inside the VM.

## Load and deploy on the VM

Use an approved Alpacon work session that permits the required Docker commands.
The commands below will be used after the initial deployment directory and
secrets have been created in `/opt/sight-words`.

```bash
sudo docker load --input /mnt/utm/sight-words-<commit-sha>.tar

cd /opt/sight-words
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  up -d --no-build
```

Set `APP_IMAGE=sight-words:<commit-sha>` in `/opt/sight-words/.env.production`
before starting Compose. The production Compose file has `pull_policy: never`,
so it uses the image just loaded from the shared folder and never attempts to
contact a container registry.

The application runs its database migrations during startup, after PostgreSQL
passes its health check. Back up the database before deploying a version that
introduces a new migration.

## Verify and roll back

Verify the loaded image and services:

```bash
sudo docker image inspect sight-words:<commit-sha>
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  ps
```

The private and routed health responses include the same commit:

```json
{"ok":true,"commit":"<commit-sha>"}
```

For rollback, load the previous archive, set `APP_IMAGE` back to the previous
commit hash, and run the same `docker compose ... up -d --no-build` command.
The PostgreSQL volume is not replaced during either deploy or rollback.

Keep at least the currently running archive and the immediately previous known-
good archive on the Mac until a container registry is introduced.
