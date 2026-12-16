# Engineering labs

The experiments can be reproduced without installing any npm packages. Use Node.js 24.3 or later. A C++20 compiler and native thread support are needed for the separate concurrency reproduction.

## Run

```sh
node scripts/run-labs.mjs race 4
node scripts/run-labs.mjs orient 0 0 134217728 134217727 268435457 268435455
node scripts/run-labs.mjs verify 42
node --test tests/*.test.mjs
node scripts/verify-native.mjs
```

The C++ harness is also standalone. Compile and run it independently with:

```sh
c++ -std=c++20 -O2 -pthread public/downloads/seat-race.cpp -o seat-race
./seat-race 4 100
```

## Concurrency

Each client first observes the owner and then attempts one commit. A split read and write allows multiple confirmations for one seat. The compare-exchange model atomically tests the current owner at commit. A depth-first traversal generates all legal orderings in this finite model. A schedule fails if it produces more than one confirmation. With four clients, 2,160 of 2,520 orderings break the split-check invariant. The atomic claim has zero violations. Counts are exhaustive in this model and are not estimates of real scheduling probabilities.

The independent C++20 implementation uses real threads, one atomic owner and a barrier that forces all clients to finish their initial read before attempting to commit. The winner's ID depends on the scheduler. The number of confirmations is the invariant. The test runner checks 100 forced executions per policy for each of two, three and four clients, then removes its temporary binary. Scope is one seat, with no release, persistence, payment or distributed lock.

## Integer orientation

Each coordinate lies in the closed interval [-1000000000, 1000000000]. Invalid values are rejected. The filtered determinant uses the first error bound from Jonathan Richard Shewchuk's orientation predicate. The program recomputes an uncertain sign using BigInt on the original integer coordinates. The fast path guarantees the sign. Full magnitudes shown in the lab are computed independently for inspection. The guard does not accept unbounded integer or floating-point inputs.

For n = 2^27, use A=(0,0), B=(n,n-1), C=2B+k(1,1). The integer determinant is k; in this example the direct binary64 evaluation yields zero for k in {-1,0,1}. A separate BigInt shoelace expression checks all 15,625 ordered triples on the 5-by-5 lattice and two seeded sets of 4,096 cases each. Seed 42 yields 23,817 comparisons, 1,318 naïve sign errors, 6,752 exact fallbacks and zero certified sign errors. The adversarial family is deliberately oversampled.

The browser runs the full verifier in a module worker when supported. Each study has a link encoding its current inputs. The website pre-renders a reference run so its diagrams and outcomes are also readable without JavaScript.

- [Primary source for geometric predicates](https://www.cs.cmu.edu/~quake/robust.html)
- [C++ atomic operations](https://eel.is/c++draft/atomics.types.operations)



## Data structures

`src/structures/model.ts` records a snapshot for each pointer save, link rewrite and advance during reversal. Node IDs stay attached to their original allocations so repeated values can be traced. Search and insertion use one ordered comparison at each visited tree node. Re-run the TypeScript checks with `node --test tests/structures.test.mjs`. Run `node scripts/verify-native.mjs` to compile and exercise the standalone C++ programs, including `public/downloads/structures-reference.cpp`.

### Cycle detection

`src/structures/cycle.ts` runs Floyd’s and Brent’s algorithms against the same addresses. Detection and recovery have separate counters. One read follows one node’s next field, including a read that returns null. A visited-address reference in `tests/cycle.test.mjs` checks the entry and period for every valid shape from zero to nine nodes.

### Persistent reservations

`src/structures/persistent.ts` stores occupied-seat counts in an immutable eight-leaf segment tree. A successful edit creates a root and three descendants, retaining references to the remaining eleven nodes. An inclusive range query adds counts from disjoint covered intervals. `tests/persistent.test.mjs` checks every interval and every single-seat operation for all 256 occupancy masks, plus identity and parent preservation across branches.
