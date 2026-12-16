// Build: c++ -std=c++20 -O2 -pthread seat-race.cpp -o seat-race
// Run:   ./seat-race 4 100   (clients, trials per policy)
#include <atomic>
#include <barrier>
#include <charconv>
#include <iostream>
#include <string_view>
#include <thread>
#include <vector>

enum class Policy { split, compare_exchange };
struct Outcome { int acknowledgements; int owner; };

Outcome run_once(int clients, Policy policy) {
    std::atomic<int> owner{0};
    std::atomic<int> acknowledgements{0};
    std::barrier all_have_read{clients};
    std::vector<std::jthread> workers;
    workers.reserve(clients);
    for (int id = 1; id <= clients; ++id) {
        workers.emplace_back([&, id] {
            const bool saw_free = owner.load() == 0;
            all_have_read.arrive_and_wait();
            if (!saw_free) return;
            if (policy == Policy::split) {
                owner.store(id);
                acknowledgements.fetch_add(1);
            } else {
                int expected = 0;
                if (owner.compare_exchange_strong(expected, id))
                    acknowledgements.fetch_add(1);
            }
        });
    }
    for (auto& worker : workers) worker.join();
    return {acknowledgements.load(), owner.load()};
}

bool parse(std::string_view text, int& value) {
    const auto [end, error] = std::from_chars(text.data(), text.data() + text.size(), value);
    return error == std::errc{} && end == text.data() + text.size();
}
int main(int argc, char** argv) {
    int clients = 2, rounds = 25;
    if (argc > 3 || (argc > 1 && !parse(argv[1], clients)) ||
        (argc > 2 && !parse(argv[2], rounds)) || clients < 2 || clients > 4 ||
        rounds < 1 || rounds > 1000) {
        std::cerr << "Use seat-race [clients: 2..4] [rounds: 1..1000]\n";
        return 2;
    }
    int split_failures = 0, cas_failures = 0;
    for (int i = 0; i < rounds; ++i) {
        const auto split = run_once(clients, Policy::split);
        const auto cas = run_once(clients, Policy::compare_exchange);
        if (split.owner < 1 || split.owner > clients || cas.owner < 1 || cas.owner > clients) return 1;
        split_failures += split.acknowledgements > 1;
        cas_failures += cas.acknowledgements != 1;
    }
    std::cout << "{\"clients\":" << clients << ",\"rounds\":" << rounds
              << ",\"splitMultiple\":" << split_failures
              << ",\"casInvalid\":" << cas_failures << "}\n";
    return split_failures == rounds && cas_failures == 0 ? 0 : 1;
}
