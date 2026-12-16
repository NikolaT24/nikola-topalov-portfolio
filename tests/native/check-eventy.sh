#!/usr/bin/env bash
# Verify Eventy's current implementation, with an optional baseline comparison.
set -euo pipefail

current=${1:?Pass the current Eventy checkout, optionally followed by the historical checkout}
portfolio=$(cd -- "$(dirname -- "$0")/../.." && pwd)
downloads="$portfolio/public/downloads"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

# Keep all build products and the demo database out of both source checkouts.
mkdir "$scratch/current"
cp -R "$current"/{Makefile,src,include,tests} "$scratch/current/"
cmp "$downloads/SeatingPlan.cpp" "$scratch/current/src/SeatingPlan.cpp"
cmp "$downloads/eventy-reservations-check.cpp" "$scratch/current/tests/seating.cpp"

compile_benchmark() (
    cd "$1"
    "${CXX:-c++}" -std=c++23 -O2 -Iinclude "$downloads/eventy-batch-benchmark.cpp" \
        src/SeatingPlan.cpp src/Utils.cpp src/EventyException.cpp -o benchmark
)

(
    cd "$scratch/current"
    make -j2 test
    printf '%s\n' help list-upcoming-events exit | ./eventy > session.log
    grep -Fq 'Data saved. Goodbye.' session.log
    if grep -Fq 'Unknown command' session.log; then
        cat session.log
        exit 1
    fi
)
compile_benchmark "$scratch/current"

if (( $# > 1 )); then
    mkdir "$scratch/original"
    git -C "$2" archive c19300ca428d4995d5a296d6e24d6c28bbc8efba | tar -x -C "$scratch/original"
    compile_benchmark "$scratch/original"
fi

for run in 1 2 3; do
    if (( $# > 1 )); then
        printf 'Original %s ' "$run"
        "$scratch/original/benchmark"
    fi
    printf 'Current %s ' "$run"
    "$scratch/current/benchmark"
done
