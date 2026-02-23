import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '1mb' }));

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn('Warning: GEMINI_API_KEY not set in .env. Gemini calls will fail.');
}
const ai = new GoogleGenAI({ apiKey: apiKey || '' });

/** POST /api/generate-questions — body: { role, count, difficulty, topics, includeCoding } */
app.post('/api/generate-questions', async (req, res) => {
  try {
    const config = req.body;
    const prompt = `Generate ${config.count} interview questions for a ${config.role} position.
  Difficulty: ${config.difficulty}.
  Topics to focus on: ${config.topics || 'General technical and behavioral'}.
  ${config.includeCoding ? 'Include some code-output based questions where appropriate.' : 'Focus on conceptual and architectural questions.'}
  
  Provide exactly ${config.count} questions. Each question must have a clear "modelAnswer" (one concise paragraph).`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING, description: 'The interview question text.' },
              modelAnswer: { type: Type.STRING, description: 'A high-quality model answer (1 paragraph).' },
              type: { type: Type.STRING, description: 'The type of question (e.g., technical, behavioral, coding).' }
            },
            required: ['text', 'modelAnswer', 'type']
          }
        }
      }
    });

    const parsed = JSON.parse(response.text || '[]');
    const questions = parsed.map((q, index) => ({ ...q, id: `q-${index}` }));
    res.json(questions);
  } catch (err) {
    console.error('generate-questions error:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate questions' });
  }
});

/** POST /api/feedback — body: { question, userAnswer } */
app.post('/api/feedback', async (req, res) => {
  try {
    const { question, userAnswer } = req.body;
    const prompt = `Act as an expert interviewer. Provide constructive feedback for this answer.
  Question: ${question}
  User's Answer: ${userAnswer}
  
  Requirements:
  - Keep it to one concise paragraph (max 400 chars).
  - Mention what was good.
  - Suggest specific missing points or improvements.
  - Use professional, encouraging tone.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt
    });

    const feedback = response.text || 'Could not generate feedback at this time.';
    res.json({ feedback });
  } catch (err) {
    console.error('feedback error:', err);
    res.status(500).json({ error: err?.message || 'Failed to get feedback' });
  }
});

/** POST /api/overall-review — body: { questions: [{ id, text, ... }], answers: { [id]: string } } */
app.post('/api/overall-review', async (req, res) => {
  try {
    const { questions, answers } = req.body;
    const interviewData = questions.map((q) => ({
      question: q.text,
      answer: answers[q.id] || 'No answer provided'
    }));

    const prompt = `Analyze these interview responses and provide a summary review.
  Data: ${JSON.stringify(interviewData)}
  
  Instructions:
  - Give an overall score from 0-100.
  - Provide a one-paragraph summary.
  - List 2-3 key strengths.
  - List 2-3 specific areas for improvement.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            summary: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvements: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ['score', 'summary', 'strengths', 'improvements']
        }
      }
    });

    const review = JSON.parse(response.text || '{}');
    res.json(review);
  } catch (err) {
    console.error('overall-review error:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate review' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
