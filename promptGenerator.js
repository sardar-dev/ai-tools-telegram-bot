const fetch = require("node-fetch");
const STYLES = require("./styles");
const { pickConstraints } = require("./variety");

// Override with the GEMINI_TEXT_MODEL env var if a model name changes.
// Fallbacks are tried in order if the primary model errors out.
const TEXT_MODELS = [
  process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash",
  "gemini-2.5-flash",
];

const MIN_WORDS = 60;
const MAX_WORDS = 110;
const MAX_ATTEMPTS = 3;

const BANNED_FILLER_WORDS = [
  "beautiful", "amazing", "stunning", "breathtaking", "incredible",
  "awesome", "gorgeous", "epic", "magical", "wonderful", "masterpiece",
];

const REQUIRED_ELEMENTS_HINT = [
  "the subject, using the SUBJECT constraint below as the base (add a specific age feel, hair, and one distinctive detail)",
  "a specific, concrete setting with 2-3 environmental details (objects, textures, weather)",
  "specific wardrobe/styling details (fabrics, colors, accessories)",
  "a specific pose, hand placement and facial expression",
  "lighting and atmosphere, using the LIGHTING constraint",
  "the camera/lens spec, using the LENS constraint",
  "the color palette/grade, using the PALETTE constraint, plus resolution tags (e.g. \"8k resolution\")",
];

function pickRandomStyle() {
  return STYLES[Math.floor(Math.random() * STYLES.length)];
}

function buildInstruction(style, c) {
  return `You write AI portrait-photography prompts for a social media channel whose audience saves and copies prompts that produce scroll-stopping, photorealistic results. Match the density and structure of the example exactly — this is NOT a short one-line description.

THEME: "${style.label}"

Example at the exact density and structure required (do NOT reuse its subject, setting, wardrobe or pose — invent something completely different):
"${style.example}"

CREATIVE CONSTRAINTS for this prompt (use them, adapt wording naturally):
- SUBJECT: ${c.subject}
- LIGHTING: ${c.lighting}
- LENS: ${c.lens}
- PALETTE: ${c.palette}
- FRAMING: ${c.angle}

REQUIRED STRUCTURE — include ALL of these, woven into one flowing paragraph:
${REQUIRED_ELEMENTS_HINT.map((e) => `- ${e}`).join("\n")}

STRICT RULES:
- ONE paragraph, ${MIN_WORDS}-${MAX_WORDS} words. Under ${MIN_WORDS} words is a FAILURE.
- Be concrete and visual: name materials, textures and objects instead of vague mood words. Every detail must be something a camera could actually capture.
- The subject is fully fictional — never a real named person, celebrity, or copyrighted character/brand.
- Never use these overused filler words: ${BANNED_FILLER_WORDS.join(", ")}.
- Safe for work, no violence, no disturbing or sexualized content.
- Return ONLY the prompt text — no preamble, no quotes, no markdown, no labels, no word count.`;
}

// Strips wrapping quotes / markdown / labels the model sometimes adds.
function cleanPrompt(text) {
  const stripQuotes = (s) => s.trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
  return stripQuotes(
    stripQuotes(
      text
        .replace(/^```[a-z]*\n?|```$/gim, "")
        .replace(/[*_`#]/g, "")
        .replace(/\s*\n+\s*/g, " ")
    ).replace(/^(image\s+)?prompt\s*:\s*/i, "")
  );
}

function wordCount(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

// Returns a list of problems; empty list means the prompt is good.
function findProblems(text) {
  const problems = [];
  const words = wordCount(text);
  if (words < MIN_WORDS) problems.push(`too short (${words} words)`);
  if (words > MAX_WORDS + 25) problems.push(`too long (${words} words)`);
  const lower = text.toLowerCase();
  const banned = BANNED_FILLER_WORDS.filter((w) => lower.includes(w));
  if (banned.length) problems.push(`filler words: ${banned.join(", ")}`);
  if (!/\b\d{2,3}\s?mm\b/i.test(text)) problems.push("no lens spec");
  if (!/\b(4k|8k|resolution)\b/i.test(text)) problems.push("no resolution tag");
  // A prompt that ends mid-sentence means the model hit its token limit.
  if (!/[.!?]$/.test(text.trim())) problems.push("looks truncated");
  return problems;
}

async function callGeminiModel(model, instruction, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: instruction }] }],
      // Generous token budget: "thinking" models spend part of it before
      // writing, and a tight cap truncated or emptied the prompt.
      generationConfig: { temperature: 1.0, maxOutputTokens: 2048 },
    }),
  });

  const data = await res.json();
  if (data.error) {
    throw new Error(`Gemini API error (${model}): ${data.error.message}`);
  }

  // Join every non-thought text part, not just parts[0].
  const parts = data.candidates?.[0]?.content?.parts || [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join(" ")
    .trim();
  if (!text) {
    throw new Error(`Gemini (${model}) returned no prompt text.`);
  }
  return text;
}

// Tries each model in order until one answers.
async function callGemini(instruction, apiKey) {
  let lastError;
  for (const model of TEXT_MODELS) {
    try {
      return await callGeminiModel(model, instruction, apiKey);
    } catch (err) {
      lastError = err;
      console.log(`[promptGenerator] ${err.message}`);
    }
  }
  throw lastError;
}

// Generates { style, prompt }: a dense, structured portrait prompt built
// around a random theme plus random creative constraints (subject, light,
// lens, palette, framing) so no two posts look alike. Retries when the
// result fails validation and, as a last resort, posts the best attempt
// rather than failing the whole run.
async function generateImagePrompt() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY env var.");
  }

  const style = pickRandomStyle();
  let best = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const instruction = buildInstruction(style, pickConstraints());
    const prompt = cleanPrompt(await callGemini(instruction, apiKey));
    const problems = findProblems(prompt);

    if (!problems.length) {
      return { style: style.label, prompt };
    }

    console.log(`[promptGenerator] Attempt ${attempt} rejected: ${problems.join("; ")}`);
    if (!best || problems.length < best.problems.length) {
      best = { prompt, problems };
    }
  }

  // Never post something truncated or empty; anything else is acceptable.
  if (best && wordCount(best.prompt) >= 45) {
    return { style: style.label, prompt: best.prompt };
  }
  throw new Error("Could not generate an acceptable prompt after retries.");
}

module.exports = { generateImagePrompt, cleanPrompt, findProblems };
