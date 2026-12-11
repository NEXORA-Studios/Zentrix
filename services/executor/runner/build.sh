#!/usr/bin/env bash
# Build the ZENTRIX runner image and print the digest to pin in
# managed_environments.image_digest.
#
#   ./build.sh                       # builds zentrix-runner:local
#   ./build.sh registry.example/zr:1 # also tags a registry name
#   PUSH=1 ./build.sh registry.example/zr:1
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
image="${1:-zentrix-runner:local}"

docker build --pull=false -t "$image" "$here"

if [ "${PUSH:-0}" = "1" ]; then
    docker push "$image"
    repo_digest="$(docker image inspect --format '{{index .RepoDigests 0}}' "$image" 2>/dev/null || true)"
    echo "repo digest: ${repo_digest:-<none>}"
fi

digest="$(docker image inspect --format '{{.Id}}' "$image")"
echo "image:  $image"
echo "digest: $digest"
echo
echo "Register it with:"
echo "  update public.managed_environments set image_digest = '$digest' where environment_key = '<key>';"
