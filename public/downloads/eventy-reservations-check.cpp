#include "EventyException.h"
#include "SeatingPlan.h"
#include "Utils.h"

#include <exception>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <string_view>
#include <vector>

using Seats = std::vector<Seat>;

void check(bool passed, std::string_view scenario) {
    if (!passed) throw std::runtime_error(std::string(scenario));
    std::cout << "PASS  " << scenario << '\n';
}

template <typename F>
void checkInvalid(F action, std::string_view scenario) {
    try {
        action();
    } catch (const ValidationException&) {
        check(true, scenario);
        return;
    }
    throw std::runtime_error(std::string(scenario));
}

void checkRejectedBatch(SeatingPlan& plan, const Seats& request, std::string_view scenario) {
    const Seats occupied = plan.getOccupiedSeats();
    const int sold = plan.getSoldCount();
    const int available = plan.getAvailableCount();
    bool rejected = false;
    try {
        plan.reserve(request);
    } catch (const InvalidStateException&) {
        rejected = true;
    }
    check(rejected && plan.getOccupiedSeats() == occupied &&
          plan.getSoldCount() == sold && plan.getAvailableCount() == available, scenario);
}

int main() {
    try {
        const auto parsed = SeatingPlan::parseSeat("B12");
        check(parsed.has_value() && *parsed == Seat{1, 11}, "B12 parses to row 1 and column 11");

        auto assigned = SeatingPlan::assignedSeats(4, 6);
        const Seats firstBooking{{0, 0}, {0, 1}};
        assigned.reserve(firstBooking);
        check(assigned.getOccupiedSeats() == firstBooking && assigned.getSoldCount() == 2 &&
              assigned.getAvailableCount() == 22, "a valid two-seat booking updates the inventory");
        checkRejectedBatch(assigned, {{1, 1}, {0, 0}}, "an occupied seat leaves the batch unchanged");
        checkRejectedBatch(assigned, {{1, 1}, {1, 1}}, "a repeated seat leaves the batch unchanged");
        checkRejectedBatch(assigned, {{1, 1}, {4, 0}}, "an out-of-bounds seat leaves the batch unchanged");
        checkRejectedBatch(assigned, {}, "an empty request leaves the inventory unchanged");

        const Seats group{{3, 5}, {2, 1}, {2, 0}};
        assigned.reserve(group);
        auto restored = SeatingPlan::restore(SeatingMode::AssignedSeats, 24, 4, 6, 5,
            SeatingPlan::decodeSeats(SeatingPlan::encodeSeats(assigned.getOccupiedSeats())));
        check(restored.getOccupiedSeats() == Seats{{0, 0}, {0, 1}, {3, 5}, {2, 1}, {2, 0}} &&
              restored.getAvailableCount() == 19, "booking order and inventory survive a reload");
        checkRejectedBatch(restored, {{2, 1}}, "single-seat checks honor restored reservations");
        checkInvalid([] { SeatingPlan::assignedSeats(2, std::numeric_limits<int>::max()); },
                     "seat capacity cannot overflow");
        checkInvalid([] { SeatingPlan::restore(SeatingMode::AssignedSeats, 4, 2, 2, 2, {{0, 0}, {0, 0}}); },
                     "stored seats cannot be duplicated");
        checkInvalid([] { SeatingPlan::restore(SeatingMode::AssignedSeats, 4, 2, 2, 1, {}); },
                     "seat count and stored inventory must agree");
        checkInvalid([] { SeatingPlan::restore(SeatingMode::GeneralAdmission, 4, 0, 0, 5, {}); },
                     "general admission cannot restore an oversold event");
        checkInvalid([] { SeatingPlan::decodeSeats("A1,invalid,B3"); },
                     "a malformed list cannot silently drop a seat");
        check(!SeatingPlan::parseSeat("A+1") && !SeatingPlan::parseSeat("B0") &&
              SeatingPlan::parseSeat("z9") == Seat{25, 8}, "seat labels accept letters and positive digits");
        check(utils::isValidDate("2000-02-29") && !utils::isValidDate("2100-02-29") &&
              !utils::isValidDate("2099-+1-01"), "dates require exact ISO format and calendar validity");

        auto general = SeatingPlan::generalAdmission(3);
        general.reserve(2);
        check(general.getSoldCount() == 2 && general.getAvailableCount() == 1,
              "general admission consumes only the requested capacity");
        bool rejected = false;
        try {
            general.reserve(2);
        } catch (const InvalidStateException&) {
            rejected = true;
        }
        check(rejected && general.getSoldCount() == 2 && general.getAvailableCount() == 1,
              "an excess general-admission request leaves capacity unchanged");
    } catch (const std::exception& error) {
        std::cerr << "FAIL  " << error.what() << '\n';
        return 1;
    }
}
