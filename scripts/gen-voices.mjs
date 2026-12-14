// Records every rival leader line with ElevenLabs into public/voices, and
// writes public/voices/manifest.json so the game plays them instead of the
// browser's speech voice.
//
//   $env:ELEVENLABS_API_KEY = "<your key>"
//   node scripts/gen-voices.mjs            # shows what it would record and the character count
//   node scripts/gen-voices.mjs --yes      # records (spends credits; existing files are skipped)
//
// Lines with a platform or good in them ({p}, {g}) are recorded with a neutral
// word in its place; the comm card still shows the exact text.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'voices');

// One voice per leader, from the ElevenLabs voice library. Change these to taste.
const VOICES = {
  halvorsen: { id: '36vXZVpHB6kztsgZIQYZ', note: 'Aurora: British, resonant, cool authority', settings: { stability: 0.62, similarity_boost: 0.8, style: 0.15 } },
  choir: { id: 'W6LGAzr52MjJazvXqoXq', note: 'Grandpa Dave: calm, warm, slightly raspy elder', settings: { stability: 0.5, similarity_boost: 0.8, style: 0.3 } },
  harbors: { id: 'Uuq7wjdJJiAhhZor3Drz', note: 'Brandi LeighAnn: sassy, quick, playful', settings: { stability: 0.38, similarity_boost: 0.8, style: 0.55 } },
};
const MODEL = process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2';
const NEUTRAL = { p: 'this platform', g: 'these goods' };

function loadLines() {
  const src = readFileSync(join(ROOT, 'src', 'data', 'diplomacy.ts'), 'utf8');
  let t = src.slice(src.indexOf('export const LINES'));
  t = t.slice(t.indexOf('{'));
  let depth = 0, end = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '{') depth++;
    if (t[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  return Function(`return (${t.slice(0, end)})`)();
}

const LINES = loadLines();
const jobs = [];
for (const [f, keys] of Object.entries(LINES)) {
  for (const [key, list] of Object.entries(keys)) {
    list.forEach((line, i) => {
      const text = line.replace(/\{(\w)\}/g, (_, k) => NEUTRAL[k] ?? '');
      jobs.push({ f, clip: `${key}-${i}`, text, file: `${f}/${key}-${i}.mp3` });
    });
  }
}
const todo = jobs.filter((j) => !existsSync(join(OUT, j.file)));
const chars = todo.reduce((n, j) => n + j.text.length, 0);
console.log(`${jobs.length} lines, ${todo.length} still to record, ${chars} characters.`);
for (const [f, v] of Object.entries(VOICES)) console.log(`  ${f}: ${v.note}`);

if (!process.argv.includes('--yes')) {
  console.log('\nDry run. Add --yes to record (this spends ElevenLabs credits).');
  process.exit(0);
}
const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error('Set ELEVENLABS_API_KEY first.');
  process.exit(1);
}

const manifestPath = join(OUT, 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
for (const j of jobs) if (existsSync(join(OUT, j.file))) manifest[`${j.f}/${j.clip}`] = j.file;

for (const j of todo) {
  const v = VOICES[j.f];
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.id}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: j.text, model_id: MODEL, voice_settings: v.settings }),
  });
  if (!res.ok) {
    console.error(`Failed on ${j.file}: ${res.status} ${await res.text()}`);
    break;
  }
  mkdirSync(join(OUT, j.f), { recursive: true });
  writeFileSync(join(OUT, j.file), Buffer.from(await res.arrayBuffer()));
  manifest[`${j.f}/${j.clip}`] = j.file;
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
  console.log(`recorded ${j.file}`);
}
console.log(`Done. ${Object.keys(manifest).length} lines in the manifest.`);
