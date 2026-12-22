# LearnLoop AI — Personal Study Tutor with Long-Term Memory

**LearnLoop AI** is a modern, responsive EdTech SaaS prototype built for hackathon presentation. Unlike stateless chatbots that forget every conversation, LearnLoop AI maintains a **persistent long-term learning memory** that remembers past study sessions, repeated mistakes, weak topics, and learning preferences — then actively adapts future tutoring sessions and updates mastery scores automatically after every practice round.

---

## Key Innovation: The Long-Term Memory Loop

```text
Previous Session → Memory Storage → Memory Retrieval → Personalised Tutoring → Memory Update
```

1. **Previous Session**: Captures answers, quiz accuracy, duration, and confusion points.
2. **Memory Storage**: Persists learning history, repeated mistake patterns, and student preferences (`localStorage` on frontend demo; SQLite + RAG/vector-ready backend structure).
3. **Memory Retrieval**: Fetches relevant memories when starting a topic (e.g., *Arrays — 40% accuracy, zero-based indexing mistake*).
4. **Personalised Tutoring**: Adapts explanations, examples, and tone to fix recurring errors using the student's preferred style.
5. **Automatic Memory Update**: Re-calculates topic accuracy, logs new mistake patterns, displays a live **Before → After Memory Diff**, and refreshes every chart across the app immediately.

---

## Features & Pages

- **Dashboard**: Welcome hero card with dynamic **AI Memory Insight**, **Continue Learning** CTA, overall mastery ring, dynamic KPI cards (study hours, completed topics, learning streak, latest quiz/assessment score), Recharts weekly learning activity chart, strong/weak topics, recent sessions, and recommended next activity.
- **Study Materials**: Drag-and-drop **PDF, DOCX, and PPTX** upload with real client-side text extraction (`pdfjs-dist`, `mammoth`, `jszip`), file validation, document preview, automatic chapter segmentation, key concept & topic detection, chapter summaries, and persistent storage (`localStorage`). Includes an inline **AI-Based Question Generator** (chapter, topic, difficulty, count, **MCQ / True-False / Short Answer / Descriptive**) strictly grounded in the uploaded material.
- **Practice & Assessments**: Interactive assessment workspace with question navigator (answered/flagged/current), objective auto-grading (MCQ & True/False), **simulated AI-assisted rubric evaluation** (Short Answer & Descriptive), marks & percentage report, per-question explanations, persistent **Assessment History**, and automatic updates to Weak Topic Analysis, Long-Term Memory, Recommendations, and Dashboard.
- **AI Study Tutor**: Subject & topic selectors (including newly uploaded material topics), collapsible **Retrieved Memories** banner (including uploaded materials, recent assessments, and active recommendations), rich formatted chat with syntax-highlighted Python code blocks, clearly labeled **Simulated AI Mode**, suggested questions, persistent conversation history, clear chat, and **Interactive Practice Mode**.
- **My Learning Memory**: Visual 5-stage workflow diagram, interactive **Memory Retrieval Inspector**, live **Automatic Memory Update Log**, **Uploaded Material Topics**, **Assessment Memory**, **Saved Recommendations**, Weak Topic Memory, Previous Learning History, and Learning Preferences.
- **Weak Topic Analysis**: Dynamically updates after every assessment (including newly indexed uploaded-material topics), color-coded mastery tiers (**Strong / Good / Needs Improvement / Weak**), Recharts horizontal bar chart + competency radar chart, and **Practise Now** deep links.
- **Study Recommendations**: Dynamically generated from actual assessment results, weak topics, repeated mistakes, uploaded materials, and history — with **Mark Completed** tracking and an interactive **Visual Daily Study Planner**.
- **Progress Tracking**: Interactive **Weekly / Monthly** toggle driving study time and quiz score history charts, improvement comparison bars, milestones, and achievements.
- **Settings**: Student profile editor, learning preferences, daily goal slider, notification & memory toggles, **Export Memory JSON**, and **Reset Demo Data**.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS v4, Lucide React, Recharts
- **Backend Scaffold**: Python FastAPI, SQLAlchemy (SQLite initially), Pydantic v2
- **Persistence**: Browser `localStorage` for instant hackathon demo persistence
- **AI Layer**: Simulated memory-aware tutoring adapter with clean swap point for server-side LLM APIs (never exposes API keys in frontend code)

---

## Project Structure

```text
Memora/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── src/
│   ├── main.jsx
│   ├── index.css
│   ├── App.jsx
│   ├── context/AppContext.jsx
│   ├── data/seedData.js
│   ├── services/
│   │   ├── memoryEngine.js
│   │   └── aiTutorService.js
│   ├── components/
│   │   ├── layout/ (Sidebar, Topbar)
│   │   ├── common/ (Badge, ProgressRing, CodeBlock, StatCard, Toast)
│   │   └── memory/ (MemoryWorkflow, MemoryDiffModal)
│   └── pages/
│       ├── DashboardPage.jsx
│       ├── TutorPage.jsx
│       ├── MemoryPage.jsx
│       ├── WeakTopicsPage.jsx
│       ├── RecommendationsPage.jsx
│       ├── ProgressPage.jsx
│       └── SettingsPage.jsx
└── backend/
    ├── requirements.txt
    ├── .env.example
    └── app/
        ├── main.py
        ├── routes/ (tutor.py, memory.py, analytics.py)
        ├── services/ (ai_service.py, memory_service.py, recommendation_service.py)
        ├── database/ (db.py, models.py)
        └── schemas/ (student.py, memory.py, session.py)
```

---

## Quick Start (Frontend Demo)

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

To build for production:

```bash
npm run build
npm run preview
```

---

## Running the FastAPI Backend (Optional)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs will be available at `http://localhost:8000/docs`.

### API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/tutor/chat` | Memory-aware AI tutoring response |
| `GET` | `/api/memory` | Retrieve student topic mastery, weak memories & preview |
| `POST` | `/api/memory/update` | Update topic mastery & mistake patterns after practice |
| `POST` | `/api/materials/upload` | Upload & register PDF, DOCX, or PPTX study material |
| `GET` | `/api/materials` | List uploaded study materials & chapter summaries |
| `POST` | `/api/materials/generate-questions` | Generate grounded MCQ / T-F / Short / Descriptive questions |
| `POST` | `/api/assessments/evaluate` | Evaluate objective + descriptive answers & update memory |
| `GET` | `/api/assessments/history` | Retrieve completed assessment history |
| `GET` | `/api/analytics/progress` | Progress analytics & weekly/monthly activity |
| `GET` | `/api/recommendations` | Prioritized adaptive study recommendations |
| `GET` | `/api/health` | Service health & active LLM provider status |

To connect the React frontend to FastAPI, set `USE_BACKEND_API = true` in `src/services/aiTutorService.js`.

---

## Sample Student Profile

- **Name**: Alex Morgan
- **Subject**: Python Programming
- **Mastery Snapshot**: Variables (`90%`), Conditional Statements (`80%`), Functions (`75%`), Loops (`65%`), Arrays (`40%`)
- **Known Difficulties**: Zero-based indexing, accessing the last array element (`arr[-1]` vs `len(arr)`), off-by-one errors
- **Preferences**: Simple explanations, step-by-step examples, short practice questions, 25-minute sessions
