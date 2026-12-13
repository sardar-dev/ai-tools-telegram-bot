// Random "creative constraints" injected into every Gemini request so that
// two posts in the same theme never come out looking alike. Gemini is told to
// USE these picks, which breaks its habit of converging on the same
// subject / light / lens every time.

const SUBJECTS = [
  "a South Asian woman in her late 20s with long wavy dark hair and a small nose stud",
  "a young Pakistani man with a neatly trimmed beard and thick dark eyebrows",
  "a Black woman in her 30s with a short natural afro and warm brown skin",
  "an East Asian man in his mid 20s with a textured undercut and round glasses",
  "a middle-aged man with silver-streaked hair, deep laugh lines and a strong jaw",
  "a Latina woman with thick curly auburn hair and freckles across her nose",
  "a Middle Eastern woman with expressive hazel eyes and a loosely draped silk scarf",
  "a tall young man with curly blond hair and a gentle, slightly shy expression",
  "an elderly woman with long braided white hair and kind, deeply lined eyes",
  "a Southeast Asian woman with a sleek shoulder-length bob and bold red lipstick",
  "a muscular man in his 30s with a shaved head and a calm, steady gaze",
  "a young woman with platinum pixie-cut hair and a tiny silver septum ring",
];

const LIGHTING = [
  "low golden-hour sun raking in from the side with a warm rim light",
  "soft overcast window light with gentle, even shadows",
  "dramatic blue-hour glow mixed with warm practical lamps",
  "hard midday sun casting crisp graphic shadows",
  "neon signage spilling pink and cyan light across the face",
  "candlelight and firelight flickering with deep amber falloff",
  "misty dawn light diffused through thin fog",
  "single strong key light with deep chiaroscuro shadows",
];

const LENSES = [
  "shot on 35mm f/1.4 lens",
  "shot on 50mm f/1.2 lens",
  "shot on 85mm f/1.4 lens",
  "shot on 24mm f/2.8 lens with a slightly wide, immersive feel",
  "shot on 135mm f/2 lens with heavy background compression",
  "shot on medium-format 80mm f/1.9 lens",
];

const PALETTES = [
  "warm amber and deep teal color grade",
  "muted earthy tones with soft film contrast",
  "rich saturated jewel tones",
  "cool desaturated steel-blue palette with one warm accent",
  "soft pastel peach and sage palette",
  "high-contrast black, white and a single crimson accent",
];

const CAMERA_ANGLES = [
  "slightly low angle looking up",
  "eye-level and intimate",
  "high angle looking gently down",
  "three-quarter profile",
  "candid over-the-shoulder glance back at the camera",
  "tight chest-up framing",
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Returns one random combination of constraints per call.
function pickConstraints() {
  return {
    subject: pick(SUBJECTS),
    lighting: pick(LIGHTING),
    lens: pick(LENSES),
    palette: pick(PALETTES),
    angle: pick(CAMERA_ANGLES),
  };
}

module.exports = { pickConstraints };
