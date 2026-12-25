#!/usr/bin/env node
// Record every line with feeling: Chatterbox, an open-source voice model that runs
// on this computer, performs each sentence separately and copies the voices cast in
// make-voices.mjs.   node scripts/act-voices.mjs           make what is missing (can be stopped and started again)
//                    node scripts/act-voices.mjs --plan    only list what it would do
//                    node scripts/act-voices.mjs --install copy the finished ones into the game
// Each copy needs about 2 GB of memory; run several with --part 1/3, 2/3, 3/3 only when there is plenty free.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CAST, readCsv, spokenText } from './make-voices.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = process.env.VOICE_TOOLS || path.join(os.homedir(), 'fine-legacy-voices');
const HOME = path.join(TOOLS, 'expressive'), OUT = path.join(HOME, 'final'), REFS = path.join(HOME, 'refs');
const GAME = path.join(ROOT, 'assets', 'voice');
const RATE = 24000;
const FEEL = { 'The player': 0.45, 'Narrator': 0.4, 'Mr. Pemberton': 0.45, 'Intercom (Mr. Pemberton)': 0.45 };
const HEAT = { 'The player': 0.55 }; // lower keeps a voice steadier from line to line
const GAP = 0.42; // added between sentences; with the quiet kept around each take it is about 0.55 seconds
const SAMPLE = "Oh, I remember this place! Wait... did you hear that? No, it's nothing. You know, people used to tell me the strangest stories in here, and I believed every single one of them. Well, almost every one!";

// One sentence at a time; a lone word joins its neighbour, because the model stumbles over it.
export function sentences(text) {
    text = text.replace(/(^|[\s(])'([^']*[.!?][^']*)'(?=\s|$)/g, '$1$2'); // a quotation of several sentences would be cut inside its marks
    const parts = text.match(/[^.!?]+(?:[.!?]+["')]*|$)\s*/g)?.map(p => p.trim()).filter(p => /[a-z0-9]/i.test(p)) || [text];
    const out = [];
    for (const p of parts) {
        const last = out[out.length - 1];
        if (last && (last.split(/\s+/).length < 2 || /\b(Mr|Mrs|Dr|St|[A-Z])\.$/.test(last))) out[out.length - 1] = `${last} ${p}`;
        else out.push(p);
    }
    if (out.length > 1 && out[out.length - 1].split(/\s+/).length < 2) out.splice(-2, 2, out.slice(-2).join(' '));
    return out;
}
const words = t => t.split(/\s+/).length;
const freeGB = () => { const s = fs.statfsSync(TOOLS); return s.bavail * s.bsize / 1e9; };

const lines = readCsv(path.join(ROOT, 'voice', 'script.csv')).filter(l => CAST[l.who]);
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(REFS, { recursive: true });
const only = process.argv.includes('--who') ? process.argv[process.argv.indexOf('--who') + 1] : null; // one character: --who Narrator
const skip = process.argv.includes('--skip') ? process.argv[process.argv.indexOf('--skip') + 1] : null; // leave one out while their lines change
const [part, parts] = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1].split('/').map(Number) : [1, 1]; // share the work: --part 1/2
const todo = lines.filter((l, i) => i % parts === part - 1 && (!only || l.who === only) && l.who !== skip && !fs.existsSync(path.join(OUT, l.id + '.mp3')));
if (process.argv.includes('--plan')) {
    const said = todo.flatMap(l => sentences(spokenText(l.text)));
    console.log(`${lines.length} lines, ${todo.length} to make, ${said.length} sentences, ${said.reduce((n, t) => n + words(t), 0)} words; ${freeGB().toFixed(1)} GB free`);
    for (const l of todo.filter((l, i) => i % 60 === 0)) console.log(l.who, '|', sentences(spokenText(l.text)).join(' / '));
    process.exit();
}
if (process.argv.includes('--install')) {
    let n = 0;
    for (const l of lines) { const f = path.join(OUT, l.id + '.mp3'); if (fs.existsSync(f)) { fs.copyFileSync(f, path.join(GAME, l.id + '.mp3')); n++; } }
    console.log(`installed ${n} of ${lines.length}; now run node scripts/voice.mjs`);
    process.exit();
}

// The voices to copy, spoken once by the plainer model
const need = [...new Set(todo.map(l => CAST[l.who].voice))].filter(v => !fs.existsSync(path.join(REFS, v + '.wav')));
if (need.length) {
    const load = p => import(pathToFileURL(path.join(TOOLS, 'node_modules', p)));
    const { env } = await load('@huggingface/transformers/dist/transformers.node.mjs');
    env.cacheDir = path.join(TOOLS, 'models');
    const { KokoroTTS } = await load('kokoro-js/dist/kokoro.js');
    const plain = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
    for (const v of need) await (await plain.generate(SAMPLE, { voice: v, speed: 0.97 })).save(path.join(REFS, v + '.wav'));
    console.log('voices ready; run again to record'); process.exit(); // frees its memory first
}

const { AutoProcessor, ChatterboxModel, env, Tensor } = await import(pathToFileURL(path.join(HOME, 'node_modules/@huggingface/transformers/dist/transformers.node.mjs')));
env.cacheDir = path.join(HOME, 'models');
const id = 'onnx-community/chatterbox-ONNX';
const processor = await AutoProcessor.from_pretrained(id);
const model = await ChatterboxModel.from_pretrained(id, { device: 'cpu', dtype: { speech_encoder: 'fp32', embed_tokens: 'fp32', language_model: 'q4', conditional_decoder: 'fp32' } });
const speakers = {};
async function speaker(v) {
    if (!speakers[v]) {
        const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', path.join(REFS, v + '.wav'), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
        const audio = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
        speakers[v] = await model.encode_speech(new Tensor('float32', audio, [1, audio.length]));
    }
    return speakers[v];
}
// Cut the silence around a take
function tight(a) {
    let i = 0, j = a.length - 1;
    while (i < j && Math.abs(a[i]) < 0.01) i++;
    while (j > i && Math.abs(a[j]) < 0.01) j--;
    return a.subarray(Math.max(0, i - 1200), Math.min(a.length, j + 2400));
}
// How a take ends: semitones between its last voiced moment and the lowest point just before, and the ending against the middle of the sentence.
function ending(a, rate = RATE) {
    const k = 3, sr = rate / k, x = new Float32Array(Math.floor(a.length / k));
    for (let i = 0; i < x.length; i++) x[i] = (a[i * k] + a[i * k + 1] + a[i * k + 2]) / 3;
    const w = Math.round(sr * 0.045), hop = sr / 100, lo = Math.floor(sr / 330), hi = Math.ceil(sr / 58), f = [];
    let loud = 0;
    for (let i = 0; i + w + hi < x.length; i += hop) {
        let e = 0; for (let j = 0; j < w; j++) e += x[i + j] ** 2;
        loud = Math.max(loud, e);
        const r = new Float32Array(hi + 2); let top = 0;
        for (let l = lo - 1; l <= hi + 1; l++) { let s = 0, e2 = 0; for (let j = 0; j < w; j++) { s += x[i + j] * x[i + j + l]; e2 += x[i + j + l] ** 2; } r[l] = s / (Math.sqrt(e * e2) + 1e-9); if (l >= lo && l <= hi) top = Math.max(top, r[l]); }
        let lag = 0; for (let l = lo; l <= hi && !lag; l++) if (r[l] > 0.9 * top && r[l] >= r[l - 1] && r[l] >= r[l + 1]) lag = l; // the shortest good match, so not an octave low
        f.push({ e, hz: top > 0.6 && lag ? sr / lag : 0 });
    }
    // voiced stretches of at least 40 ms; a short high breath at the very end is not voice
    const runs = [];
    f.forEach((p, i) => { if (!p.hz || p.e < loud * 0.004) return; const r = runs[runs.length - 1], b = r && r[r.length - 1]; if (b && b.i === i - 1 && Math.abs(Math.log2(p.hz / b.hz)) < 0.25) r.push({ i, hz: p.hz }); else runs.push([{ i, hz: p.hz }]); });
    const good = runs.filter(r => r.length >= 4), mid = v => [...v].sort((p, q) => p - q)[v.length >> 1];
    const all = mid(good.flat().map(p => p.hz)) || 0; if (!all) return null;
    const v = good.filter(r => { const h = mid(r.map(p => p.hz)); return h < all * 1.9 && h > all * 0.55; }).flat(); if (v.length < 8) return null;
    const tail = v.filter(p => p.i >= v[v.length - 1].i - 55).map(p => p.hz), end = mid(tail.slice(-5)); let low = Infinity;
    for (let i = 2; i + 2 < tail.length; i++) low = Math.min(low, mid(tail.slice(i - 2, i + 3)));
    const st = (p, q) => 12 * Math.log2(p / q);
    return { rise: Math.max(0, st(end, Math.min(low, end))), above: st(end, mid(v.map(p => p.hz))) };
}
const asks = (e, t) => e && !/\?["')]*$/.test(t) && ((e.rise >= 3 && e.above >= -2) || e.rise >= 4.5 || e.above >= 1); // a statement that ends like a question
const doubtful = [];
async function perform(text, who) {
    const feel = (FEEL[who] ?? 0.5) + (/!/.test(text) ? 0.1 : 0), n = words(text);
    let best = null;
    for (let take = 0; take < 5; take++) {
        const wave = await model.generate({ ...await processor(text), ...await speaker(CAST[who].voice), exaggeration: feel, do_sample: true, temperature: Math.max(0.3, (HEAT[who] ?? 0.7) - take * 0.05), max_new_tokens: Math.min(900, 80 + n * 22) });
        const a = tight(Float32Array.from(wave.data)), pace = n / (a.length / RATE);
        const wrong = asks(ending(a), text), off = (pace < 1.1 ? 1.1 / pace : pace > 5.5 ? pace / 5.5 : 1) * (wrong ? 1.4 : 1); // babbling, swallowed words, or a question where there is none
        if (!best || off < best.off) best = { a, off };
        if (off === 1) break;
    }
    if (best.off > 1.3 && n > 2) doubtful.push(`${who}: ${text}`);
    return best.a;
}
// Pauses asked for in voice/pauses.json: [pause] is 0.8 seconds, [pause 2s] is two.
const PAUSES = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice', 'pauses.json'), 'utf8'));
const silence = s => new Float32Array(Math.round(RATE * s));
// A lone word is spoken together with what follows it, and then parted at the longest quiet spot.
function partAt(a, seconds) {
    const step = 240, quiet = [];
    for (let i = 0; i + step <= a.length * 0.7; i += step) { let m = 0; for (let k = i; k < i + step; k++) m = Math.max(m, Math.abs(a[k])); quiet.push(m < 0.02); }
    let best = [0, 0], from = -1;
    quiet.forEach((q, i) => { if (!q) { from = -1; return; } if (from < 0) from = i; if (from > 8 && i - from > best[1]) best = [from, i - from]; });
    console.log(`parted after ${(best[0] * step / RATE).toFixed(2)} s, where it was quiet for ${(best[1] * step / RATE).toFixed(2)} s`);
    const at = (best[0] + (best[1] >> 1)) * step;
    return [a.subarray(0, at), silence(seconds), a.subarray(at)];
}
async function performLine(l) {
    const gap = silence(GAP), bits = [], marked = (PAUSES[l.text] || l.text).split(/\s*\[pause(?: ([\d.]+)s)?\]\s*/);
    let lone = null;
    for (let i = 0; i < marked.length; i += 2) {
        const list = sentences(spokenText(marked[i])), rest = marked[i + 1] === undefined ? 0.8 : Number(marked[i + 1]), last = i + 2 >= marked.length;
        if (!last && words(marked[i]) < 2) { lone = { word: list[0], rest }; continue; }
        for (const [k, s] of list.entries()) {
            if (k) bits.push(gap);
            if (lone && !k) { bits.push(...partAt(await perform(`${lone.word} ${s}`, l.who), lone.rest)); lone = null; }
            else bits.push(await perform(s, l.who));
        }
        if (!last) bits.push(silence(rest));
    }
    return bits;
}
const started = Date.now(); let made = 0;
for (const l of todo) {
    if (freeGB() < 1.5) { console.log('stopping: less than 1.5 GB free on the disk'); break; }
    const bits = await performLine(l);
    const pcm = Buffer.concat(bits.map(b => Buffer.from(b.buffer, b.byteOffset, b.byteLength)));
    const tmp = path.join(OUT, l.id + '.part.mp3');
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-af', [CAST[l.who].filter, 'loudnorm=I=-18:TP=-2'].filter(Boolean).join(','), '-ar', String(RATE), '-b:a', '64k', tmp], { input: pcm });
    fs.renameSync(tmp, path.join(OUT, l.id + '.mp3'));
    if (++made % 25 === 0) console.log(`${made}/${todo.length}, ${Math.round((Date.now() - started) / 60000)} min`);
}
console.log(`made ${made} of ${todo.length} in ${Math.round((Date.now() - started) / 60000)} min`);
if (doubtful.length) console.log('listen to these:\n' + doubtful.join('\n'));
