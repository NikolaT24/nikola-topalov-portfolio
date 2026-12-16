// From the root of NikolaT24/Eventy_OOP_Practicum at 178c0c87e8ff6dc8196c158a21378819b18b4f1c:
//   c++ -std=c++23 -O2 -Iinclude /path/to/eventy-batch-benchmark.cpp src/SeatingPlan.cpp src/Utils.cpp src/EventyException.cpp -o benchmark
//   ./benchmark
// This checkout already uses sorted search. To compare it with the original
// scan, build the same runner at c19300ca428d4995d5a296d6e24d6c28bbc8efba.
// Run each binary three times, alternating between them. Compare the median
// of the three results for each request size. Absolute times vary by machine.
#include "EventyException.h"
#include "SeatingPlan.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cstdint>
#include <iostream>
#include <random>
#include <set>
#include <stdexcept>
#include <vector>

using Clock = std::chrono::steady_clock;
using Seats = std::vector<Seat>;
constexpr int trial_count = 2'000;

void check_batches() {
    std::mt19937 rng{2026};
    constexpr int rows = 4;
    constexpr int columns = 7;

    for (int trial = 0; trial < trial_count; ++trial) {
        std::set<Seat> occupied;
        const int initial_count = rng() % 20;
        for (int i = 0; i < initial_count; ++i) {
            const int column = rng() % columns;
            const int row = rng() % rows;
            occupied.emplace(row, column);
        }

        Seats stored(occupied.begin(), occupied.end());
        auto plan = SeatingPlan::restore(
            SeatingMode::AssignedSeats, rows * columns, rows, columns,
            static_cast<int>(stored.size()), stored);

        Seats batch;
        const int request_count = rng() % 10;
        for (int i = 0; i < request_count; ++i) {
            const int column = static_cast<int>(rng() % (columns + 2)) - 1;
            const int row = static_cast<int>(rng() % (rows + 2)) - 1;
            batch.emplace_back(row, column);
        }
        if (trial % 4 == 0) batch = {{0, 0}, {1, 1}};
        if (trial % 9 == 0) batch = {{1, 2}, {1, 2}};
        if (trial % 15 == 0) batch = {{2, 3}};

        const std::set<Seat> unique(batch.begin(), batch.end());
        const bool valid_seats = std::all_of(batch.begin(), batch.end(), [&](const Seat& seat) {
            const auto [row, column] = seat;
            return row >= 0 && row < rows && column >= 0 && column < columns &&
                   !occupied.contains(seat);
        });
        const bool expected = !batch.empty() && unique.size() == batch.size() && valid_seats;
        if (plan.canReserve(batch) != expected) {
            throw std::runtime_error("Validation disagrees with the independent seat map.");
        }

        bool committed = false;
        try {
            plan.reserve(batch);
            committed = true;
        } catch (const InvalidStateException&) {
            // Validating a request and reserving it must agree, including on failure.
        }
        if (committed != expected) throw std::runtime_error("Commit and validation disagree.");
        if (committed) stored.insert(stored.end(), batch.begin(), batch.end());
        if (plan.getOccupiedSeats() != stored ||
            plan.getSoldCount() != static_cast<int>(stored.size())) {
            throw std::runtime_error("The reservation changed the wrong inventory.");
        }
    }
}

std::int64_t median_ns(int count, int iterations) {
    Seats used, request;
    for (int column = 0; column < count; ++column) {
        used.emplace_back(0, column);
        request.emplace_back(0, count + column);
    }
    std::mt19937 rng{42};
    std::shuffle(request.begin(), request.end(), rng);
    const auto plan = SeatingPlan::restore(
        SeatingMode::AssignedSeats, 2 * count, 1, 2 * count, count, used);
    if (!plan.canReserve(request)) throw std::runtime_error("Warm-up rejected free seats.");

    std::array<std::int64_t, 11> samples;
    for (auto& sample : samples) {
        int accepted = 0;
        const auto start = Clock::now();
        for (int i = 0; i < iterations; ++i) accepted += plan.canReserve(request);
        const auto elapsed = Clock::now() - start;

        if (accepted != iterations) throw std::runtime_error("Timed run rejected free seats.");
        sample = std::chrono::duration_cast<std::chrono::nanoseconds>(elapsed).count() / iterations;
    }
    std::sort(samples.begin(), samples.end());
    return samples[samples.size() / 2];
}

int main() {
    check_batches();
    std::cout << "{\"oracleCases\":" << trial_count << ",\"medianNs\":["
              << median_ns(64, 200) << ',' << median_ns(512, 20) << ',' << median_ns(4096, 3)
              << "]}\n";
}
