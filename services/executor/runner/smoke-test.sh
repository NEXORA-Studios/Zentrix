#!/usr/bin/env bash
# Run the runner fixtures inside the real sandbox flags and print the JSON
# contract produced by each case. Requires a built image and a Linux host with
# the reviewed seccomp profile installed at /etc/zentrix/seccomp.json.
#
#   ./smoke-test.sh zentrix-runner:local
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
image="${1:-zentrix-runner:local}"
seccomp="${ZENTRIX_SECCOMP_PROFILE:-/etc/zentrix/seccomp.json}"

run_case() {
    local name="$1" fixture="$2"
    echo "== $name =="
    docker run --rm -i \
        --network=none \
        --read-only \
        --cap-drop=ALL \
        --security-opt="seccomp=$seccomp" \
        --security-opt=no-new-privileges:true \
        --user=65532:65532 \
        --memory=512m \
        --memory-swap=512m \
        --cpus=0.5 \
        --pids-limit=64 \
        --workdir=/workspace \
        --tmpfs=/workspace:rw,noexec,nosuid,nodev,size=256m,uid=65532,gid=65532,mode=0700 \
        --tmpfs=/tmp:rw,noexec,nosuid,nodev,size=32m,uid=65532,gid=65532,mode=0700 \
        "$image" test <"$here/fixtures/$fixture"
    echo
}

run_case "io-pass (expect passed, 100)" io-pass.json
run_case "io-partial (expect failed, 50)" io-partial.json
run_case "pytest-mixed (expect passed, 100)" pytest-mixed.json
