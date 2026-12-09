export type CodeLanguage = 'javascript' | 'python' | 'cpp';

export const CODE_SNIPPETS: Record<CodeLanguage, string[]> = {
  javascript: [
    `function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}`,
    `async function fetchUser(id) {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) {
    throw new Error("Request failed");
  }
  return res.json();
}`,
    `const groupBy = (items, key) => {
  return items.reduce((acc, item) => {
    const group = item[key];
    acc[group] = acc[group] || [];
    acc[group].push(item);
    return acc;
  }, {});
};`,
    `function binarySearch(nums, target) {
  let left = 0;
  let right = nums.length - 1;
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`,
    `class EventBus {
  constructor() {
    this.listeners = new Map();
  }
  on(event, fn) {
    const list = this.listeners.get(event) || [];
    this.listeners.set(event, [...list, fn]);
  }
}`,
    `function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}`,
    `const uniqueSorted = (arr) => {
  const seen = new Set(arr);
  return Array.from(seen).sort((a, b) => a - b);
};`,
    `function chunkArray(list, size) {
  const result = [];
  for (let i = 0; i < list.length; i += size) {
    result.push(list.slice(i, i + size));
  }
  return result;
}`,
  ],
  python: [
    `def binary_search(nums, target):
  left, right = 0, len(nums) - 1
  while left <= right:
    mid = (left + right) // 2
    if nums[mid] == target:
      return mid
    if nums[mid] < target:
      left = mid + 1
    else:
      right = mid - 1
  return -1`,
    `def count_words(text):
  counts = {}
  for word in text.lower().split():
    counts[word] = counts.get(word, 0) + 1
  return counts`,
    `def flatten_list(nested):
  result = []
  for item in nested:
    if isinstance(item, list):
      result.extend(flatten_list(item))
    else:
      result.append(item)
  return result`,
    `class Stack:
  def __init__(self):
    self.items = []

  def push(self, val):
    self.items.append(val)

  def pop(self):
    return self.items.pop() if self.items else None`,
    `def is_palindrome(text):
  cleaned = "".join(c.lower() for c in text if c.isalnum())
  return cleaned == cleaned[::-1]`,
    `def fibonacci(n):
  a, b = 0, 1
  for _ in range(n):
    a, b = b, a + b
  return a`,
    `def merge_dicts(first, second):
  merged = first.copy()
  for key, val in second.items():
    merged[key] = val
  return merged`,
    `def chunk_items(items, size):
  return [
    items[i : i + size]
    for i in range(0, len(items), size)
  ]`,
  ],
  cpp: [
    `int binarySearch(const vector<int>& nums, int target) {
  int left = 0, right = nums.size() - 1;
  while (left <= right) {
    int mid = left + (right - left) / 2;
    if (nums[mid] == target) return mid;
    if (nums[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`,
    `int maxSubarraySum(const vector<int>& nums) {
  int best = nums[0];
  int current = nums[0];
  for (size_t i = 1; i < nums.size(); ++i) {
    current = max(nums[i], current + nums[i]);
    best = max(best, current);
  }
  return best;
}`,
    `bool isPrime(int n) {
  if (n < 2) return false;
  for (int i = 2; i * i <= n; ++i) {
    if (n % i == 0) return false;
  }
  return true;
}`,
    `void reverseVector(vector<int>& arr) {
  int left = 0;
  int right = static_cast<int>(arr.size()) - 1;
  while (left < right) {
    swap(arr[left++], arr[right--]);
  }
}`,
    `struct Node {
  int value;
  Node* next;
  Node(int v) : value(v), next(nullptr) {}
};`,
    `int gcd(int a, int b) {
  while (b != 0) {
    int temp = a % b;
    a = b;
    b = temp;
  }
  return a;
}`,
    `vector<int> twoSum(const vector<int>& nums, int target) {
  unordered_map<int, int> seen;
  for (int i = 0; i < (int)nums.size(); ++i) {
    int need = target - nums[i];
    if (seen.count(need)) return {seen[need], i};
    seen[nums[i]] = i;
  }
  return {};
}`,
    `int clampValue(int val, int low, int high) {
  if (val < low) return low;
  if (val > high) return high;
  return val;
}`,
  ],
};

export function getRandomCodeSnippet(language: CodeLanguage = 'javascript'): string {
  const list = CODE_SNIPPETS[language] || CODE_SNIPPETS.javascript;
  return list[Math.floor(Math.random() * list.length)];
}
