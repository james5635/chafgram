# Chafgram — development tasks
# https://just.systems — run `just` or `just --list` to see everything.

set shell := ["bash", "-euo", "pipefail", "-c"]
set dotenv-load := true

backend_dir := "backend"
frontend_dir := "frontend"

mod backend "backend/justfile"
mod frontend "frontend/justfile"

# List available recipes
default:
    @just --list --list-submodules

# Generate GraphQL types/documents from the backend schema (frontend codegen)
generate: frontend::generate

# Install backend and frontend dependencies
install: backend::install frontend::install

# Install local git hooks (run once after cloning)
# The hook source is tracked in scripts/hooks/; this copies it into .git/hooks/.
bootstrap:
    #!/usr/bin/env bash
    set -euo pipefail
    hooks_dir="$(git rev-parse --git-path hooks)"
    src="{{justfile_directory()}}/scripts/hooks/pre-push"
    dest="$hooks_dir/pre-push"
    mkdir -p "$hooks_dir"
    if [ -e "$dest" ]; then
      if cmp -s "$src" "$dest"; then
        echo "pre-push: already installed"
      else
        echo "pre-push: $dest exists and differs from the repo hook; not overwriting" >&2
        echo "         resolve it manually, then re-run 'just bootstrap'" >&2
        exit 1
      fi
    else
      install -m 755 "$src" "$dest"
      echo "pre-push: installed -> $dest"
    fi
    echo "bootstrap complete — 'just verify' runs before every push"

# Check local toolchain (JDK 21, Node, pnpm, Docker, ffmpeg)
doctor:
    #!/usr/bin/env bash
    set -euo pipefail
    if java -version >/dev/null 2>&1; then
      raw=$(java -version 2>&1 | head -n1)
      major=$(printf '%s' "$raw" | grep -oE '(1\.)?[0-9]+' | head -n1 | sed -E 's/^1\.//')
      if [ "$major" = "21" ]; then
        echo "java: OK ($raw)"
      else
        echo "java: WARNING — $raw, but backend targets Java 21 (build.gradle.kts)"
      fi
    else
      echo "java: MISSING (need JDK 21)"
    fi
    command -v node >/dev/null && echo "node: $(node -v)" || echo "node: MISSING"
    command -v pnpm >/dev/null && echo "pnpm: $(pnpm -v)" || echo "pnpm: MISSING"
    command -v docker >/dev/null && echo "docker: $(docker --version)" || echo "docker: MISSING (needed by compose + Testcontainers)"
    command -v ffmpeg >/dev/null && echo "ffmpeg: $(ffmpeg -version 2>/dev/null | head -n1)" || echo "ffmpeg: MISSING (video processing only; images work without it)"
    echo "backend needs local infrastructure for dev — run it with: just infra-up (reset with: just seed)"
    echo "  (backend tests are hermetic — Testcontainers starts its own MySQL 8)"
    echo "  (compose.yaml dev defaults; override via git-ignored .env)"

# Start local infrastructure (MySQL 8.0 + Garage object storage) and wait until healthy
infra-up:
    docker compose up -d --wait mysql garage garage-init

# Stop local infrastructure
infra-down:
    docker compose down

# Apply Flyway migrations to the dev database (no data is touched)
migrate: infra-up
    cd "{{justfile_directory()}}/{{backend_dir}}" && ./gradlew -q :api:flywayMigrate

# Populate an empty, migrated dev database with fixtures. Use `just db-reset` first to reset.
# admin / members with password `chafgram-dev-password`; reusable demo invite token: demo-invite-token
seed: infra-up
    cd "{{justfile_directory()}}/{{backend_dir}}" && ./gradlew -q :seed:bootRun

# Drop all objects in the dev database schema (Flyway clean; WIPES ALL dev data)
db-reset: infra-up
    cd "{{justfile_directory()}}/{{backend_dir}}" && ./gradlew -q :api:flywayClean

# Run backend and frontend together (Ctrl-C stops both)
# Requires infrastructure — run `just infra-up` first.
[parallel]
dev: backend::dev frontend::dev

# Build backend jar (backend/api/build/libs/) and frontend production bundle
build: backend::build frontend::build

# Run backend and frontend tests (backend tests are hermetic — Testcontainers MySQL)
test: backend::test frontend::test

check: backend::check frontend::check

# Verify the repo is healthy: run just check, just test and just build
# (run before pushing or on a fresh clone)
verify: check test build

# Remove build artifacts in backend and frontend (not node_modules, not .agents, not sources)
clean: backend::clean frontend::clean

# Build the systemd-based dev container image from scripts/Dockerfile.dev
build-docker-dev:
    cd "{{justfile_directory()}}/scripts" && docker build -t chafgram-dev -f Dockerfile.dev .

# Start the dev container with the sysbox runtime (unprivileged, fully isolated)
# Reuses an existing container: starts it if stopped, no-op if already running.
start-docker-dev:
    #!/usr/bin/env bash
    set -euo pipefail
    if ! docker container inspect chafgram-dev >/dev/null 2>&1; then
      docker run -d --name chafgram-dev --runtime=sysbox-runc chafgram-dev
    elif [ "$(docker inspect -f '{{{{.State.Running}}' chafgram-dev)" = "true" ]; then
      echo "chafgram-dev is already running"
    else
      docker start chafgram-dev
    fi

# Open a shell in the running dev container
exec-docker-dev:
    docker exec -it chafgram-dev bash

# Remove the dev container and image (safe to run when they do not exist)
clean-docker-dev:
    docker rm -f chafgram-dev 2>/dev/null || true
    docker rmi chafgram-dev 2>/dev/null || true

