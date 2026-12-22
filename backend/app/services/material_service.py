"""Study material extraction, grounded question generation & rubric evaluation service.

Production backend integration points:
- PDF parsing: pypdf / pdfplumber / PyMuPDF
- DOCX parsing: python-docx
- PPTX parsing: python-pptx
- Embeddings / RAG: chunk extracted chapters and upsert into pgvector / Qdrant / Chroma
- LLM calls: pass strictly server-side OPENAI_API_KEY / GEMINI_API_KEY from backend/.env
"""

from typing import Dict, List
from ..schemas.material import (
    AssessmentEvaluateRequest,
    ChapterSummary,
    GeneratedQuestion,
    QuestionGenerationRequest,
    QuestionGenerationResponse,
    StudyMaterialRecord,
)


class MaterialService:
    def __init__(self) -> None:
        self.materials: Dict[str, StudyMaterialRecord] = {}
        self.assessment_history: List[dict] = []

    def register_material(self, record: StudyMaterialRecord) -> StudyMaterialRecord:
        self.materials[record.id] = record
        return record

    def list_materials(self) -> List[StudyMaterialRecord]:
        return list(self.materials.values())

    def generate_questions(self, req: QuestionGenerationRequest) -> QuestionGenerationResponse:
        mat = self.materials.get(req.material_id)
        topic = req.topic or (mat.topics[0] if mat and mat.topics else "Arrays")
        chapter_title = mat.chapters[0].title if mat and mat.chapters else "Chapter 1"
        questions: List[GeneratedQuestion] = []

        for idx in range(req.count):
            q_type = req.question_types[idx % len(req.question_types)]
            marks = 1 if q_type in ("mcq", "true_false") else 2 if q_type == "short_answer" else 4
            questions.append(
                GeneratedQuestion(
                    id=f"q-{idx + 1}",
                    type=q_type,
                    topic=topic,
                    concept=topic,
                    difficulty=req.difficulty,
                    marks=marks,
                    question=f"[Grounded in {chapter_title}] Explain or verify core principle #{idx + 1} for {topic}.",
                    options=["Option A", "Option B", "Option C", "Option D"] if q_type == "mcq" else ["True", "False"] if q_type == "true_false" else None,
                    correct_answer="Option A" if q_type == "mcq" else "True" if q_type == "true_false" else f"Key concept summary for {topic}.",
                    explanation="Replace with live LLM grounded generation via backend/.env.",
                    rubric_keywords=[topic.lower(), "example", "rule"],
                )
            )

        return QuestionGenerationResponse(
            quiz_id=f"quiz-{req.material_id}",
            material_id=req.material_id,
            topic=topic,
            difficulty=req.difficulty,
            total_marks=sum(q.marks for q in questions),
            simulated=True,
            questions=questions,
        )

    def evaluate_assessment(self, req: AssessmentEvaluateRequest) -> dict:
        results = []
        total_marks = 0
        earned_marks = 0.0

        for sub in req.submissions:
            total_marks += sub.max_marks
            if sub.type in ("mcq", "true_false"):
                is_correct = sub.student_answer.strip().lower() == sub.correct_answer.strip().lower()
                awarded = float(sub.max_marks if is_correct else 0)
                method = "auto_objective"
            else:
                ans = sub.student_answer.lower()
                hits = [kw for kw in sub.rubric_keywords if kw.lower() in ans]
                ratio = (len(hits) / len(sub.rubric_keywords)) if sub.rubric_keywords else (0.7 if len(ans) > 20 else 0.0)
                awarded = round(ratio * sub.max_marks, 1)
                is_correct = ratio >= 0.6
                method = "simulated_ai_rubric"

            earned_marks += awarded
            results.append({
                "question_id": sub.question_id,
                "concept": sub.concept,
                "is_correct": is_correct,
                "awarded_marks": awarded,
                "max_marks": sub.max_marks,
                "evaluation_method": method,
            })

        pct = round((earned_marks / total_marks) * 100) if total_marks else 0
        record = {
            "student_id": req.student_id,
            "quiz_id": req.quiz_id,
            "title": req.title,
            "topic": req.topic,
            "total_marks": total_marks,
            "earned_marks": round(earned_marks, 1),
            "percentage": pct,
            "results": results,
            "simulated_evaluation": any(r["evaluation_method"] == "simulated_ai_rubric" for r in results),
        }
        self.assessment_history.insert(0, record)
        return record


material_service = MaterialService()
