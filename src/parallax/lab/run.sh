#!/usr/bin/env bash
# Everything after cluster creation targets a private kubeconfig and context.
set -euo pipefail
cd "$(dirname "$0")/.."
for binary in node kubectl kind docker tar; do
  command -v "$binary" >/dev/null || { echo "Missing $binary" >&2; exit 1; }
done
export KIND_EXPERIMENTAL_PROVIDER=docker
docker info >/dev/null
name="parallax-$(node -p "require('node:crypto').randomBytes(8).toString('hex')")"
image="parallax:$name"
work=$(mktemp -d)
export KUBECONFIG="$work/config"
owns_cluster=false
owns_image=false

cleanup() {
  local code=$?
  if "$owns_cluster"; then
    kind delete cluster --name "$name" >&2 || code=1
  fi
  if "$owns_image"; then
    docker image rm "$image" >/dev/null || code=1
  fi
  rm -rf "$work"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
existing=$(kind get clusters)
if grep -Fxq "$name" <<< "$existing" || docker image inspect "$image" >/dev/null 2>&1; then
  echo 'Unexpected name collision, aborting.' >&2
  exit 1
fi

# Send only the four runtime inputs to the Docker daemon.
tar -cf - lab/Dockerfile lab/server.mjs lab/driver.mjs src/checker.ts |
  docker build --tag "$image" --file lab/Dockerfile - >&2
owns_image=true
owns_cluster=true
kind create cluster --name "$name" --kubeconfig "$KUBECONFIG" --wait 120s >&2
kind load docker-image "$image" --name "$name" >&2

cluster() {
  kubectl --kubeconfig "$KUBECONFIG" --context "kind-$name" --namespace default "$@"
}
for role in east west; do
  sed "s|ROLE|$role|g; s|parallax:local|$image|g" lab/replica.yaml |
    cluster create -f - >&2
done
cluster wait --for=condition=Ready pod/east pod/west --timeout=120s >&2

# One recorder in east, one logical event counter, no cross-node clock assumptions.
cluster exec east -- node lab/driver.mjs --cluster > "$work/observations.ndjson"
for role in east west; do
  status=$(cluster get pod "$role" -o jsonpath='{.status.phase}/{.status.containerStatuses[0].restartCount}')
  if [[ "$status" != "Running/0" ]]; then
    echo "$role did not remain up. Discarding trial." >&2
    exit 1
  fi
done
test "$(wc -l < "$work/observations.ndjson")" -eq 2
cat "$work/observations.ndjson"
