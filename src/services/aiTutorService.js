/**
 * LearnLoop AI — Context-Aware, Question-Dependent AI Tutor Service
 *
 * Architecture:
 *  1. When USE_BACKEND_API is true (or VITE_USE_BACKEND_API === 'true'), calls
 *     FastAPI POST /api/tutor/chat with full conversation history, retrieved
 *     long-term memories, weak areas, mastered topics, and uploaded material excerpts.
 *     API keys stay strictly server-side (GEMINI_API_KEY in backend/.env).
 *  2. When running standalone (no backend/Gemini key), uses an intelligent
 *     question-aware, multi-turn local tutor engine — clearly labeled as
 *     Simulated AI Mode (never pretending to be a live LLM).
 *
 * Local engine pipeline:
 *   Question Intent & Concept Classifier (word-boundary matching, NOT naive substrings)
 *     → Follow-up Topic Resolution (reads previous conversation history)
 *     → Uploaded Study Material Retrieval (grounded sentence scoring + honest refusal)
 *     → Multi-Subject Concept Knowledge Base (ML, Recursion, RAM vs ROM, Cloud, Python, etc.)
 *     → Memory Personalization (weak mistakes, difficulty scaling, skip mastered basics)
 */

import { retrieveMemoriesForTopic } from './memoryEngine'
import { splitIntoSentences } from './documentParserService'
import { formatTime } from '../utils/dateTime'

export const USE_BACKEND_API =
  typeof import.meta !== 'undefined' &&
  import.meta.env?.VITE_USE_BACKEND_API === 'false'
    ? false
    : true
export const BACKEND_CHAT_ENDPOINT = '/api/tutor/chat'
export const BACKEND_STATUS_ENDPOINT = '/api/tutor/status'

export async function fetchTutorStatus() {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3000)
    const res = await fetch(BACKEND_STATUS_ENDPOINT, { signal: controller.signal })
    clearTimeout(timer)
    if (!res.ok) return { mode: 'simulated', provider: 'simulated', model: null, reachable: false }
    const data = await res.json()
    return { ...data, reachable: true }
  } catch {
    return { mode: 'simulated', provider: 'simulated', model: null, reachable: false }
  }
}

export const SUGGESTED_QUESTIONS_BY_TOPIC = {
  Arrays: [
    'Why does array indexing start at 0?',
    'How do I access the last element safely?',
    'Explain off-by-one errors with an example',
    'Give me a quick indexing memory trick',
  ],
  Loops: [
    'Why does range(1, 5) stop at 4?',
    'When should I use enumerate()?',
    'How do I avoid infinite while loops?',
  ],
  Functions: [
    'What is the difference between print and return?',
    'How do default parameters work?',
    'Explain variable scope simply',
  ],
  'Conditional Statements': [
    'Why does elif order matter?',
    'Difference between = and ==',
    'Show me a clean nested if example',
  ],
  Variables: [
    'How does Python dynamic typing work?',
    'Why are f-strings better than +?',
    'Can I reassign a variable to a new type?',
  ],
  Recursion: [
    'Explain recursion with an example',
    'Why am I making mistakes in recursion?',
    'What is a base case?',
  ],
}

const QUESTION_STOP_WORDS = new Set([
  'what', 'is', 'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'on', 'at', 'by',
  'with', 'from', 'about', 'how', 'why', 'when', 'where', 'which', 'who', 'can', 'could',
  'would', 'should', 'do', 'does', 'did', 'me', 'my', 'i', 'you', 'your', 'we', 'it',
  'its', 'this', 'that', 'these', 'those', 'be', 'am', 'are', 'was', 'were', 'explain',
  'give', 'tell', 'show', 'simple', 'example', 'difference', 'between', 'please', 'help',
  'understand', 'making', 'mistake', 'mistakes', 'uploaded', 'document', 'notes', 'pdf',
  'docx', 'pptx', 'file', 'material', 'materials', 'chapter', 'according', 'say', 'says',
])

/**
 * Multi-subject local simulated knowledge base.
 * Each entry answers definitions, examples, mistakes, simpler analogies, and comparisons distinctly.
 */
const CONCEPT_KB = [
  {
    id: 'machine_learning',
    title: 'Machine Learning',
    subject: 'AI & Data Science',
    aliases: ['machine learning', 'ml model', 'supervised learning', 'unsupervised learning', 'training data'],
    definition:
      '**Machine Learning (ML)** is a branch of AI where computers **learn patterns directly from data** instead of being given hand-coded `if/else` rules for every case.\n\n**How it works (3 core steps):**\n1. **Training:** Feed historical examples (inputs + known answers) to an algorithm.\n2. **Learning:** The model adjusts internal parameters to minimize prediction error.\n3. **Inference:** Give it new, unseen data and it predicts the outcome.',
    example:
      '**Real-world example — Email Spam Filter:**\nInstead of manually listing thousands of spam words, you train an ML model on 50,000 emails labeled *spam* or *not spam*. It discovers statistical clues (suspicious links, phrasing, sender patterns) and automatically flags new spam emails.\n\nOther examples: Netflix recommendations, predicting house prices (regression), and detecting fraud transactions.',
    simpler:
      'Think of teaching a child to recognize cats:\n- **Traditional coding:** Write a huge rulebook (*"has pointy ears, whiskers, meows..."*).\n- **Machine learning:** Show them 100 photos of cats and dogs until their brain naturally learns what makes a cat a cat.',
    mistakes:
      'Common beginner mistakes in **Machine Learning**:\n1. **Overfitting:** Memorizing training data instead of learning general patterns (great training score, poor real-world score).\n2. **Data leakage:** Accidentally including test answers inside training features.\n3. **Ignoring data quality:** Noisy, biased, or unbalanced data produces unreliable predictions.',
    comparison:
      '**Key types of ML compared:**\n- **Supervised learning:** Learns from labeled pairs (*spam vs not spam*, house prices).\n- **Unsupervised learning:** Finds hidden groups in unlabeled data (customer segmentation).\n- **Reinforcement learning:** Learns via rewards & penalties (game-playing agents, robotics).',
    code: null,
    followUp: 'Want to compare **supervised vs unsupervised learning**, or see a tiny Python example of fitting a model?',
  },
  {
    id: 'recursion',
    title: 'Recursion',
    subject: 'Python Programming',
    aliases: ['recursion', 'recursive', 'base case', 'call stack', 'recursionerror', 'factorial recursion'],
    definition:
      '**Recursion** is a technique where a **function calls itself** to break a big problem into smaller, identical sub-problems until it reaches a simple answer.\n\nEvery working recursive function needs **two mandatory parts**:\n1. **Base case:** The stopping condition that returns directly without recursing.\n2. **Recursive case:** Calls the same function with a *smaller* input so it steadily moves toward the base case.',
    example:
      '**Example — Factorial (`5! = 5 × 4 × 3 × 2 × 1`):**\nTrace `factorial(3)`:\n1. `3 * factorial(2)` (waits)\n2. `2 * factorial(1)` (waits)\n3. `factorial(1)` hits the **base case** → returns `1`\n4. Results unwind: `2 * 1 = 2` → `3 * 2 = 6`!',
    simpler:
      'Imagine opening a set of nested Russian dolls:\n- Each doll holds a slightly smaller doll (**recursive step**).\n- When you reach the tiny solid doll with nothing inside, you stop (**base case**)!',
    mistakes:
      '**Why students commonly make mistakes in Recursion:**\n1. **Missing or unreachable base case:** The function calls itself forever until Python throws `RecursionError: maximum recursion depth exceeded`.\n2. **Input doesn’t shrink:** Calling `factorial(n)` instead of `factorial(n - 1)` never approaches the stop condition.\n3. **Forgetting `return` on the recursive call:** Writing `factorial(n - 1)` without `return` hands back `None` and breaks multiplication/addition.\n4. **Mixing up call order vs unwind order:** Work done *before* the recursive call runs going down the stack; work *after* runs coming back up.',
    comparison:
      '**Recursion vs Loops:**\n- **Loops (`for`/`while`):** Faster, use constant memory, ideal for flat sequences.\n- **Recursion:** Cleaner and more natural for nested/branching structures like trees, file folders, and divide-and-conquer algorithms (merge sort, quicksort).',
    code: 'def factorial(n):\n    if n <= 1:                # Base case (stops recursion!)\n        return 1\n    return n * factorial(n - 1)  # Recursive step (shrinks n)\n\nprint(factorial(5))  # 120',
    followUp: 'Try tracing `countdown(3)` step-by-step, or tell me which recursive bug hit you last (`RecursionError` vs wrong return value)!',
  },
  {
    id: 'ram_vs_rom',
    title: 'RAM vs ROM',
    subject: 'Computer Fundamentals',
    aliases: ['ram and rom', 'ram vs rom', 'ram', 'rom', 'volatile memory', 'read only memory', 'random access memory'],
    definition:
      '**RAM (Random Access Memory)** and **ROM (Read-Only Memory)** are both computer memory, but they serve completely different roles:\n\n- **Volatility:** **RAM** is *volatile* (wiped when power turns off); **ROM** is *non-volatile* (keeps data without power).\n- **Purpose:** **RAM** holds running apps & active data; **ROM** stores permanent startup firmware (BIOS/UEFI).\n- **Read/Write:** **RAM** is fast read/write continuously; **ROM** is mostly read-only.\n- **Typical Size:** **RAM** is 8 GB – 64 GB+; **ROM** is a few MB.',
    example:
      '**Everyday example — Working at a Desk:**\n- **RAM** is your **desk surface** while studying: you open a notebook, browser, and calculator for fast access, and clear the desk when you leave.\n- **ROM** is the **engraved instruction plaque** on the wall telling you how to turn on the lights and start up every morning — it never disappears.',
    simpler:
      '**One-line memory rule:**\n- **RAM** = short-term *working* memory (forgets when you shut down).\n- **ROM** = permanent *startup* instructions (remembers even unplugged).',
    mistakes:
      '**Common mistakes comparing RAM vs ROM:**\n1. **Confusing RAM with hard drive/SSD storage:** SSD stores your files long-term; RAM only holds *active* data currently in use.\n2. **Thinking ROM means you can save Word documents to it:** Normal user files go to SSD/HDD, not ROM.\n3. **Forgetting volatility:** Unsaved work vanishes on power loss because it lived in RAM.',
    comparison:
      '**RAM vs ROM — Key Differences:**\n- **Volatility:** **RAM** is *volatile* (erased on shutdown); **ROM** is *non-volatile* (retains data without power).\n- **Purpose:** **RAM** holds currently running programs & active workspace data; **ROM** stores permanent boot/firmware instructions (BIOS/UEFI).\n- **Read/Write:** **RAM** supports continuous fast reads & writes; **ROM** is primarily read-only.\n- **Capacity:** **RAM** is typically 8 GB–64 GB+; **ROM** is a few MB.\n\n*Quick rule:* RAM = active desk workspace; ROM = permanent startup manual.',
    code: null,
    followUp: 'Want to compare **RAM vs SSD storage**, or test yourself on volatile vs non-volatile memory?',
  },
  {
    id: 'cloud_computing',
    title: 'Cloud Computing',
    subject: 'Computer Networks & Systems',
    aliases: ['cloud computing', 'cloud storage', 'saas', 'paas', 'iaas', 'aws', 'cloud server'],
    definition:
      '**Cloud Computing** is renting computing power, storage, databases, and software **over the internet on demand** instead of buying and maintaining your own physical servers.\n\n**Three main service models:**\n- **IaaS (Infrastructure):** Rent virtual servers & storage (e.g., AWS EC2).\n- **PaaS (Platform):** Deploy code without managing servers (e.g., Render, Heroku).\n- **SaaS (Software):** Use ready-made apps in a browser (e.g., Google Docs, Gmail, Canva).',
    example:
      '**Simple example — Google Drive / Google Docs:**\nWhen you write a report in Google Docs, you aren’t storing the app or the file solely on your laptop’s hard drive. Google’s remote data centers run the editor, autosave every edit, and let you open the exact same document from your phone or another computer instantly — and if your laptop breaks, your document is still safe.',
    simpler:
      'Cloud computing is like **electricity from a power grid**: you don’t buy your own giant generator for your house — you just plug into the wall, use what you need, and pay only for what you consume.',
    mistakes:
      '**Common misconceptions about Cloud Computing:**\n1. Thinking data floats in the sky — it actually lives on **physical servers inside massive data centers**.\n2. Assuming “cloud” automatically means free or infinitely secure — you still need strong access controls and backups.\n3. Mixing up **cloud storage** (Drive) with full **cloud computing** (running apps, AI models, and databases remotely).',
    comparison:
      '**Cloud vs Local (On-Premises):**\n- **Local:** Fixed hardware cost, you handle updates/repairs, limited scaling.\n- **Cloud:** Pay-as-you-go, provider maintains hardware, scales up/down in seconds from anywhere.',
    code: null,
    followUp: 'Would you like a quick comparison of **IaaS vs PaaS vs SaaS** using a pizza-delivery analogy?',
  },
  {
    id: 'array_indexing',
    title: 'Zero-Based Indexing',
    subject: 'Python Programming',
    aliases: ['zero-based', 'zero based', 'array indexing', 'start at 0', 'index 0', 'human position', 'list indexing'],
    definition:
      'Think of an array index as the **number of steps (offset)** from the beginning of the list:\n\n1. First element = **0 steps** from the start → `index 0`.\n2. Second element = **1 step** from the start → `index 1`.\n3. Third element = **2 steps** from the start → `index 2`.\n\n**Quick formula:** `Python index = Human position − 1`',
    example:
      'For `playlist = ["Intro", "Chorus", "Verse", "Outro"]`, `"Verse"` is the **3rd** song in everyday counting, so its Python index is `3 - 1 = 2` (`playlist[2]`).',
    simpler:
      'Think of an elevator: **Ground Floor is `0`**, so the 1st floor above ground is `1`, and the 2nd floor above is `2`.',
    mistakes:
      'The #1 trap is writing `arr[1]` when you want the first element, or `arr[len(arr)]` when you want the last element (which throws `IndexError`).',
    comparison:
      '**Human counting vs Python indexing:** Humans count `1, 2, 3, 4`; Python indexes `0, 1, 2, 3`. Negative indices count backwards from the end: `-1` is always last.',
    code: 'playlist = ["Intro", "Chorus", "Verse", "Outro"]\n# Position:    1st      2nd      3rd      4th\n# Index:        0        1        2        3\nprint(playlist[0])   # "Intro"\nprint(playlist[2])   # "Verse"\nprint(playlist[-1])  # "Outro"',
    followUp: 'What does `playlist[-2]` return in the example above?',
  },
  {
    id: 'array_last_element',
    title: 'Accessing the Last Array Element',
    subject: 'Python Programming',
    aliases: ['last element', 'last item', 'indexerror', 'len(arr)', 'arr[-1]', 'negative index'],
    definition:
      'If a Python list has `n` items, its length (`len(arr)`) is `n`, so valid positive indices are `0` through `n - 1` — **never `n`**.\n\nUse either safe pattern:\n1. `arr[len(arr) - 1]` — explicitly subtracts 1.\n2. `arr[-1]` — Python’s clean negative-index shortcut for the final item.',
    example:
      'For `nums = [10, 20, 30, 40]`, `len(nums)` is `4`. Asking for `nums[4]` crashes with `IndexError`, while `nums[-1]` cleanly returns `40`.',
    simpler:
      '4 seats numbered `0, 1, 2, 3` have no seat `#4`. Counting `-1` simply grabs the last seat from the right.',
    mistakes:
      'Writing `nums[len(nums)]` is the classic **off-by-one `IndexError`** because `len()` counts starting at 1 while indexing starts at 0.',
    comparison:
      '`arr[len(arr) - 1]` works in almost every programming language; `arr[-1]` is shorter and idiomatic in Python.',
    code: 'nums = [10, 20, 30, 40]\n# nums[4] -> IndexError!\nprint(nums[len(nums) - 1])  # 40\nprint(nums[-1])             # 40 (Pythonic)',
    followUp: 'Want to try a quick **Arrays Practice Quiz** to lock in `arr[-1]` and zero-based indexing?',
  },
  {
    id: 'off_by_one',
    title: 'Off-by-One Errors',
    subject: 'Python Programming',
    aliases: ['off-by-one', 'off by one', 'loop boundary', 'boundary error'],
    definition:
      'An **off-by-one error** occurs when a loop or slice runs **one step too few** or **one step too many**.\n\n1. `range(len(arr))` stops *before* `len(arr)`, visiting every valid index.\n2. `range(len(arr) - 1)` accidentally drops the **last element**.\n3. `range(len(arr) + 1)` crashes with `IndexError`.',
    example:
      'On a 3-item list `["A", "B", "C"]`, `range(len(arr))` yields `0, 1, 2` — hitting all three items safely. Using `enumerate(arr)` avoids manual index math altogether.',
    simpler:
      'Imagine putting fence posts around 3 sections: you count carefully so you don’t miss the last post or step off the edge.',
    mistakes:
      'Subtracting 1 inside `range(len(arr) - 1)` is the most frequent trap because students forget `range()` *already* stops before its upper bound.',
    comparison:
      'Manual `range(len(arr))` requires keeping track of stop bounds; `enumerate(arr)` gives `(index, value)` automatically.',
    code: 'arr = ["A", "B", "C"]\nfor i in range(len(arr)):      # 0, 1, 2\n    print(i, arr[i])\n\nfor i, val in enumerate(arr):  # Cleaner!\n    print(i, val)',
    followUp: 'Which prints more items: `range(4)` or `range(len(["a", "b", "c"]))`?',
  },
  {
    id: 'range_function',
    title: 'Python range()',
    subject: 'Python Programming',
    aliases: ['range(', 'range function', 'stop at 4', 'half-open'],
    definition:
      'In Python, `range(start, stop)` is **half-open**: it **includes `start`** and **excludes `stop`**.\n\nWhy? So `range(0, n)` produces exactly `n` items (`0` to `n - 1`), matching zero-based list indices perfectly.',
    example:
      '`list(range(1, 5))` returns `[1, 2, 3, 4]` (4 numbers — stops right before `5`).',
    simpler:
      'Think of a timer counting “up to, but not past” the stop mark.',
    mistakes:
      'Assuming `range(1, 5)` includes `5`. To include `5`, write `range(1, 6)`.',
    comparison:
      '`range(5)` starts at `0` (`0,1,2,3,4`); `range(1, 5)` starts at `1` (`1,2,3,4`).',
    code: 'print(list(range(1, 5)))  # [1, 2, 3, 4]\nprint(list(range(5)))     # [0, 1, 2, 3, 4]',
    followUp: 'What would `list(range(2, 6))` produce?',
  },
  {
    id: 'enumerate',
    title: 'Python enumerate()',
    subject: 'Python Programming',
    aliases: ['enumerate'],
    definition:
      '`enumerate(iterable)` lets you loop over **both the index and the value** at the same time — no manual `i += 1` counter needed.',
    example:
      'It turns `["Variables", "Loops", "Arrays"]` into pairs: `(0, "Variables")`, `(1, "Loops")`, `(2, "Arrays")`.',
    simpler:
      'It’s like handing out numbered name-tags automatically as each item walks by.',
    mistakes:
      'Writing `for i in range(len(items)):` when you only need the index and item invites off-by-one bugs.',
    comparison:
      '`enumerate(items)` is cleaner and safer than maintaining a manual counter variable.',
    code: 'topics = ["Variables", "Loops", "Arrays"]\nfor index, name in enumerate(topics):\n    print(f"Index {index} -> {name}")',
    followUp: 'Want to try passing `start=1` to `enumerate(topics, start=1)` for human-friendly numbering?',
  },
  {
    id: 'print_vs_return',
    title: 'print() vs return',
    subject: 'Python Programming',
    aliases: ['print and return', 'print vs return', 'return vs print', 'return statement'],
    definition:
      '- **`print()`** displays output on the screen for *humans*, and hands back `None` to your code.\n- **`return`** sends the actual value back to the *caller* so you can save, test, or calculate with it.',
    example:
      'If `add(3, 4)` only uses `print(7)`, then `x = add(3, 4)` sets `x` to `None`. Using `return 7` sets `x` to `7`.',
    simpler:
      '`print` announces the answer out loud; `return` actually hands you the paper.',
    mistakes:
      'Forgetting `return` and getting `TypeError: unsupported operand type(s) for +: NoneType and int` later.',
    comparison:
      'Use `print()` for debugging/display; use `return` for reusable function logic.',
    code: 'def double(x):\n    return x * 2\n\nresult = double(5)  # 10 (can reuse!)\nprint(result)',
    followUp: 'What gets stored in `ans` if a function has no `return` statement at all?',
  },
  {
    id: 'while_loops',
    title: 'while Loops & Infinite Loops',
    subject: 'Python Programming',
    aliases: ['while loop', 'while loops', 'infinite loop', 'infinite while'],
    definition:
      'A `while` loop keeps repeating **as long as its condition stays `True`**. To prevent an infinite loop:\n1. The condition must be able to become `False`.\n2. Update the controlling variable **inside** the loop body (e.g., `count += 1`).',
    example:
      'Starting `count = 0` and running `while count < 3:` with `count += 1` prints exactly 3 times (`0, 1, 2`) and exits cleanly.',
    simpler:
      'Think of filling a glass while it’s below the line — if you never stop pouring or check the level, it overflows forever!',
    mistakes:
      'Forgetting `count += 1` or writing `count = count` leaves the condition permanently `True`.',
    comparison:
      'Use `for` when you know the number of items/steps; use `while` when looping until a condition changes.',
    code: 'count = 0\nwhile count < 3:\n    print(f"Attempt {count}")\n    count += 1  # Crucial update!',
    followUp: 'Want to check what happens if `count += 1` is accidentally unindented outside the loop?',
  },
  {
    id: 'conditionals',
    title: 'Conditional Statements (= vs == & elif)',
    subject: 'Python Programming',
    aliases: ['elif', 'nested if', '==', 'equality vs assignment', 'conditional statement'],
    definition:
      'Two golden rules for Python conditionals:\n1. Use **`==`** to *compare* values (single `=` assigns!).\n2. Order `if / elif` branches from **strictest to broadest**, because Python exits on the *first* `True` condition.',
    example:
      'For `score = 85`, checking `if score >= 80:` before `elif score >= 70:` prints `"Merit"` instead of stopping early at `"Pass"`.',
    simpler:
      'One `=` puts a value inside a box; two `==` asks “are these two boxes equal?”',
    mistakes:
      'Putting `if score >= 70:` before `elif score >= 80:` makes the `80` branch unreachable.',
    comparison:
      'Separate `if` statements evaluate independently; `if/elif/else` picks at most ONE matching branch.',
    code: 'score = 85\nif score >= 80:\n    print("Merit")\nelif score >= 70:\n    print("Pass")\nelse:\n    print("Review")',
    followUp: 'Want to try predicting the output of a tricky `if/elif` snippet?',
  },
  {
    id: 'dynamic_typing',
    title: 'Dynamic Typing & Variables',
    subject: 'Python Programming',
    aliases: ['dynamic typing', 'variables', 'variable', 'reassign', 'f-string', 'f-strings', 'variable type'],
    definition:
      'Python is **dynamically typed**: types belong to **values**, not variable names, so you can reassign a variable from an `int` to a `str` freely. Use **f-strings** (`f"Age: {age}"`) to format values cleanly without `TypeError`.',
    example:
      'After `x = 10; x = "ten"`, `type(x).__name__` returns `"str"`.',
    simpler:
      'A variable name is just a sticky-note label you can peel off a number and stick onto a word.',
    mistakes:
      'Writing `"Age: " + age` fails with `TypeError` — use `f"Age: {age}"` instead.',
    comparison:
      'Unlike Java/C++ (static typing), Python infers types at runtime.',
    code: 'x = 10\nx = "ten"\nprint(type(x).__name__)  # str\nage = 19\nprint(f"Age: {age}")     # Age: 19',
    followUp: 'Want to check when type hints (`age: int = 19`) are helpful in larger Python projects?',
  },
  {
    id: 'api_http',
    title: 'APIs & HTTP Requests',
    subject: 'Web Development',
    aliases: ['what is an api', 'rest api', 'http', 'endpoint', 'json api'],
    definition:
      'An **API (Application Programming Interface)** is a structured contract that lets two software programs talk to each other. In web apps, **REST APIs** use HTTP methods (`GET` read, `POST` create, `PUT` update, `DELETE` remove) and exchange **JSON** data.',
    example:
      'When a weather app opens on your phone, it sends `GET /weather?city=London` to a server and receives structured JSON (`{"temp": 18, "condition": "Cloudy"}`) to display cleanly.',
    simpler:
      'An API is like a **restaurant waiter**: your app (the diner) orders through the waiter (API), and the kitchen (server/database) prepares and sends back the dish.',
    mistakes:
      'Exposing private API keys inside frontend browser code — secret keys must always stay on the backend server.',
    comparison:
      '`GET` fetches data without changing state; `POST` submits new data (like sending a chat prompt or uploading a file).',
    code: null,
    followUp: 'Want to see how LearnLoop AI’s React frontend connects to its FastAPI `/api/tutor/chat` endpoint?',
  },
]

function detectIntent(q) {
  if (/\b(why am i making|my mistake|my mistakes|struggl|keep getting wrong|where do i go wrong)\b/i.test(q)) {
    return 'mistake_diagnosis'
  }
  if (/\b(difference between|compare|versus|\bvs\.?\b)\b/i.test(q)) {
    return 'comparison'
  }
  if (/\b(simpler|simply|eli5|for a beginner|dumb it down|easy analogy|easier way)\b/i.test(q)) {
    return 'simpler'
  }
  if (/\b(explain|what is|what are|define)\b/i.test(q) && /\b(example|for instance|demo|sample)\b/i.test(q)) {
    return 'explain_with_example'
  }
  if (/\b(example|for instance|show me|demo|sample)\b/i.test(q)) {
    return 'example'
  }
  if (/\b(trick|tip|cheat sheet|remember|mnemonic)\b/i.test(q)) {
    return 'trick'
  }
  if (/\b(follow.?up|more detail|elaborate|tell me more|continue|go deeper)\b/i.test(q)) {
    return 'elaborate'
  }
  if (/\b(what is|what are|define|meaning of|explain|how does|how do)\b/i.test(q)) {
    return 'explain'
  }
  return 'general'
}

function isDocumentSpecificQuestion(q) {
  return /\b(uploaded|document|pdf|docx|pptx|notes|slides?|chapter|file|material|according to)\b/i.test(q)
}

function matchConceptFromText(text = '') {
  const lower = text.toLowerCase()
  let best = null
  let bestScore = 0

  for (const entry of CONCEPT_KB) {
    let score = 0
    for (const alias of entry.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      // Use word boundaries for plain word aliases to prevent substring false positives
      const re = /^[a-z0-9\s\-]+$/i.test(alias)
        ? new RegExp(`\\b${escaped}\\b`, 'i')
        : new RegExp(escaped, 'i')
      if (re.test(lower)) {
        score = Math.max(score, alias.length + (alias.includes(' ') ? 8 : 0))
      }
    }
    if (score > bestScore) {
      bestScore = score
      best = entry
    }
  }
  return bestScore > 0 ? best : null
}

function findTopicFromHistory(conversationHistory = []) {
  for (let i = conversationHistory.length - 1; i >= 0; i--) {
    const turn = conversationHistory[i]
    if (turn?.topicId) {
      const byId = CONCEPT_KB.find((c) => c.id === turn.topicId)
      if (byId) return byId
    }
    const matched = matchConceptFromText(turn?.text || '')
    if (matched) return matched
  }
  return null
}

function extractQuestionKeywords(text = '') {
  return [...new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s\-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !QUESTION_STOP_WORDS.has(w) && !/^\d+$/.test(w))
  )]
}

/**
 * Searches uploaded study materials for sentences genuinely answering the student's question.
 */
function searchUploadedMaterials(materials = [], question = '') {
  const keywords = extractQuestionKeywords(question)
  if (!keywords.length || !materials.length) return []

  const scored = []
  for (const mat of materials) {
    for (const ch of mat.chapters || []) {
      const sentences = splitIntoSentences(ch.content || ch.summary)
      for (const sentence of sentences) {
        const lower = sentence.toLowerCase()
        let hits = 0
        for (const kw of keywords) {
          if (lower.includes(kw)) hits++
        }
        if (hits >= 1) {
          scored.push({
            score: hits / keywords.length + hits * 0.25,
            hits,
            fileName: mat.fileName,
            chapterTitle: ch.title,
            sentence,
          })
        }
      }
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}

function findMatchingMemoryForConcept(state, conceptEntry, fallbackTopicName) {
  const label = conceptEntry?.title || fallbackTopicName
  const topicRec = state.topics.find((t) => {
    const tn = t.name.toLowerCase()
    if (tn === label.toLowerCase()) return true
    if (fallbackTopicName && tn === fallbackTopicName.toLowerCase() && conceptEntry?.aliases?.some((a) => tn.includes(a) || a.includes(tn))) {
      return true
    }
    return Boolean(conceptEntry && conceptEntry.aliases.some((a) => a.length >= 4 && (tn.includes(a) || a.includes(tn))))
  })
  const weakMatches = state.weakMemories.filter(
    (w) =>
      !w.resolved &&
      (w.topic.toLowerCase() === label.toLowerCase() ||
        w.concept.toLowerCase().includes(label.toLowerCase()) ||
        (conceptEntry && conceptEntry.aliases.some((a) => w.concept.toLowerCase().includes(a) || w.mistake.toLowerCase().includes(a))))
  )
  return { topicRec, weakMatches }
}

function isFollowUpMessage(q, keywords) {
  return (
    keywords.length <= 2 ||
    /^(give me |show me |can you )?(an |another |a simple |one more )?(example|analogy|tip|hint|simpler|why|how|elaborate|continue|tell me more|more)/i.test(q.trim())
  )
}

export function buildWelcomeMessage(state, topicName) {
  const retrieved = retrieveMemoriesForTopic(state, topicName)
  const firstName = state.student.name.split(' ')[0]
  const topicRecord = retrieved.topicRecord
  const topWeak = retrieved.weakMemories[0]

  if (!retrieved.enabled) {
    return {
      id: `ai-welcome-${Date.now()}`,
      role: 'assistant',
      timestamp: formatTimeNow(),
      isSimulated: true,
      provider: 'simulated',
      memoryUsed: ['Memory disabled in Settings (generic mode)'],
      text: `Hi ${firstName}! Ask me any question about **${topicName}** or another topic — I'll adapt my answer to what you ask.`,
      code: null,
    }
  }

  if (topicName === 'Arrays' && topWeak) {
    const materialNote = retrieved.matchingMaterial
      ? `\n\nI also synced your uploaded notes (**${retrieved.matchingMaterial.fileName}**).`
      : ''
    const assessNote = retrieved.latestAssessment
      ? ` Latest assessment: **${retrieved.latestAssessment.percentage}%** on *${retrieved.latestAssessment.title}*.`
      : ''
    return {
      id: `ai-welcome-${Date.now()}`,
      role: 'assistant',
      timestamp: formatTimeNow(),
      isSimulated: true,
      provider: 'simulated',
      topicId: 'array_indexing',
      memoryUsed: retrieved.items.map((i) => `${i.label}: ${i.value}`),
      text: `Welcome back, ${firstName}! In your previous session, your **${topicName}** accuracy was **${topicRecord.accuracy}%** and you had difficulty with **${topWeak.concept.toLowerCase()}** (${topWeak.mistake.toLowerCase()}).${assessNote}${materialNote}\n\nWhat would you like to ask or practise first?`,
      code: 'scores = [85, 92, 78, 90]\n# Position:  1st  2nd  3rd  4th\n# Index:      0    1    2    3\nprint(scores[0], scores[-1])  # 85 90',
    }
  }

  if (topWeak) {
    const materialNote = retrieved.matchingMaterial
      ? ` Grounded in your uploaded **${retrieved.matchingMaterial.fileName}**.`
      : ''
    return {
      id: `ai-welcome-${Date.now()}`,
      role: 'assistant',
      timestamp: formatTimeNow(),
      isSimulated: true,
      provider: 'simulated',
      memoryUsed: retrieved.items.map((i) => `${i.label}: ${i.value}`),
      text: `Welcome back, ${firstName}! Memory shows **${topicName}** is at **${topicRecord.accuracy}%** accuracy, with **${topWeak.concept.toLowerCase()}** flagged (*${topWeak.mistake}*).${materialNote}\n\nAsk me anything — or type a follow-up question and I’ll keep track of our thread!`,
      code: null,
    }
  }

  return {
    id: `ai-welcome-${Date.now()}`,
    role: 'assistant',
    timestamp: formatTimeNow(),
    isSimulated: true,
    provider: 'simulated',
    memoryUsed: retrieved.items.map((i) => `${i.label}: ${i.value}`),
    text: `Great to see you, ${firstName}! You’ve already mastered **${topicName}** (**${topicRecord.accuracy}%**), so I’ll skip the absolute basics unless you ask. Feel free to explore deeper questions, another subject, or jump straight to your weaker topic (**Arrays**).`,
    code: null,
  }
}

export async function generateTutorResponse(
  state,
  topicName,
  userMessage,
  conversationHistory = [],
  options = {}
) {
  const { requireRealAI = false } = options
  const retrieved = retrieveMemoriesForTopic(state, topicName)
  const docMatches = searchUploadedMaterials(state.materials || [], userMessage)
  const masteredTopics = state.topics.filter((t) => !t.untested && t.accuracy >= 85).map((t) => t.name)

  // Real FastAPI + Gemini LLM path
  if (USE_BACKEND_API) {
    try {
      const res = await fetch(BACKEND_CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: state.student.id,
          subject: state.student.primarySubject,
          topic: topicName,
          message: userMessage,
          conversation_history: conversationHistory
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .slice(-12)
            .map((m) => ({ role: m.role, text: m.text })),
          material_context: docMatches.map(
            (d) => `[${d.fileName} — ${d.chapterTitle}] ${d.sentence}`
          ),
          weak_memories: state.weakMemories
            .filter((w) => !w.resolved)
            .map((w) => `${w.topic} (${w.concept}): ${w.mistake} [${w.occurrences}x]`),
          mastered_topics: masteredTopics,
          preferences: {
            explanation_style: state.preferences.explanationStyle,
            example_preference: state.preferences.examplePreference,
          },
        }),
      })

      if (!res.ok) {
        let detail = `Tutor API returned HTTP ${res.status}.`
        try {
          const errJson = await res.json()
          if (errJson?.detail) detail = errJson.detail
        } catch {
          // keep generic HTTP status message
        }
        if (requireRealAI) {
          throw new Error(detail)
        }
        console.warn('Tutor backend error, using Simulated Mode:', detail)
      } else {
        const data = await res.json()
        if (!data.simulated) {
          return {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            timestamp: formatTimeNow(),
            isSimulated: false,
            provider: data.provider || 'gemini',
            model: data.model || null,
            memoryUsed: data.retrieved_memories || [],
            learningObservation: data.learning_observation || null,
            text: data.reply,
            code: data.code_example || null,
          }
        }
        if (requireRealAI) {
          throw new Error(data.reply || 'Gemini API is not configured on the backend.')
        }
      }
    } catch (err) {
      if (requireRealAI) {
        throw err instanceof Error
          ? err
          : new Error('Unable to reach the FastAPI AI Tutor backend.')
      }
      // Standalone offline demo: fall through transparently to clearly labeled Simulated Mode
    }
  }

  // Simulated response latency for realistic UX
  await new Promise((r) => setTimeout(r, 380 + Math.random() * 260))

  const q = userMessage.trim()
  const intent = detectIntent(q)
  const keywords = extractQuestionKeywords(q)
  const docSpecific = isDocumentSpecificQuestion(q)

  // 1. Direct uploaded-document-grounded answer when question asks about notes or strongly matches
  if (docSpecific && docMatches.length === 0) {
    return {
      id: `ai-${Date.now()}`,
      role: 'assistant',
      timestamp: formatTimeNow(),
      isSimulated: true,
      provider: 'simulated',
      memoryUsed: ['Checked uploaded study materials — no matching excerpt found'],
      text: `I searched your **${(state.materials || []).length} uploaded study material(s)** for **${keywords.join(', ') || q}**, and couldn't find supporting text.\n\nTo avoid inventing information that isn't in your notes, try:\n- Rephrasing using a heading or keyword from your uploaded document.\n- Opening **Study Materials → Document Preview** to verify the chapter text.\n- Asking it as a general concept question instead.`,
      code: null,
    }
  }

  const directConcept = matchConceptFromText(q)
  const isFollowUp = !directConcept && isFollowUpMessage(q, keywords)
  const historyConcept = isFollowUp ? findTopicFromHistory(conversationHistory) : null
  const activeConcept = directConcept || historyConcept

  const strongDocMatch =
    docMatches.length > 0 && (docSpecific || (!directConcept && docMatches[0].hits >= 2))

  if (strongDocMatch) {
    const top = docMatches[0]
    const excerpts = docMatches
      .map((m, idx) => `${idx + 1}. **${m.fileName}** (*${m.chapterTitle}*): "${m.sentence}"`)
      .join('\n')
    const memNotes = retrieved.enabled
      ? [`Grounded in uploaded material: ${top.fileName}`, `Chapter: ${top.chapterTitle}`]
      : ['Memory paused — document search only']

    return {
      id: `ai-${Date.now()}`,
      role: 'assistant',
      timestamp: formatTimeNow(),
      isSimulated: true,
      provider: 'simulated',
      topicId: activeConcept?.id || null,
      memoryUsed: memNotes,
      text: `Based directly on your uploaded study material (**${top.fileName}**):\n\n${excerpts}\n\n**In simple terms:** These lines address your question about **${keywords.slice(0, 3).join(', ') || topicName}** using only facts supported by your notes.`,
      code: null,
    }
  }

  // 2. Question matches a known concept directly OR continues previous turn's concept
  if (activeConcept) {
    const { topicRec, weakMatches } = findMatchingMemoryForConcept(state, activeConcept, topicName)
    const memoryRefs = retrieved.enabled
      ? [
          `Detected concept: ${activeConcept.title} (${activeConcept.subject})`,
          ...(historyConcept && !directConcept ? [`Follow-up context from previous turn: ${activeConcept.title}`] : []),
          ...(topicRec && !topicRec.untested ? [`Stored accuracy: ${topicRec.accuracy}%`] : []),
          ...(weakMatches[0] ? [`Recorded mistake: ${weakMatches[0].mistake} (${weakMatches[0].occurrences}×)`] : []),
        ]
      : [`Memory paused — answering ${activeConcept.title} directly`]

    let body = ''
    let includeCode = false

    if (intent === 'mistake_diagnosis') {
      if (retrieved.enabled && weakMatches.length > 0) {
        const list = weakMatches
          .slice(0, 3)
          .map((w) => `- **${w.concept}** (${w.occurrences}×): ${w.mistake}`)
          .join('\n')
        body = `Based on your **Long-Term Learning Memory**, here are the exact mistakes you’ve repeated in **${activeConcept.title}**:\n\n${list}\n\n**How to fix it:**\n${activeConcept.mistakes}`
      } else {
        body = `You don't have repeated mistakes logged yet for **${activeConcept.title}** in your memory vault — so here are the most common pitfalls students hit (take a quick practice round to track yours automatically):\n\n${activeConcept.mistakes}`
      }
      includeCode = Boolean(activeConcept.code)
    } else if (intent === 'comparison') {
      body = activeConcept.comparison || activeConcept.definition
      includeCode = false
    } else if (intent === 'simpler') {
      body = `Here’s an even simpler way to picture **${activeConcept.title}**${historyConcept ? ' (continuing our conversation)' : ''}:\n\n${activeConcept.simpler}`
      includeCode = false
    } else if (intent === 'explain_with_example') {
      const masteredNote =
        retrieved.enabled && topicRec && !topicRec.untested && topicRec.accuracy >= 85
          ? `*(You already scored **${topicRec.accuracy}%** here, so I’ll keep the fundamentals crisp.)*\n\n`
          : retrieved.enabled && weakMatches[0]
          ? `*(Adapted for your past difficulty with **${weakMatches[0].concept.toLowerCase()}** — ${weakMatches[0].occurrences}× logged.)*\n\n`
          : ''
      body = `${masteredNote}${activeConcept.definition}\n\n${activeConcept.example}`
      includeCode = Boolean(activeConcept.code) && activeConcept.subject === 'Python Programming'
    } else if (intent === 'example') {
      body = `${activeConcept.example}`
      includeCode = Boolean(activeConcept.code)
    } else if (intent === 'trick') {
      body = `Quick memory trick for **${activeConcept.title}**:\n\n${activeConcept.simpler}\n\n${activeConcept.mistakes.split('\n').slice(0, 2).join('\n')}`
      includeCode = Boolean(activeConcept.code)
    } else if (intent === 'elaborate') {
      body = `Going deeper on **${activeConcept.title}**:\n\n${activeConcept.example}\n\n${activeConcept.comparison}`
      includeCode = Boolean(activeConcept.code)
    } else {
      // Standard question-dependent explanation personalized by mastery
      const masteredNote =
        retrieved.enabled && topicRec && !topicRec.untested && topicRec.accuracy >= 85
          ? `*(You already scored **${topicRec.accuracy}%** here, so I’m keeping the fundamentals brief.)*\n\n`
          : retrieved.enabled && weakMatches[0]
          ? `*(Adapted for your past difficulty with **${weakMatches[0].concept.toLowerCase()}** — ${weakMatches[0].occurrences}× logged.)*\n\n`
          : ''

      body = `${masteredNote}${activeConcept.definition}`
      if (/\bexample\b/i.test(q) || activeConcept.id === 'recursion' || activeConcept.id === 'cloud_computing') {
        body += `\n\n${activeConcept.example}`
      }
      includeCode = Boolean(activeConcept.code) && (
        activeConcept.subject === 'Python Programming'
      )
    }

    // Append tailored follow-up prompt (different for every topic!)
    if (activeConcept.followUp) {
      body += `\n\n**Next step:** ${activeConcept.followUp}`
    }

    return {
      id: `ai-${Date.now()}`,
      role: 'assistant',
      timestamp: formatTimeNow(),
      isSimulated: true,
      provider: 'simulated',
      topicId: activeConcept.id,
      memoryUsed: memoryRefs,
      text: body,
      code: includeCode ? activeConcept.code : null,
    }
  }

  // 3. Honest fallback tailored to the student's EXACT unmatched question (never dumps Arrays code!)
  const askedSummary = keywords.slice(0, 4).join(', ') || q
  const prevTurnHint = conversationHistory.filter((m) => m.role === 'user').slice(-2, -1)[0]?.text
  const contextLine = prevTurnHint
    ? `\n- **Conversation context checked:** *"${prevTurnHint.slice(0, 80)}${prevTurnHint.length > 80 ? '…' : ''}"*`
    : ''

  return {
    id: `ai-${Date.now()}`,
    role: 'assistant',
    timestamp: formatTimeNow(),
    isSimulated: true,
    provider: 'simulated',
    memoryUsed: [
      `Parsed question terms: ${askedSummary}`,
      'Simulated AI Mode: topic outside local knowledge base',
    ],
    text: `You asked about **${askedSummary}** — I want to be honest rather than give you a generic Python template.\n\n**LearnLoop AI is currently running in Simulated AI Mode** (no live \`GEMINI_API_KEY\` connected on the FastAPI backend), so my offline knowledge base doesn’t have a full explanation for **"${q}"** yet.${contextLine}\n\n**What you can do right now:**\n- Ask about **Python** (Arrays, Loops, Functions, Conditionals, Variables, **Recursion**), **Machine Learning**, **RAM vs ROM**, **Cloud Computing**, or **APIs**.\n- Upload a **PDF / DOCX / PPTX** on this topic in **Study Materials**, and I’ll answer directly from your notes.\n- Set \`GEMINI_API_KEY\` in \`backend/.env\` and start FastAPI for open-ended live Gemini answers.`,
    code: null,
  }
}

function formatTimeNow() {
  return formatTime(new Date())
}
