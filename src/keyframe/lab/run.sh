#!/usr/bin/env bash
# A private kubeconfig and unique cluster name keep all writes off existing clusters.
set -euo pipefail
cd "$(dirname "$0")"

usage() {
  echo 'Usage: bash lab/run.sh [--auth [early|deferred] [--dogstatsd]]' >&2
  exit 2
}
if (( $# )); then
  [[ "$1" == --auth ]] || usage
  case $# in
    1) ;;
    2) [[ "$2" == early || "$2" == deferred || "$2" == --dogstatsd ]] || usage ;;
    3) [[ ( "$2" == early || "$2" == deferred ) && "$3" == --dogstatsd ]] || usage ;;
    *) usage ;;
  esac
fi

for binary in node kubectl kind docker; do
  command -v "$binary" >/dev/null || { echo "Missing $binary" >&2; exit 1; }
done
export KIND_EXPERIMENTAL_PROVIDER=docker
docker info >/dev/null
name="keyframe-$(node -p "require('node:crypto').randomBytes(8).toString('hex')")"
image="keyframe-probe:$name"
work=$(mktemp -d)
export KUBECONFIG="$work/config"
owns_cluster=false
owns_image=false
cleanup() {
  local code=$?
  if "$owns_cluster"; then
    kind delete cluster --name "$name" || code=1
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
docker build --tag "$image" .
owns_image=true
owns_cluster=true
kind create cluster --name "$name" --kubeconfig "$KUBECONFIG" --wait 120s
kind load docker-image "$image" --name "$name"

k() {
  kubectl --kubeconfig "$KUBECONFIG" --context "kind-$name" --namespace default "$@"
}
pods() {
  k get pods -l app=keyframe -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}'
}
observe() {
  local stage=$1 pod=$2 expected=$3 current="" started=$SECONDS
  while (( SECONDS - started < 180 )); do
    current=$(k logs "$pod" --tail=1 --request-timeout=10s)
    if [[ "$current" == "$expected" ]]; then
      if [[ $(k get pod "$pod" -o jsonpath='{.status.containerStatuses[0].restartCount}') != 0 ]]; then
        echo 'Unexpected container restart. Discarding trial.' >&2
        exit 1
      fi
      printf '%-12s +%3ds  %s\n' "$stage" "$((SECONDS - origin))" "$current"
      return
    fi
    sleep 2
  done
  echo "Timed out waiting for $stage. No conclusion drawn." >&2
  exit 1
}

# These two fixed fixture labels are the only inputs supported by the probe.
k create secret generic rotation --from-literal=marker=demo-copper
if [[ "${1:-}" == --auth ]]; then
  shift
  sed -e "s|keyframe-probe:local|$image|" \
      -e '/- name: probe/a\
          command: ["node", "worker.mjs"]' deployment.yaml | k create -f -
  node auth.mjs --kind "$name" "$@"
  exit
fi
sed "s|keyframe-probe:local|$image|" deployment.yaml | k create -f -
k rollout status deployment/keyframe --timeout=120s
initial=$(pods)
origin=$SECONDS
observe startup "$initial" '{"volume":"old","loaded":"old","environment":"old","subPath":"old"}'

k patch secret rotation --type=merge -p '{"stringData":{"marker":"demo-iris"}}'
observe projected "$initial" '{"volume":"new","loaded":"old","environment":"old","subPath":"old"}'

# Node runs directly as PID 1 and handles SIGHUP without restarting.
k exec "$initial" -- node -e 'process.kill(1, "SIGHUP")'
observe reloaded "$initial" '{"volume":"new","loaded":"new","environment":"old","subPath":"old"}'

k rollout restart deployment/keyframe
k rollout status deployment/keyframe --timeout=120s
replacement=$(pods | grep -Fxv "$initial")
observe replaced "$replacement" '{"volume":"new","loaded":"new","environment":"new","subPath":"new"}'
