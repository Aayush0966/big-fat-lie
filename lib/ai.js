// Gemini AI custom theme generator for Big Fat Lie (no npm dependencies).

const DEFAULT_MODEL = 'gemini-2.5-flash';

function isAiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

async function generateQuestions(topic, excludePrompts = []) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in Vercel environment variables.');
  }

  const cleanTopic = String(topic || '').trim().slice(0, 60);
  if (!cleanTopic) {
    throw new Error('Enter a custom theme first.');
  }

  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const recent = excludePrompts.slice(-60);
  const avoidBlock = recent.length
    ? `\nDo NOT repeat or closely paraphrase any of these already-seen prompts:\n- ${recent.join('\n- ')}`
    : '';

  const systemText = [
    'You write trivia prompts for a Fibbage-style bluffing party game called Big Fat Lie.',
    'Generate 6 surprising, verifiable, factually TRUE trivia statements formatted as fill-in-the-blank prompts.',
    'Rules:',
    '1. Every prompt MUST contain exactly one blank written as ______ (six underscores).',
    '2. Keep each prompt to 1 crisp sentence (under 140 characters).',
    '3. Keep each answer short (1 to 4 words, max 35 characters), specific, and fun for friends to write fake answers around.',
    '4. At most 1 of the 6 answers may be a number or year; prefer words, names, objects, or places.',
    '5. Never include the answer inside the prompt, and only state verified facts.',
  ].join('\n');

  const userText = `Theme: "${cleanTopic}"\nGenerate 6 unique fill-in-the-blank questions.${avoidBlock}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8500),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemText }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: {
        temperature: 0.9,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              prompt: { type: 'STRING' },
              answer: { type: 'STRING' },
            },
            required: ['prompt', 'answer'],
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error('Gemini API key was rejected. Check GEMINI_API_KEY.');
    }
    if (res.status === 429) {
      throw new Error('Gemini rate limit reached. Try again in a moment.');
    }
    throw new Error(`Gemini error (HTTP ${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('AI returned an unexpected format. Try again.');
  }

  if (!Array.isArray(parsed)) {
    throw new Error('AI returned an unexpected format. Try again.');
  }

  const excludeSet = new Set(excludePrompts.map(p => String(p).toLowerCase()));
  const seenLocal = new Set();
  const valid = [];

  for (const item of parsed) {
    const prompt = String(item?.prompt || '').trim();
    const answer = String(item?.answer || '').trim();
    if (!prompt.includes('______') || !answer || answer.length > 40) continue;
    const key = prompt.toLowerCase();
    if (excludeSet.has(key) || seenLocal.has(key)) continue;
    seenLocal.add(key);
    valid.push({ category: 'custom', prompt, answer });
    if (valid.length >= 6) break;
  }

  if (valid.length < 2) {
    throw new Error('Could not generate valid questions for that topic. Try another.');
  }

  return valid;
}

module.exports = { isAiConfigured, generateQuestions };
