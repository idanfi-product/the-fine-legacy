#!/usr/bin/env node
// Make the missing recordings with Kokoro, an open-source voice model that runs
// on this computer:  node scripts/make-voices.mjs && node scripts/voice.mjs
// Never touches a recording that is already there: delete one to have it remade.
// Needs ~/fine-legacy-voices (npm install kokoro-js in it) and ffmpeg.
//   --part 1/3   make only every third line, to run several at once
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = process.env.VOICE_TOOLS || path.join(os.homedir(), 'fine-legacy-voices');
const OUT = process.env.VOICE_OUT || path.join(ROOT, 'assets', 'voice'); // VOICE_OUT: make them somewhere else first

export const CAST = {
    'The player': { voice: 'am_onyx', speed: 1 }, // a dry, deep adventurer; the user's choice
    'Mr. Pemberton': { voice: 'bm_george', speed: 0.88 },
    // The same man, through an old speaker.
    'Intercom (Mr. Pemberton)': { voice: 'bm_george', speed: 0.88, filter: 'highpass=f=450,lowpass=f=2800,acrusher=bits=10:mix=0.25' },
    // Every card, note and letter.
    'Narrator': { voice: 'af_heart', speed: 0.92 },
    'Grandpa David': { voice: 'bm_lewis', speed: 0.85 },
    'Hazel': { voice: 'bf_emma', speed: 0.95 },
    'Arthur': { voice: 'bm_fable', speed: 1 },
    'The Family (birthday card)': { voice: 'af_heart', speed: 0.95 },
    'Mevrouw Brouwer': { voice: 'bf_isabella', speed: 0.9 },
    'Dani': { voice: 'am_puck', speed: 1 },
    'Doorkeeper': { voice: 'am_fenrir', speed: 1 },
    'Poppy': { voice: 'af_kore', speed: 0.92 },
    'Merchant': { voice: 'bm_daniel', speed: 0.9 },
    'Reut': { voice: 'af_nova', speed: 1.05 },
    'Themba': { voice: 'bm_lewis', speed: 0.92 },
    // The party. The children are grown-up voices, pitched (see their filter), until somebody records the real ones.
    'Tal': { voice: 'af_sarah', speed: 0.95 },
    'Yuval': { voice: 'am_michael', speed: 0.92 },
    'Noa': { voice: 'af_bella', speed: 1 },
    'Ori': { voice: 'am_liam', speed: 1 },
    'Maya': { voice: 'af_aoede', speed: 1 },
    'Itamar': { voice: 'af_sky', speed: 1, filter: 'asetrate=22560,aresample=24000,atempo=1.06' },
    'Naomi': { voice: 'af_jessica', speed: 1, filter: 'asetrate=27120,aresample=24000,atempo=0.9' },
    'Raz': { voice: 'am_echo', speed: 1, filter: 'asetrate=25200,aresample=24000,atempo=0.96' },
    'Rani': { voice: 'af_sky', speed: 1, filter: 'asetrate=33600,aresample=24000,atempo=0.75' },
    // The camel and the dolphin are for a person to do.
};
// Written one way, said another.
const SAY = [
    [/ "[\u0590-\u05ff ]+":/g, ':'],
    [/Ma'ayan Baruch/g, 'Mah-yahn Bah-rookh'],
    [/\bSaba\b/g, 'Sahbah'],
    [/\bSavta\b/g, 'Sahvtah'],
    [/\bIdan\b/g, 'Eedan'], [/\b31st\b/g, 'thirty-first'], [/\b40th\b/g, 'fortieth'], [/\b40\b/g, 'forty'], [/\b9 years\b/g, 'nine years'],
    [/Kiryat Shmona/g, 'Keeryaht Shuhmohna'],
    [/NEDERLAND/g, 'Nayderlahnt'],
    [/Tottenham/g, 'Tottnum'],
    [/Van Bree Straat/g, 'Van Bray Straht'],
    [/\bOW\b/g, 'Ouch'],
    [/Portugali/g, 'Portoogahlee'], [/Kfar Giladi/g, 'Kfahr Gilahdee'], [/Ma'agan Michael/g, 'Mah-ahgahn Meekha-ell'],
    [/Gefeliciteerd/g, 'Huh-fay-lee-see-tairt'],
    [/Deur dicht/g, 'Dur dikht'],
    [/Mevrouw/g, 'Muh-vrau'],
    [/Brouwer/g, 'Brower'],
    [/Rishpon/g, 'Rish-pone'],
    [/EILAT|Eilat/g, 'Eh-laht'],
    [/Reut/g, 'Reh-oot'],
    [/astrolabes/g, 'astro-labes'],
    [/HOIST - D\.F\./g, 'Hoist, D F'],
    [/D\. FINE - 1948/g, 'D. Fine, 1948'],
    [/\bBzzzt\b/g, 'Buzz'],
    [/\bA\.G\./g, 'Eigh G'],
    [/\bD\.F\./g, 'D F'],
    [/ - D\./g, ' D.'],
    [/(^|[.!?'] )\.\.\.(?=\S)/g, '$1'],
    [/\b[A-Z]{2,}\b/g, w => w[0] + w.slice(1).toLowerCase()]
];
export const spokenText = t => SAY.reduce((s, [from, to]) => s.replace(from, to), t);

export function readCsv(file) {
    const rows = fs.readFileSync(file, 'utf8').trim().split('\n').slice(1);
    return rows.map(r => [...r.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replace(/""/g, '"')))
        .map(([id, who, , , , text]) => ({ id, who, text }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) await main();

async function main() {
    if (process.argv.includes('--show')) {
        for (const l of readCsv(path.join(ROOT, 'voice', 'script.csv'))) if (spokenText(l.text) !== l.text) console.log(spokenText(l.text));
        process.exit();
    }
    const [part, parts] = (process.argv[process.argv.indexOf('--part') + 1] || '').match(/^\d+\/\d+$/) ? process.argv[process.argv.indexOf('--part') + 1].split('/').map(Number) : [1, 1];
    const have = new Set(fs.readdirSync(OUT).map(f => f.replace(/\.[^.]+$/, '')));
    const todo = readCsv(path.join(ROOT, 'voice', 'script.csv')).filter((l, i) => CAST[l.who] && (!process.env.VOICE_WHO || l.who === process.env.VOICE_WHO) && !have.has(l.id) && i % parts === part - 1);
    const load = p => import(pathToFileURL(path.join(TOOLS, 'node_modules', p)));
    const { env } = await load('@huggingface/transformers/dist/transformers.node.mjs');
    env.cacheDir = path.join(TOOLS, 'models');
    const { KokoroTTS } = await load('kokoro-js/dist/kokoro.js');
    const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
    for (const l of todo) {
        const { voice, speed, filter } = CAST[l.who];
        const wav = path.join(os.tmpdir(), l.id + '.wav');
        await (await tts.generate(spokenText(l.text), { voice, speed })).save(wav);
        const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05';
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-af', [trim, filter, 'loudnorm=I=-18:TP=-2'].filter(Boolean).join(','), '-ar', '24000', '-b:a', '64k', path.join(OUT, l.id + '.mp3')]);
        fs.rmSync(wav);
    }
    console.log(`part ${part}/${parts}: made ${todo.length}`);
}
