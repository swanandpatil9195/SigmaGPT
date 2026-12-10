// ============================================================
// TEMPORARY MOCK AI (v2) - for development / UI testing only.
// Same export as v1: getMockResponse(message) -> Promise<string>
// Delete this file when you switch back to the real OpenAI API.
// ============================================================

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const FENCE = "```";
const fence = (lang, code) => FENCE + lang + "\n" + code.trim() + "\n" + FENCE;

// Remembers the last topic so "more" / "continue" feels conversational.
// (Module-level = shared by all users, which is fine for local dev.)
let lastTopic = null;

const LANG_LABEL = {
  js: "JavaScript",
  python: "Python",
  java: "Java",
  cpp: "C++",
  jsx: "React (JSX)",
  bash: "Bash",
  sql: "SQL",
};

function detectLang(t) {
  if (/\bpython\b|\bpy\b/i.test(t)) return "python";
  if (/\bjava\b/i.test(t)) return "java";
  if (/c\+\+|\bcpp\b/i.test(t)) return "cpp";
  if (/javascript|\bjs\b|\bnode\b/i.test(t)) return "js";
  return null;
}

// ------------------------------------------------------------
// 1. MATH (safe evaluator, no eval of arbitrary text)
// ------------------------------------------------------------
function tryMath(text) {
  let t = text.toLowerCase();

  const sq = t.match(/(?:square root of|sqrt\(?)\s*(\d+(?:\.\d+)?)/);
  if (sq) {
    const r = Math.sqrt(parseFloat(sq[1]));
    return "The square root of " + sq[1] + " is **" + Number(r.toFixed(10)) + "**.";
  }

  const pct = t.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/);
  if (pct) {
    const r = (parseFloat(pct[1]) / 100) * parseFloat(pct[2]);
    return pct[1] + "% of " + pct[2] + " is **" + Number(r.toFixed(10)) + "**.";
  }

  t = t
    .replace(/multiplied by|times/g, "*")
    .replace(/divided by|over/g, "/")
    .replace(/plus/g, "+")
    .replace(/minus/g, "-")
    .replace(/to the power of|power/g, "**")
    .replace(/\^/g, "**")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/(\d)\s*x\s*(\d)/g, "$1*$2");

  const m = t.match(/[\d(][\d\s+\-*/().%]*[\d)]/);
  if (!m) return null;
  const expr = m[0].trim();
  if (!/\d\s*(\*\*|[+\-*/%])\s*[\d(]/.test(expr)) return null;
  if (!/^[\d\s+\-*/().%]+$/.test(expr)) return null;

  try {
    const result = Function('"use strict"; return (' + expr + ");")();
    if (typeof result !== "number") return null;
    if (!Number.isFinite(result)) return "That one is undefined (division by zero). 😄";
    const shown = Number(result.toFixed(10));
    return pick([
      "`" + expr + "` = **" + shown + "**",
      "The answer is **" + shown + "**.",
      "Working it out: " + expr + " = **" + shown + "**. Want to try another?",
    ]);
  } catch (e) {
    return null;
  }
}

// ------------------------------------------------------------
// 2. SMALL TALK
// ------------------------------------------------------------
const smallTalk = [
  {
    test: /^(hi|hello|hey|yo|hola|namaste|good (morning|afternoon|evening))\b/i,
    maxWords: 4,
    replies: [
      "Hello! 👋 I'm SigmaGPT. What would you like to build or learn today?",
      "Hey there! Ask me about code, tech, math, or general knowledge.",
      "Hi! Need a code example, a concept explained, or just a chat?",
    ],
  },
  {
    test: /how are you|how's it going|what's up|wassup/i,
    replies: [
      "Doing great, thanks for asking! What can I help you with?",
      "All good here. Ready whenever you are. What are we working on?",
    ],
  },
  {
    test: /who are you|your name|what are you\b/i,
    replies: [
      "I'm **SigmaGPT**, your AI assistant. (Right now I'm running in *mock mode* for development, but I'll still do my best!)",
    ],
  },
  {
    test: /\b(thanks|thank you|thx|ty)\b/i,
    replies: ["You're welcome! 😊 Anything else?", "Happy to help! Ask away if you have more."],
  },
  {
    test: /\b(bye|goodbye|see you|cya)\b/i,
    replies: ["Goodbye! Come back anytime. 👋", "See you later, happy coding!"],
  },
  {
    test: /\b(help|what can you do|capabilities|features)\b/i,
    replies: [
      "Here's what I can do right now:\n\n" +
        "- **Code examples:** try `reverse a string in python`, `binary search`, `express crud api`, `react fetch data`\n" +
        "- **Concepts:** try `what is a closure`, `explain jwt`, `what is mongodb`\n" +
        "- **Math:** try `12 * (3 + 4)` or `15% of 200`\n" +
        "- **Facts:** try `capital of japan`\n" +
        "- **Long replies for UI testing:** add *in detail* to any question\n\n" +
        "What would you like to try?",
    ],
  },
  {
    test: /joke/i,
    replies: [
      "Why do programmers prefer dark mode? Because light attracts bugs! 🐛",
      "There are 10 types of people: those who understand binary and those who don't.",
      "A SQL query walks into a bar, sees two tables and asks: \"Can I join you?\"",
    ],
  },
];

// ------------------------------------------------------------
// 3. CODE LIBRARY  (each entry: test, intro, code per language, explain)
// ------------------------------------------------------------
const codeEntries = [
  {
    name: "reverse a string",
    test: /revers\w*.*string|string.*revers/i,
    intro: "Here's a clean way to reverse a string:",
    code: {
      js: `function reverseString(str) {
  return str.split("").reverse().join("");
}

console.log(reverseString("SigmaGPT")); // "TPGamgiS"`,
      python: `def reverse_string(s):
    return s[::-1]

print(reverse_string("SigmaGPT"))  # TPGamgiS`,
      java: `public class Main {
    static String reverse(String s) {
        return new StringBuilder(s).reverse().toString();
    }

    public static void main(String[] args) {
        System.out.println(reverse("SigmaGPT"));
    }
}`,
      cpp: `#include <iostream>
#include <algorithm>
#include <string>
using namespace std;

int main() {
    string s = "SigmaGPT";
    reverse(s.begin(), s.end());
    cout << s << endl;
    return 0;
}`,
    },
    explain:
      "**How it works:** the string is turned into a sequence of characters, the order is flipped, and the result is joined back together. Time complexity is **O(n)**.",
  },
  {
    name: "factorial",
    test: /factorial/i,
    intro: "A factorial is the product of all positive integers up to n. Here's the recursive version:",
    code: {
      js: `function factorial(n) {
  if (n < 0) throw new Error("n must be >= 0");
  return n <= 1 ? 1 : n * factorial(n - 1);
}

console.log(factorial(5)); // 120`,
      python: `def factorial(n):
    if n < 0:
        raise ValueError("n must be >= 0")
    return 1 if n <= 1 else n * factorial(n - 1)

print(factorial(5))  # 120`,
      java: `public class Main {
    static long factorial(int n) {
        return n <= 1 ? 1 : n * factorial(n - 1);
    }

    public static void main(String[] args) {
        System.out.println(factorial(5)); // 120
    }
}`,
      cpp: `#include <iostream>
using namespace std;

long long factorial(int n) {
    return n <= 1 ? 1 : n * factorial(n - 1);
}

int main() {
    cout << factorial(5) << endl; // 120
    return 0;
}`,
    },
    explain:
      "**Key idea:** every call reduces the problem (`n` to `n - 1`) until it hits the **base case** (`n <= 1`). For very large `n`, prefer a loop to avoid stack overflow.",
  },
  {
    name: "fibonacci",
    test: /fibonacci|fibonnaci|fib\b/i,
    intro: "Here's an efficient (iterative) Fibonacci generator:",
    code: {
      js: `function fibonacci(n) {
  const seq = [0, 1];
  for (let i = 2; i < n; i++) {
    seq.push(seq[i - 1] + seq[i - 2]);
  }
  return seq.slice(0, n);
}

console.log(fibonacci(10)); // [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]`,
      python: `def fibonacci(n):
    seq = [0, 1]
    while len(seq) < n:
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

print(fibonacci(10))  # [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]`,
      java: `import java.util.*;

public class Main {
    static List<Long> fibonacci(int n) {
        List<Long> seq = new ArrayList<>(List.of(0L, 1L));
        while (seq.size() < n) {
            seq.add(seq.get(seq.size() - 1) + seq.get(seq.size() - 2));
        }
        return seq.subList(0, n);
    }

    public static void main(String[] args) {
        System.out.println(fibonacci(10));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n = 10;
    vector<long long> seq = {0, 1};
    while ((int)seq.size() < n) {
        seq.push_back(seq[seq.size() - 1] + seq[seq.size() - 2]);
    }
    for (int i = 0; i < n; i++) cout << seq[i] << " ";
    return 0;
}`,
    },
    explain:
      "**Why iterative?** The naive recursive version is **O(2^n)**; this loop is **O(n)** time and does the same job.",
  },
  {
    name: "palindrome check",
    test: /palindrome/i,
    intro: "A palindrome reads the same forwards and backwards. Here's a check that ignores case and punctuation:",
    code: {
      js: `function isPalindrome(str) {
  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean === clean.split("").reverse().join("");
}

console.log(isPalindrome("A man, a plan, a canal: Panama")); // true
console.log(isPalindrome("hello")); // false`,
      python: `import re

def is_palindrome(s):
    clean = re.sub(r"[^a-z0-9]", "", s.lower())
    return clean == clean[::-1]

print(is_palindrome("A man, a plan, a canal: Panama"))  # True
print(is_palindrome("hello"))  # False`,
    },
    explain: "**Steps:** normalise the text, then compare it with its reverse.",
  },
  {
    name: "prime numbers",
    test: /\bprime\b/i,
    intro: "Here's a prime checker that only tests divisors up to the square root:",
    code: {
      js: `function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

const primes = Array.from({ length: 30 }, (_, i) => i).filter(isPrime);
console.log(primes); // [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]`,
      python: `def is_prime(n):
    if n < 2:
        return False
    i = 2
    while i * i <= n:
        if n % i == 0:
            return False
        i += 1
    return True

print([n for n in range(30) if is_prime(n)])`,
    },
    explain: "**Optimisation:** if `n` has a divisor larger than its square root, it must also have a smaller one, so we stop at `sqrt(n)`. That makes it **O(√n)**.",
  },
  {
    name: "fizzbuzz",
    test: /fizz\s?buzz/i,
    intro: "The classic interview warm-up:",
    code: {
      js: `for (let i = 1; i <= 15; i++) {
  if (i % 15 === 0) console.log("FizzBuzz");
  else if (i % 3 === 0) console.log("Fizz");
  else if (i % 5 === 0) console.log("Buzz");
  else console.log(i);
}`,
      python: `for i in range(1, 16):
    if i % 15 == 0:
        print("FizzBuzz")
    elif i % 3 == 0:
        print("Fizz")
    elif i % 5 == 0:
        print("Buzz")
    else:
        print(i)`,
    },
    explain: "**Trick:** check divisibility by 15 *first*, otherwise the Fizz or Buzz branch would catch those numbers.",
  },
  {
    name: "binary search",
    test: /binary\s?search/i,
    intro: "Binary search finds a value in a **sorted** array by repeatedly halving the search range:",
    code: {
      js: `function binarySearch(arr, target) {
  let left = 0;
  let right = arr.length - 1;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1; // not found
}

console.log(binarySearch([1, 3, 5, 7, 9, 11], 7)); // 3`,
      python: `def binary_search(arr, target):
    left, right = 0, len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

print(binary_search([1, 3, 5, 7, 9, 11], 7))  # 3`,
    },
    explain: "**Complexity:** **O(log n)** time, **O(1)** space. A million items takes about 20 steps.",
  },
  {
    name: "sorting",
    test: /bubble\s?sort|sort(ing)?\s+(an?\s+)?(array|list|algorithm)|sorting/i,
    intro: "Here's a **bubble sort** to understand the idea, plus the built-in way you'd use in real code:",
    code: {
      js: `function bubbleSort(arr) {
  const a = [...arr];
  for (let i = 0; i < a.length - 1; i++) {
    for (let j = 0; j < a.length - i - 1; j++) {
      if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]];
    }
  }
  return a;
}

console.log(bubbleSort([5, 2, 9, 1, 7])); // [1, 2, 5, 7, 9]

// In real projects:
console.log([5, 2, 9, 1, 7].sort((x, y) => x - y));`,
      python: `def bubble_sort(arr):
    a = arr[:]
    for i in range(len(a) - 1):
        for j in range(len(a) - i - 1):
            if a[j] > a[j + 1]:
                a[j], a[j + 1] = a[j + 1], a[j]
    return a

print(bubble_sort([5, 2, 9, 1, 7]))  # [1, 2, 5, 7, 9]

# In real projects:
print(sorted([5, 2, 9, 1, 7]))`,
    },
    explain: "**Note:** bubble sort is **O(n²)**, great for learning but slow for big data. Built-in sorts are typically **O(n log n)**. Remember JS `sort()` compares as strings unless you pass a comparator.",
  },
  {
    name: "two sum",
    test: /two\s?sum/i,
    intro: "Two Sum is solved in one pass with a hash map:",
    code: {
      js: `function twoSum(nums, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}

console.log(twoSum([2, 7, 11, 15], 9)); // [0, 1]`,
      python: `def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        need = target - n
        if need in seen:
            return [seen[need], i]
        seen[n] = i
    return []

print(two_sum([2, 7, 11, 15], 9))  # [0, 1]`,
    },
    explain: "**Why it's fast:** the brute force is **O(n²)**; remembering what you've seen makes it **O(n)**.",
  },
  {
    name: "linked list",
    test: /linked\s?list/i,
    intro: "A minimal singly linked list with append and print:",
    code: {
      js: `class Node {
  constructor(value) {
    this.value = value;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null;
    this.size = 0;
  }

  append(value) {
    const node = new Node(value);
    if (!this.head) this.head = node;
    else {
      let cur = this.head;
      while (cur.next) cur = cur.next;
      cur.next = node;
    }
    this.size++;
  }

  toArray() {
    const out = [];
    for (let cur = this.head; cur; cur = cur.next) out.push(cur.value);
    return out;
  }
}

const list = new LinkedList();
list.append(1);
list.append(2);
list.append(3);
console.log(list.toArray()); // [1, 2, 3]`,
      python: `class Node:
    def __init__(self, value):
        self.value = value
        self.next = None

class LinkedList:
    def __init__(self):
        self.head = None

    def append(self, value):
        node = Node(value)
        if not self.head:
            self.head = node
            return
        cur = self.head
        while cur.next:
            cur = cur.next
        cur.next = node

    def to_list(self):
        out, cur = [], self.head
        while cur:
            out.append(cur.value)
            cur = cur.next
        return out

ll = LinkedList()
for v in (1, 2, 3):
    ll.append(v)
print(ll.to_list())  # [1, 2, 3]`,
    },
    explain: "**Trade-off:** inserting at the head is **O(1)**, but reaching the nth item is **O(n)**, unlike arrays.",
  },

  // ---------------- MERN / web codebases ----------------
  {
    name: "Express server",
    test: /express\s+(server|app)|(create|setup|set up|build)\s+(a\s+)?(node\s+)?server|hello world server/i,
    intro: "Here's a minimal Express server with JSON parsing, CORS and a health route:",
    code: {
      js: `// server.js
import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json()); // lets us read req.body

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.post("/api/echo", (req, res) => {
  res.json({ you_sent: req.body });
});

// error-handling middleware (must be last)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

app.listen(PORT, () => console.log("Server running on port " + PORT));`,
    },
    explain:
      "**What each part does:**\n- `express.json()` parses JSON request bodies\n- `cors()` lets your React dev server call this API\n- The 4-argument middleware at the end catches errors from any route",
  },
  {
    name: "Express CRUD API",
    test: /crud|rest\w*\s+(api|routes?)|(api|routes?)\s+(for|with)\s+mongo/i,
    intro: "Here's a full CRUD router for a `Note` resource using Express + Mongoose:",
    code: {
      js: `// routes/notes.js
import express from "express";
import Note from "../models/Note.js";

const router = express.Router();

// CREATE
router.post("/", async (req, res) => {
  try {
    const note = await Note.create({ title: req.body.title, body: req.body.body });
    res.status(201).json(note);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// READ all
router.get("/", async (req, res) => {
  const notes = await Note.find().sort({ createdAt: -1 });
  res.json(notes);
});

// READ one
router.get("/:id", async (req, res) => {
  const note = await Note.findById(req.params.id);
  if (!note) return res.status(404).json({ error: "Not found" });
  res.json(note);
});

// UPDATE
router.put("/:id", async (req, res) => {
  const note = await Note.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!note) return res.status(404).json({ error: "Not found" });
  res.json(note);
});

// DELETE
router.delete("/:id", async (req, res) => {
  const note = await Note.findByIdAndDelete(req.params.id);
  if (!note) return res.status(404).json({ error: "Not found" });
  res.json({ message: "Deleted" });
});

export default router;`,
    },
    explain:
      "**Mount it with:** `app.use(\"/api/notes\", notesRouter);`\n\n**Good habits shown here:** proper status codes (201, 400, 404), `{ new: true }` to return the updated document, and `runValidators` so schema rules also apply on updates.",
  },
  {
    name: "Mongoose schema",
    test: /mongoose\s+(schema|model)|(chat|message|thread|user)\s+(schema|model)|schema for/i,
    intro: "Here's a schema pair that fits a ChatGPT-style app (threads containing messages):",
    code: {
      js: `// models/Thread.js
import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

const ThreadSchema = new mongoose.Schema(
  {
    threadId: { type: String, required: true, unique: true },
    title: { type: String, default: "New Chat" },
    messages: [MessageSchema],
  },
  { timestamps: true } // adds createdAt + updatedAt
);

export default mongoose.model("Thread", ThreadSchema);`,
    },
    explain:
      "**Why embed messages?** A thread's messages are almost always read together, so storing them inside the thread document means one query loads the whole conversation.",
  },
  {
    name: "JWT authentication",
    test: /\bjwt\b|json web token|login\s+(api|system|route)|authentication\s+(code|example|in express)/i,
    intro: "Here's a compact JWT auth flow (register, login, protected route):",
    code: {
      js: `// routes/auth.js
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = express.Router();

router.post("/register", async (req, res) => {
  const { email, password } = req.body;
  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({ email, password: hash });
  res.status(201).json({ id: user._id, email: user.email });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" });
  res.json({ token });
});

// middleware/auth.js
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "No token" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export default router;`,
    },
    explain:
      "**Security notes:** never store plain-text passwords (hash with bcrypt), keep `JWT_SECRET` in `.env`, and send the token as `Authorization: Bearer <token>`.",
  },
  {
    name: "React counter component",
    test: /react.*(counter|component|usestate)|usestate\s+(example|code)|counter\s+(app|component)/i,
    intro: "Here's the classic `useState` example:",
    code: {
      jsx: `import { useState } from "react";

export default function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div style={{ padding: 16 }}>
      <h2>Count: {count}</h2>
      <button onClick={() => setCount(count + 1)}>+1</button>
      <button onClick={() => setCount((c) => c - 1)}>-1</button>
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
}`,
    },
    explain:
      "**Key points:** `useState` returns the current value and a setter. Calling the setter triggers a re-render. Use the functional form `setCount(c => c - 1)` when the new value depends on the old one.",
  },
  {
    name: "React data fetching",
    test: /useeffect|fetch\w*.*(react|data|api)|axios|call\s+(an\s+)?api/i,
    intro: "Here's a component that fetches data with `useEffect`, including loading and error states:",
    code: {
      jsx: `import { useState, useEffect } from "react";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch("https://jsonplaceholder.typicode.com/users", {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Request failed: " + res.status);
        setUsers(await res.json());
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort(); // cleanup on unmount
  }, []); // [] = run once

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <ul>
      {users.map((u) => (
        <li key={u.id}>{u.name}</li>
      ))}
    </ul>
  );
}`,
    },
    explain:
      "**Why the cleanup?** `AbortController` cancels the request if the component unmounts, preventing state updates on a component that no longer exists.",
  },
  {
    name: "chat UI component",
    test: /chat\s+(ui|component|interface|box|window)|message\s+(list|bubble|input)/i,
    intro: "Here's a simple chat window with auto-scroll, handy for testing your own UI ideas:",
    code: {
      jsx: `import { useState, useRef, useEffect } from "react";

export default function ChatBox() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  // scroll to newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send() {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("http://localhost:8080/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg.content }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", content: "Network error." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {messages.map((m, i) => (
          <p key={i} style={{ textAlign: m.role === "user" ? "right" : "left" }}>
            <b>{m.role === "user" ? "You" : "SigmaGPT"}:</b> {m.content}
          </p>
        ))}
        {loading && <p><i>SigmaGPT is typing...</i></p>}
        <div ref={bottomRef} />
      </div>
      <div style={{ display: "flex", gap: 8, padding: 16 }}>
        <input
          style={{ flex: 1 }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask anything..."
        />
        <button onClick={send} disabled={loading}>Send</button>
      </div>
    </div>
  );
}`,
    },
    explain:
      "**Highlights:** `useRef` + `scrollIntoView` keeps the latest message visible, the `loading` flag drives the typing indicator, and Enter submits. Adjust the endpoint to match your route.",
  },
  {
    name: "MERN folder structure",
    test: /(folder|project|directory|file)\s+structure|mern\s+(stack|project|app|setup)|structure.*mern/i,
    intro: "A clean, common structure for a MERN project:",
    code: {
      bash: `sigmagpt/
├── backend/
│   ├── models/          # Mongoose schemas (Thread.js, User.js)
│   ├── routes/          # Express routers (chat.js, auth.js)
│   ├── middleware/      # auth, error handling
│   ├── utils/           # helpers (openai.js, mockAI.js)
│   ├── .env             # secrets (never commit!)
│   ├── package.json
│   └── server.js        # app entry point
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/  # Sidebar, ChatWindow, Message
    │   ├── context/     # global state (ChatContext)
    │   ├── pages/
    │   ├── App.jsx
    │   └── main.jsx
    └── package.json`,
    },
    explain:
      "**Principle:** separate by *responsibility*. Models only describe data, routes only handle HTTP, utils hold reusable logic. That's why your mock fits in `utils/` without touching anything else.",
  },
  {
    name: "debounce",
    test: /debounce|throttle/i,
    intro: "Debouncing delays a function until the user stops triggering it (great for search boxes):",
    code: {
      js: `function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

const search = debounce((query) => console.log("Searching for:", query), 500);

search("a");
search("ab");
search("abc"); // only this one actually runs, after 500ms`,
    },
    explain: "**Closure in action:** `timer` lives in the outer function's scope, so every call shares and resets the same timer.",
  },
  {
    name: "async/await",
    test: /async|await|promise\s+(example|code)/i,
    intro: "Here's `async/await` compared with the older promise-chain style:",
    code: {
      js: `// Promise chain
fetch("/api/data")
  .then((res) => res.json())
  .then((data) => console.log(data))
  .catch((err) => console.error(err));

// async/await (same thing, easier to read)
async function loadData() {
  try {
    const res = await fetch("/api/data");
    const data = await res.json();
    console.log(data);
  } catch (err) {
    console.error(err);
  }
}

// Run things in parallel
const [users, posts] = await Promise.all([
  fetch("/api/users").then((r) => r.json()),
  fetch("/api/posts").then((r) => r.json()),
]);`,
    },
    explain: "**Remember:** `await` only pauses the surrounding `async` function, not the whole program. Use `Promise.all` when requests don't depend on each other.",
  },
  {
    name: "custom React hook",
    test: /custom\s+hook|uselocalstorage/i,
    intro: "A reusable hook that syncs state with localStorage:",
    code: {
      jsx: `import { useState, useEffect } from "react";

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}

// Usage
// const [theme, setTheme] = useLocalStorage("theme", "dark");`,
    },
    explain: "**Rule:** custom hooks are just functions whose names start with `use` and that call other hooks.",
  },
  {
    name: "Git commands",
    test: /\bgit\b|github|merge conflict/i,
    intro: "Here are the Git commands you'll use 90% of the time:",
    code: {
      bash: `git init                       # start a repo
git clone <url>                # copy a remote repo
git status                     # what changed?
git add .                      # stage everything
git commit -m "Add chat route" # save a snapshot
git branch feature/login       # create a branch
git checkout feature/login     # switch to it
git merge feature/login        # merge into current branch
git pull origin main           # get latest changes
git push origin main           # upload your commits
git log --oneline              # compact history`,
    },
    explain: "**Tip:** commit small and often with meaningful messages, and add `.env` and `node_modules` to `.gitignore`.",
  },
  {
    name: "SQL queries",
    test: /\bsql\b|inner\s+join|select\s+query/i,
    intro: "Common SQL patterns with a simple users/orders example:",
    code: {
      sql: `-- Basic select with filter and sort
SELECT id, name, email
FROM users
WHERE age >= 18
ORDER BY name ASC
LIMIT 10;

-- Join two tables
SELECT u.name, o.total
FROM users u
INNER JOIN orders o ON o.user_id = u.id
WHERE o.total > 100;

-- Aggregate
SELECT user_id, COUNT(*) AS order_count, SUM(total) AS spent
FROM orders
GROUP BY user_id
HAVING SUM(total) > 500;`,
    },
    explain: "**Remember:** `WHERE` filters rows *before* grouping, `HAVING` filters *after* aggregation.",
  },
  {
    name: "regex",
    test: /regex|regular expression/i,
    intro: "A few practical regular expressions:",
    code: {
      js: `const email = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const phone = /^\\+?\\d{10,13}$/;
const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

console.log(email.test("dev@sigmagpt.com")); // true
console.log(phone.test("+919876543210"));    // true
console.log(hex.test("#ff9900"));            // true

// Extract all numbers from text
console.log("Order 12 costs 450".match(/\\d+/g)); // ["12", "450"]`,
    },
    explain: "**Tip:** regex for emails is only a rough check. The only real proof of a valid email is sending one.",
  },
];

// Generic "give me code" with no specific topic
const genericCode = {
  name: "code example",
  intro: "Sure! Here's a small example that touches arrays, objects and functions:",
  code: {
    js: `const users = [
  { name: "Asha", age: 24 },
  { name: "Ravi", age: 17 },
  { name: "Meera", age: 31 },
];

const adults = users.filter((u) => u.age >= 18);
const names = adults.map((u) => u.name);
const avgAge = users.reduce((sum, u) => sum + u.age, 0) / users.length;

console.log(names);  // ["Asha", "Meera"]
console.log(avgAge); // 24`,
    python: `users = [
    {"name": "Asha", "age": 24},
    {"name": "Ravi", "age": 17},
    {"name": "Meera", "age": 31},
]

adults = [u for u in users if u["age"] >= 18]
names = [u["name"] for u in adults]
avg_age = sum(u["age"] for u in users) / len(users)

print(names)    # ['Asha', 'Meera']
print(avg_age)  # 24.0`,
  },
  explain: "**What's happening:** `filter` keeps matching items, `map` transforms them, and `reduce` folds everything into a single value.",
};

function renderCode(entry, text) {
  const want = detectLang(text);
  const langs = Object.keys(entry.code);
  const lang = want && entry.code[want] ? want : langs[0];

  let out = entry.intro + "\n\n" + fence(lang, entry.code[lang]) + "\n\n" + entry.explain;

  if (want && !entry.code[want]) {
    out +=
      "\n\n> I don't have a " + LANG_LABEL[want] + " version of this one handy, so I've shown " +
      LANG_LABEL[lang] + " instead. The logic translates directly.";
  } else if (!want && langs.length > 1) {
    const others = langs.filter((l) => l !== lang).map((l) => LANG_LABEL[l]);
    out += "\n\nWant it in " + others.join(" or ") + " too? Just ask.";
  } else {
    out += "\n\n" + pick([
      "Want me to explain any part line by line?",
      "Let me know if you'd like tests or error handling added.",
      "I can adapt this to your project structure if you like.",
    ]);
  }
  return out;
}

// ------------------------------------------------------------
// 4. CONCEPT EXPLANATIONS
// ------------------------------------------------------------
const concepts = [
  {
    test: /closure/i,
    title: "Closures",
    summary: "A **closure** is a function that remembers the variables from the scope where it was created, even after that outer function has finished running.",
    points: [
      "Inner functions can read and modify outer variables",
      "Used for private state, factories, memoization and debouncing",
      "Each call to the outer function creates a fresh, separate closure",
    ],
    code: `function makeCounter() {
  let count = 0;
  return () => ++count;
}
const counter = makeCounter();
console.log(counter(), counter()); // 1 2`,
  },
  {
    test: /event\s?loop/i,
    title: "The Event Loop",
    summary: "JavaScript is single-threaded, yet handles async work through the **event loop**, which moves finished tasks from queues onto the call stack when it's empty.",
    points: [
      "**Call stack:** runs synchronous code",
      "**Microtask queue:** promise callbacks, runs before timers",
      "**Macrotask queue:** `setTimeout`, I/O, UI events",
    ],
    code: `console.log("1");
setTimeout(() => console.log("2"), 0);
Promise.resolve().then(() => console.log("3"));
console.log("4");
// Output: 1 4 3 2`,
  },
  {
    test: /promise/i,
    title: "Promises",
    summary: "A **Promise** represents a value that will be available later: pending, fulfilled or rejected.",
    points: [
      "`.then()` handles success, `.catch()` handles failure",
      "`async/await` is cleaner syntax over promises",
      "`Promise.all` runs several promises in parallel",
    ],
  },
  {
    test: /hooks?\b|usestate|useeffect/i,
    title: "React Hooks",
    summary: "**Hooks** let function components use state and lifecycle features.",
    points: [
      "`useState`: local component state",
      "`useEffect`: side effects like fetching, subscriptions, timers",
      "`useRef`: mutable value or DOM reference that doesn't trigger re-renders",
      "`useContext`: read shared data without prop drilling",
    ],
  },
  {
    test: /react/i,
    title: "React",
    summary: "**React** is a JavaScript library for building user interfaces from reusable components.",
    points: [
      "**Components:** small, reusable UI pieces",
      "**Props:** data passed down from parent to child",
      "**State:** data that changes over time and triggers re-renders",
      "**Virtual DOM:** React figures out the minimal real DOM updates",
    ],
  },
  {
    test: /javascript|\bjs\b/i,
    title: "JavaScript",
    summary: "**JavaScript** is the language of the web. It runs in every browser and, via Node.js, on servers too.",
    points: [
      "Dynamically typed and multi-paradigm (functional + OOP)",
      "Asynchronous by design: callbacks, promises, async/await",
      "Core topics to master: closures, `this`, prototypes, the event loop",
    ],
  },
  {
    test: /typescript/i,
    title: "TypeScript",
    summary: "**TypeScript** is JavaScript plus a static type system that catches many bugs before you run the code.",
    points: [
      "Compiles to plain JavaScript",
      "Great editor autocomplete and refactoring",
      "Interfaces and generics describe the shape of your data",
    ],
  },
  {
    test: /express/i,
    title: "Express.js",
    summary: "**Express** is a minimal web framework for Node.js used to build APIs and servers.",
    points: [
      "**Routes** map URLs and HTTP methods to handler functions",
      "**Middleware** runs before handlers (logging, auth, parsing)",
      "Pairs naturally with MongoDB through Mongoose",
    ],
  },
  {
    test: /\bnode(\.?js)?\b/i,
    title: "Node.js",
    summary: "**Node.js** runs JavaScript outside the browser using Chrome's V8 engine.",
    points: [
      "Non-blocking, event-driven I/O, good for APIs and real-time apps",
      "Huge ecosystem through npm",
      "Single-threaded event loop with worker threads for heavy tasks",
    ],
  },
  {
    test: /mongo|nosql/i,
    title: "MongoDB",
    summary: "**MongoDB** is a NoSQL database that stores data as flexible JSON-like documents (BSON).",
    points: [
      "Collections hold documents instead of tables holding rows",
      "No fixed schema, though **Mongoose** adds structure and validation",
      "Great for evolving data such as chat messages",
    ],
  },
  {
    test: /\brest\b|restful|\bapi\b/i,
    title: "REST APIs",
    summary: "A **REST API** exposes resources over HTTP using standard methods and URLs.",
    points: [
      "`GET` read, `POST` create, `PUT/PATCH` update, `DELETE` remove",
      "Resources use nouns: `/api/users/42`",
      "Responses use status codes: 200, 201, 400, 401, 404, 500",
    ],
  },
  {
    test: /\bjwt\b|json web token/i,
    title: "JWT (JSON Web Token)",
    summary: "A **JWT** is a signed token that proves who a user is without the server storing a session.",
    points: [
      "Three parts: header, payload, signature",
      "Server signs it with a secret; clients send it in the `Authorization` header",
      "Payload is encoded, **not encrypted**, so never put secrets in it",
    ],
  },
  {
    test: /\bcors\b/i,
    title: "CORS",
    summary: "**CORS** (Cross-Origin Resource Sharing) is a browser security rule that blocks web pages from calling a different origin unless that server allows it.",
    points: [
      "Frontend on `localhost:5173` calling API on `localhost:8080` is cross-origin",
      "Fix on the server with the `cors` middleware",
      "It's enforced by browsers, not by Postman or curl",
    ],
  },
  {
    test: /\bgit\b/i,
    title: "Git",
    summary: "**Git** is a distributed version control system that tracks changes to your code.",
    points: [
      "Commits are snapshots; branches are lightweight pointers",
      "Work on feature branches, then merge",
      "GitHub/GitLab host remote copies for collaboration",
    ],
  },
  {
    test: /docker|container/i,
    title: "Docker",
    summary: "**Docker** packages an app and its dependencies into a **container** that runs the same everywhere.",
    points: [
      "**Image:** the blueprint. **Container:** a running instance",
      "`Dockerfile` describes how to build the image",
      "`docker compose` runs multiple services (API + DB) together",
    ],
  },
  {
    test: /recursion|recursive/i,
    title: "Recursion",
    summary: "**Recursion** is when a function solves a problem by calling itself on a smaller version of the problem.",
    points: [
      "Always needs a **base case** to stop",
      "Each call adds a stack frame, so deep recursion can overflow",
      "Natural fit for trees, graphs, and divide-and-conquer",
    ],
  },
  {
    test: /big\s?o|time complexity|space complexity/i,
    title: "Big O Notation",
    summary: "**Big O** describes how an algorithm's time or memory grows as input size grows.",
    points: [
      "**O(1):** constant, e.g. array index lookup",
      "**O(log n):** halving each step, e.g. binary search",
      "**O(n):** one pass over the data",
      "**O(n log n):** efficient sorting",
      "**O(n²):** nested loops",
    ],
  },
  {
    test: /\boop\b|object.oriented|\bclass(es)?\b/i,
    title: "Object-Oriented Programming",
    summary: "**OOP** organises code into objects that bundle data and behaviour.",
    points: [
      "**Encapsulation:** hide internal details",
      "**Inheritance:** reuse behaviour from a parent class",
      "**Polymorphism:** same interface, different behaviour",
      "**Abstraction:** expose only what's necessary",
    ],
  },
  {
    test: /python/i,
    title: "Python",
    summary: "**Python** is a readable, general-purpose language popular in web development, automation, data science and AI.",
    points: [
      "Indentation defines code blocks",
      "Huge library ecosystem (Django, Flask, NumPy, pandas)",
      "Great first language",
    ],
  },
  {
    test: /llm|large language model|chatgpt|openai|gpt/i,
    title: "Large Language Models",
    summary: "An **LLM** is a neural network trained on huge amounts of text to predict the next token, which is how chatbots like ChatGPT produce replies.",
    points: [
      "Text is split into **tokens**; usage and pricing are token-based",
      "The **system / user / assistant** roles structure a conversation",
      "**Temperature** controls randomness of the output",
    ],
  },
  {
    test: /\bai\b|artificial intelligence|machine learning|\bml\b/i,
    title: "Artificial Intelligence",
    summary: "**AI** is the field of making computers perform tasks that normally need human intelligence.",
    points: [
      "**Machine learning:** systems learn patterns from data",
      "**Deep learning:** neural networks with many layers",
      "**Generative AI:** models that create text, images, audio or code",
    ],
  },
];

function extension(title) {
  return `

## Why it matters
Understanding **${title}** helps you write code that is easier to maintain, debug and scale. It shows up constantly in real projects and interviews, so the time you invest pays off quickly.

## Quick comparison
| Level | What to focus on | Typical mistake |
|---|---|---|
| Beginner | Core syntax and the basic idea | Memorising without building anything |
| Intermediate | Real projects and patterns | Ignoring error handling |
| Advanced | Performance, testing, architecture | Over-engineering early |

## Common pitfalls
1. Skipping the official documentation
2. Not reading error messages carefully
3. Copy-pasting without understanding
4. Trying to learn everything at once

## Suggested learning path
1. Read a short introduction
2. Build a tiny project using it
3. Break it on purpose and fix it
4. Refactor and add tests

> **Pro tip:** explain the concept out loud as if teaching a friend. If you get stuck, that's the part to revisit.

Want a code example or a practice exercise next?`;
}

function renderConcept(c, detailed) {
  let out = "**" + c.title + "**\n\n" + c.summary + "\n\n" + c.points.map((p) => "- " + p).join("\n");
  if (c.code) out += "\n\n" + fence("js", c.code);
  out += detailed
    ? extension(c.title)
    : "\n\n" + pick([
        "Want me to go deeper or show a code example?",
        "Ask me to explain *in detail* for a longer walkthrough.",
        "Happy to compare it with something similar if that helps.",
      ]);
  return out;
}

// ------------------------------------------------------------
// 5. QUICK FACTS
// ------------------------------------------------------------
const capitals = {
  india: "New Delhi", france: "Paris", japan: "Tokyo", germany: "Berlin",
  italy: "Rome", spain: "Madrid", canada: "Ottawa", australia: "Canberra",
  brazil: "Brasília", china: "Beijing", russia: "Moscow", "united states": "Washington, D.C.",
  usa: "Washington, D.C.", "united kingdom": "London", uk: "London", nepal: "Kathmandu",
  "sri lanka": "Colombo", pakistan: "Islamabad", bangladesh: "Dhaka", egypt: "Cairo",
  "south africa": "Pretoria", mexico: "Mexico City", "south korea": "Seoul",
};

const facts = [
  { test: /speed of light/i, answer: "The speed of light in a vacuum is about **299,792 km/s** (roughly 300,000 km/s)." },
  { test: /largest planet/i, answer: "**Jupiter** is the largest planet in our solar system." },
  { test: /tallest (mountain|peak)|highest mountain/i, answer: "**Mount Everest** is the highest mountain above sea level, at about 8,849 m." },
  { test: /largest ocean/i, answer: "The **Pacific Ocean** is the largest and deepest ocean on Earth." },
  { test: /boiling point of water/i, answer: "Water boils at **100 °C (212 °F)** at standard sea-level pressure." },
  { test: /how many (days|months) in (a )?year/i, answer: "A year has **365 days** (366 in a leap year) and **12 months**." },
  { test: /who (invented|created) (the )?(javascript)/i, answer: "**Brendan Eich** created JavaScript in 1995 at Netscape, reportedly in about 10 days." },
  { test: /who (invented|created) (the )?(python)/i, answer: "**Guido van Rossum** created Python, first released in 1991." },
  { test: /who (invented|created) (the )?(web|www|world wide web)/i, answer: "**Tim Berners-Lee** invented the World Wide Web in 1989 at CERN." },
];

function tryFacts(text) {
  if (/capital/i.test(text)) {
    const lower = text.toLowerCase();
    // longest country name first so "south korea" wins over shorter matches
    const names = Object.keys(capitals).sort((a, b) => b.length - a.length);
    for (const country of names) {
      if (lower.includes(country)) {
        return "The capital of " + country.replace(/\b\w/g, (c) => c.toUpperCase()) + " is **" + capitals[country] + "**.";
      }
    }
  }
  for (const f of facts) if (f.test.test(text)) return f.answer;
  return null;
}

// ------------------------------------------------------------
// 6. LONG MARKDOWN REPLY (for scroll / formatting tests)
// ------------------------------------------------------------
function longReply(topic) {
  return `Great question! Here's a detailed overview of **${topic}**.

## 1. Background
${topic} has evolved a lot over the years. Early approaches were simple and limited, but modern tools have made it far more accessible. Understanding the fundamentals first makes everything after that easier to learn and reason about. Many people rush ahead and then struggle, so a solid base is worth the patience.

## 2. Key Concepts
- **Fundamentals:** start with core ideas before advanced features.
- **Practice:** build small projects; reading alone doesn't stick.
- **Tooling:** learn your debugger, docs and terminal.
- **Community:** forums and open source are great places to learn.
  - Ask specific questions
  - Share what you tried

## 3. Example
${fence("js", `// A tiny example to test code-block rendering
function greet(name) {
  return "Hello, " + name + "!";
}

console.log(greet("SigmaGPT"));`)}

## 4. Comparison
| Approach | Pros | Cons |
|---|---|---|
| Learn by reading | Fast overview | Weak retention |
| Learn by building | Deep understanding | Slower start |
| Learn by teaching | Finds knowledge gaps | Needs an audience |

## 5. Common Mistakes
1. Skipping the basics and jumping to frameworks.
2. Copy-pasting code without understanding it.
3. Not reading error messages carefully.
4. Trying to learn everything at once.

## 6. Step-by-step plan
1. Pick one small goal.
2. Learn only what you need for it.
3. Build it end to end.
4. Review, refactor, and repeat.

> **Remember:** progress comes from consistency, not intensity.

## 7. Next Steps
Pick one small project, build it, then iterate. Over time you'll notice patterns and the bigger picture comes together.

Would you like me to go deeper into any of these sections?`;
}

function extractTopic(text) {
  return (
    text
      .replace(/^(please\s+)?(can you\s+)?(explain|tell me about|describe|write|give me|teach me)\s+(me\s+)?(about\s+)?(a\s+|an\s+|the\s+)?/i, "")
      .replace(/\b(in detail|detailed|in depth|in-depth|long|essay|thoroughly)\b/gi, "")
      .replace(/[?.!]+$/, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60) || "this topic"
  );
}

// ------------------------------------------------------------
// 7. ROUTER
// ------------------------------------------------------------
const FOLLOW_UP = /^(more|continue|go on|tell me more|elaborate|explain more|go deeper|keep going|and\??|why\??)[.!?]*$/i;
const DEFINITION = /^(what('s| is| are| does)|explain|define|tell me about|describe|difference)\b/i;
const DETAILED = /\b(detail|detailed|in depth|in-depth|thorough|thoroughly|elaborate|long|essay)\b/i;

function findCode(text) {
  return codeEntries.find((e) => e.test.test(text)) || null;
}
function findConcept(text) {
  return concepts.find((c) => c.test.test(text)) || null;
}

function route(text) {
  // follow-ups
  if (FOLLOW_UP.test(text)) {
    return lastTopic
      ? longReply(lastTopic)
      : "Happy to continue! What topic should I expand on?";
  }

  // math
  const math = tryMath(text);
  if (math) return math;

  // small talk
  const words = text.split(/\s+/).length;
  for (const rule of smallTalk) {
    if (rule.test.test(text) && (!rule.maxWords || words <= rule.maxWords)) {
      return pick(rule.replies);
    }
  }

  // definitions prefer concepts; "write/show/example" requests prefer code
  const detailed = DETAILED.test(text);
  const asksDefinition = DEFINITION.test(text);
  const wantsCode = /\b(code|example|write|show|implement|program|snippet|how (to|do i)|create|build)\b/i.test(text);

  const code = findCode(text);
  const concept = findConcept(text);

  if (concept && asksDefinition && !wantsCode) {
    lastTopic = concept.title;
    return renderConcept(concept, detailed);
  }
  if (code) {
    lastTopic = code.name;
    return renderCode(code, text);
  }
  if (concept) {
    lastTopic = concept.title;
    return renderConcept(concept, detailed);
  }

  // facts
  const fact = tryFacts(text);
  if (fact) return fact;

  // generic code request
  if (wantsCode && /\b(code|example|snippet|program)\b/i.test(text)) {
    lastTopic = genericCode.name;
    return renderCode(genericCode, text);
  }

  // generic long request
  if (detailed) {
    const topic = extractTopic(text);
    lastTopic = topic;
    return longReply(topic);
  }

  // fallback: still feels conversational
  const short = text.length > 80 ? text.slice(0, 80) + "..." : text;
  lastTopic = extractTopic(text);
  return pick([
    "Interesting question about \"" + short + "\". Tell me a bit more about what you're trying to achieve and I'll help. You can also try: `reverse a string in python`, `explain jwt`, or `12 * 7`.",
    "Good point! Regarding \"" + short + "\", there are a few angles. Are you looking for an explanation, a code example, or a step-by-step plan?",
    "I'm running in mock mode, so I may not know \"" + short + "\" in depth, but add *in detail* to your question and I'll return a long formatted answer for UI testing.",
  ]);
}

// ------------------------------------------------------------
// PUBLIC API (same signature as v1)
// ------------------------------------------------------------
export async function getMockResponse(message) {
  await sleep(500 + Math.random() * 900); // fake network latency

  const text = String(message || "").trim();
  if (!text) return "Your message looks empty. Type something and I'll reply!";

  return route(text);
}
