#!/usr/bin/env bash
set -Eeuo pipefail

image="${1:?Provide an immutable release image}"
public_origin="${2:?Provide the public HTTPS origin}"
registry_user="${3:-}"
image_pattern='^ghcr\.io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$'
[[ "$image" =~ $image_pattern ]] || { echo 'Invalid release image.' >&2; exit 1; }
[[ "$public_origin" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?$ ]] || { echo 'Invalid public HTTPS origin.' >&2; exit 1; }
[[ -s .env.production ]] || { echo 'Configure .env.production on the deployment server first.' >&2; exit 1; }
for required in docker curl flock; do command -v "$required" >/dev/null || { echo "Missing server command: $required" >&2; exit 1; }; done
exec 9>.deploy.lock
flock -n 9 || { echo 'Another deployment is running.' >&2; exit 1; }

previous=$(cat .deployed-image 2>/dev/null || true)
switched=0
registry_directory=''
export XMARKET_IMAGE="$image"
compose() {
  docker compose --project-name xmarket --env-file .env.production \
    -f compose.production.yml -f deploy/compose.release.yml "$@"
}
cleanup() {
  if [[ -n "$registry_directory" ]]; then
    rm -f "$registry_directory/config.json"
    rmdir "$registry_directory" 2>/dev/null || true
  fi
}
failure() {
  local status="$1"
  trap - ERR HUP INT TERM
  set +e
  echo 'Release failed.' >&2
  if [[ "$switched" == 1 && "$previous" =~ $image_pattern && "$previous" != "$image" ]]; then
    echo 'Restoring the previous application image; database migrations are retained.' >&2
    export XMARKET_IMAGE="$previous"
    if compose up -d --no-build --no-deps --wait --wait-timeout 180 web worker; then
      echo 'Previous application image restored.' >&2
    else
      echo 'Application rollback failed; check the service status.' >&2
    fi
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'failure "$?"' ERR
trap 'failure 129' HUP
trap 'failure 130' INT
trap 'failure 143' TERM

if [[ -n "$registry_user" ]]; then
  registry_directory=$(mktemp -d "${TMPDIR:-/tmp}/xmarket-registry.XXXXXXXX")
  export DOCKER_CONFIG="$registry_directory"
  docker login ghcr.io --username "$registry_user" --password-stdin >/dev/null
fi
compose config --quiet
compose pull migrate web worker
compose run --rm --no-deps migrate node scripts/check-production.mjs
compose up -d --no-build --wait --wait-timeout 120 postgres redis
compose run --rm --no-deps migrate
switched=1
compose up -d --no-build --no-deps --wait --wait-timeout 180 web worker proxy

healthy=0
for _ in {1..20}; do
  status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
    --max-time 5 "$public_origin/api/ready" || true)
  if [[ "$status" == 200 ]]; then healthy=1; break; fi
  sleep 3
done
[[ "$healthy" == 1 ]] || { echo 'Public readiness check failed.' >&2; false; }
compose exec -T web node scripts/smoke-deployment.mjs "$public_origin"
printf '%s\n' "$image" > .deployed-image.tmp
mv .deployed-image.tmp .deployed-image
echo 'Release deployed successfully.'
