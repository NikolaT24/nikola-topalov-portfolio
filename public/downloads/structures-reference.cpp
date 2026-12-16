// Build: c++ -std=c++20 -O2 -Wall -Wextra -pedantic structures-reference.cpp -o structures
// Run:   ./structures
#include <algorithm>
#include <array>
#include <iostream>
#include <memory>
#include <set>
#include <stdexcept>
#include <vector>

struct ListNode {
    int value;
    ListNode* next = nullptr;
};

// The caller owns the nodes. This operation only changes their links.
ListNode* reverse(ListNode* head) {
    ListNode* prev = nullptr;
    while (head) {
        ListNode* next = head->next;
        head->next = prev;
        prev = head;
        head = next;
    }
    return prev;
}

struct TreeNode {
    explicit TreeNode(int key) : value(key) {}
    int value;
    std::unique_ptr<TreeNode> left;
    std::unique_ptr<TreeNode> right;
};

const TreeNode* find(const TreeNode* node, int value) {
    while (node && node->value != value) {
        node = value < node->value ? node->left.get() : node->right.get();
    }
    return node;
}

bool insert(std::unique_ptr<TreeNode>& root, int value) {
    auto* slot = &root;
    while (*slot) {
        auto& node = **slot;
        if (value == node.value) return false;
        slot = value < node.value ? &node.left : &node.right;
    }
    *slot = std::make_unique<TreeNode>(value);
    return true;
}

namespace checks {
struct Counts {
    int lists = 0, repeated_values = 0;
    int orders = 0, insertions = 0, duplicates = 0, hits = 0, misses = 0;
};

void require(bool condition, const char* message) {
    if (!condition) throw std::runtime_error(message);
}

void check_list(const std::vector<int>& values, Counts& counts) {
    // All nodes have stable addresses before we link them.
    std::vector<ListNode> nodes(values.size());
    for (std::size_t i = 0; i < nodes.size(); ++i) {
        nodes[i] = {values[i], i + 1 < nodes.size() ? &nodes[i + 1] : nullptr};
    }
    ListNode* head = reverse(nodes.empty() ? nullptr : &nodes.front());
    ListNode* current = head;
    for (std::size_t i = nodes.size(); i > 0; --i) {
        require(current == &nodes[i - 1], "reversal changed node identity or order");
        require(current->value == values[i - 1], "reversal changed a node's value");
        current = current->next;
    }
    require(current == nullptr, "reversed list did not terminate");
    current = reverse(head);
    for (const auto& node : nodes) {
        require(current == &node, "second reversal did not restore original links");
        current = current->next;
    }
    require(current == nullptr, "restored list did not terminate");
    ++counts.lists;
    if (std::set<int>(values.begin(), values.end()).size() < values.size())
        ++counts.repeated_values;
}

void enumerate_lists(std::vector<int>& values, Counts& counts) {
    check_list(values, counts);
    if (values.size() == 5) return;
    for (int value : {-1, 0, 1}) {
        values.push_back(value);
        enumerate_lists(values, counts);
        values.pop_back();
    }
}

void inorder(const TreeNode* node, std::vector<int>& keys) {
    if (!node) return;
    inorder(node->left.get(), keys);
    keys.push_back(node->value);
    inorder(node->right.get(), keys);
}

void check_tree(const TreeNode* root, const std::set<int>& expected, Counts& counts) {
    std::vector<int> keys;
    inorder(root, keys);
    require(std::ranges::equal(keys, expected), "tree contents or ordering changed");
    for (int key = -3; key <= 8; ++key) {
        const TreeNode* found = find(root, key);
        if (expected.contains(key)) {
            require(found && found->value == key, "search missed an existing key");
            ++counts.hits;
        } else {
            require(found == nullptr, "search returned a node for an absent key");
            ++counts.misses;
        }
    }
}

void enumerate_orders(Counts& counts) {
    std::array keys{-2, 0, 3, 7};
    do {
        std::unique_ptr<TreeNode> root;
        std::set<int> expected;
        check_tree(root.get(), expected, counts);
        for (int key : keys) {
            require(insert(root, key), "first insertion rejected a new key");
            expected.insert(key);
            ++counts.insertions;
            const auto* original = find(root.get(), key);
            require(original != nullptr, "new node is unreachable");
            require(!insert(root, key), "duplicate insertion was accepted");
            require(find(root.get(), key) == original, "duplicate replaced the original node");
            ++counts.duplicates;
            check_tree(root.get(), expected, counts);
        }
        ++counts.orders;
    } while (std::next_permutation(keys.begin(), keys.end()));
}
} // namespace checks

int main() {
    try {
        checks::Counts counts;
        std::vector<int> values;
        checks::enumerate_lists(values, counts);
        checks::enumerate_orders(counts);
        std::cout << "{\"listCases\":" << counts.lists
                  << ",\"listsWithRepeatedValues\":" << counts.repeated_values
                  << ",\"treeInsertionOrders\":" << counts.orders
                  << ",\"newInsertions\":" << counts.insertions
                  << ",\"duplicatesRejected\":" << counts.duplicates
                  << ",\"expectedHits\":" << counts.hits
                  << ",\"expectedMisses\":" << counts.misses << "}\n";
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
