#!/usr/bin/env node
// Voice recordings for the game. Run after changing dialogue or adding recordings:
//   node scripts/voice.mjs
// 1. Reads every spoken line, and every card and letter, out of index.html and writes voice/script.html (to
//    record from) and voice/script.csv (for a voice tool), with a file name each.
// 2. Looks in assets/voice/ and writes index.json, which tells the game which
//    lines have a recording. Lines without one use the computer voice.
// Needs a checkout of adventurer with its packages installed, as editor.sh does.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ADVENTURER = process.env.ADVENTURER || path.join(ROOT, '..', 'adventurer');
const ts = createRequire(path.join(ADVENTURER, 'package.json'))('typescript');

// Not recorded: the old story's rooms, which are being rewritten, and tools.
const OLD_ROOMS = ['club', 'library', 'archive', 'shop'];
const OLD_ITEMS = ['clubPhoto', 'amsterdamAddress', 'jukeboxToken', 'louEnvelope', 'louLetter', 'brassKey', 'sketchbook', 'depositSlip', 'openSlip', 'brotherStone', 'yellowScarf', 'chisel', 'oliveStone', 'workOrder'];
const SKIP_SECTIONS = ['3b', '3c', '9', '12'];
// How the script names the parts of the code that aren't a room.
const PLACES = { 1: 'Things you carry', 3: "Puzzles: Ma'ayan Baruch", '3a': 'Puzzles: Johannesburg and Liliesleaf', '3a-2': 'Puzzles: London and Egypt', 10: 'Anywhere', 11: 'Arriving somewhere', '12b': 'The opening' };
const ROOM_NAMES = {};
const PLAYER = 'player';
const CAST = { player: 'The player', pemberton: 'Mr. Pemberton', intercom: 'Intercom (Mr. Pemberton)', camel: 'Camel',
    narrator: 'Narrator', david: 'Grandpa David', hazel: 'Hazel', arthur: 'Arthur', idan: 'Idan (his own voice)', brouwer: 'Mevrouw Brouwer', dani: 'Dani',
    doorkeeper: 'Doorkeeper', poppy: 'Poppy', merchant: 'Merchant', tal: 'Tal', yuval: 'Yuval', noa: 'Noa', ori: 'Ori', maya: 'Maya', itamar: 'Itamar', naomi: 'Naomi', raz: 'Raz', rani: 'Rani', everybody: 'Everybody', reut: 'Reut', themba: 'Themba', dolphin: 'Dolphin' };
// What a ${...} in a spoken line can be, by its variable name.
const FILL = { n: [4, 12, 48, 63], year: [1939, 1961, 1963] };

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const at = html.indexOf('>', html.indexOf('<script')) + 1;
const source = html.slice(0, at).replace(/[^\n]/g, ' ') + html.slice(at, html.indexOf('</script>', at));
const file = ts.createSourceFile('index.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const K = ts.SyntaxKind;

const sections = [...source.matchAll(/^    \/\/ (\d+[a-z]?(?:-\d)?)\. (.+)$/gm)].map(m => ({ at: m.index, id: m[1], name: m[2] }));
const sectionOf = pos => sections.filter(s => s.at <= pos).pop() || { id: '', name: '' };
const lines = new Map();
const unresolved = [];

const keyOf = n => n.name && (n.name.text ?? n.name.getText());
function where(node) {
    let room = '', spot = '', fn = '', old = false;
    for (let p = node.parent; p; p = p.parent) {
        if (p.kind === K.ObjectLiteralExpression) {
            const get = k => p.properties.find(q => keyOf(q) === k && q.initializer?.text !== undefined)?.initializer.text;
            if (get('walkTo') === undefined && p.properties.some(q => keyOf(q) === 'hotspots')) { room = get('id') || room; ROOM_NAMES[room] = get('title'); }
            else if (!spot && get('name')) spot = get('name');
        }
        if (p.kind === K.PropertyAssignment && OLD_ITEMS.includes(keyOf(p))) old = true;
        if (p.kind === K.IfStatement && OLD_ROOMS.some(r => p.expression.getText().includes(`roomId === '${r}'`))) old = true;
        if (!fn && p.kind === K.FunctionDeclaration) fn = p.name.text;
    }
    return { room, spot, fn: fn.replace(/([A-Z])/g, ' $1').toLowerCase(), old: old || OLD_ROOMS.includes(room) || SKIP_SECTIONS.includes(sectionOf(node.getStart()).id) };
}
function emit(text, speaker, node, place) {
    text = text.replace(/\s*\n\s*/g, ' ').trim();
    if (!/[a-z]/i.test(text)) return;
    const w = where(node), s = sectionOf(node.getStart());
    if (w.old) return;
    const key = `${speaker}|${text}`;
    if (!lines.has(key)) lines.set(key, { speaker, text, place: place || ROOM_NAMES[w.room] || PLACES[s.id] || s.name, about: w.spot || w.fn });
}
// The strings an expression can turn into, as said by `speaker`.
function spoken(n, speaker, strict) {
    if (!n) return;
    switch (n.kind) {
        case K.StringLiteral: case K.NoSubstitutionTemplateLiteral:
            if (!strict || /[a-z].*[.!?…'")]$/i.test(n.text)) emit(n.text, speaker, n);
            return;
        case K.ConditionalExpression: spoken(n.whenTrue, speaker, strict); spoken(n.whenFalse, speaker, strict); return;
        case K.ParenthesizedExpression: spoken(n.expression, speaker, strict); return;
        case K.ArrowFunction: if (n.body.kind !== K.Block) spoken(n.body, speaker, strict); return;
        case K.TemplateExpression: {
            if (where(n).old) return;
            const v = n.templateSpans.length === 1 && FILL[n.templateSpans[0].expression.getText()];
            if (v) for (const x of v) emit(n.head.text + x + n.templateSpans[0].literal.text, speaker, n);
            else if (/ /.test(n.head.text + n.templateSpans[0].literal.text)) unresolved.push(n);
            return;
        }
        case K.CallExpression: case K.NullKeyword: case K.TrueKeyword: case K.FalseKeyword: case K.ObjectLiteralExpression: return;
        default: return; // a variable: its text is found where it is written
    }
}
// Cards and letters: the parts marked data-by, as ui.js reads them out.
const silent = [];
const plain = t => t.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]*>/g, '')
    .replace(/&(nbsp|middot|amp|lt|gt|quot);/g, (m, e) => ({ nbsp: ' ', middot: '\u00b7', amp: '&', lt: '<', gt: '>', quot: '"' })[e]).replace(/\s+/g, ' ').trim();
function paper(n) {
    if (where(n).old) return;
    const text = n.kind === K.TemplateExpression ? n.head.text + n.templateSpans.map(s => s.literal.text).join('') : n.text;
    const rest = text.replace(/<(\w+)([^>]*\bdata-by="([a-z]+)"[^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, attrs, by, inside) => {
        const say = attrs.match(/data-say="([^"]*)"/);
        emit(say ? plain(say[1]) : plain(inside.replace(/<(\w+)[^>]*\bdata-mute\b[^>]*>[\s\S]*?<\/\1>/g, '')), by, n, 'Cards and letters');
        return '';
    });
    for (const m of rest.matchAll(/<(p|div)\b[^>]*>([^<]+)/g)) if (plain(m[2])) silent.push(`${where(n).fn.replace('show ', '')}: ${plain(m[2])}`);
}
const talks = n => { for (let p = n.parent; p; p = p.parent) if (p.kind === K.FunctionDeclaration) return p.name.text !== 'talk' && /\btalk\(/.test(p.body.getText()); return false; };
const speakerOf = n => n.kind === K.NullKeyword ? PLAYER : n.kind === K.StringLiteral && /^[a-z]+$/.test(n.text) ? n.text : null;
(function walk(n) {
    if ((n.kind === K.TemplateExpression || n.kind === K.NoSubstitutionTemplateLiteral) && /data-by=/.test(n.getText())) paper(n);
    if (n.kind === K.VariableDeclaration && n.name.getText() === 'BIRTHDAY_CARD')
        for (const p of n.initializer.properties) for (const t of p.initializer.elements || [p.initializer]) emit(t.text, 'idan', t, 'Cards and letters');
    if (n.kind === K.PropertyAssignment && ['verbs', 'onItem'].includes(keyOf(n)) && n.initializer.properties)
        for (const p of n.initializer.properties) spoken(p.initializer, PLAYER);
    if (n.kind === K.CallExpression && n.expression.getText() === 'say')
        spoken(n.arguments[0], n.arguments[1] ? speakerOf(n.arguments[1]) || PLAYER : PLAYER);
    if (n.kind === K.ArrayLiteralExpression && n.elements.length === 2 && speakerOf(n.elements[0]) && n.elements[1].kind !== K.NumericLiteral
        && n.elements[1].kind !== K.ArrayLiteralExpression) spoken(n.elements[1], speakerOf(n.elements[0]), true);
    // What he can choose to say in a conversation: options shown with talk()
    if (n.kind === K.PropertyAssignment && keyOf(n) === 'text' && talks(n)) { spoken(n.initializer, PLAYER); if (/^`Shelf/.test(n.initializer.getText())) emit('Shelf 40.', PLAYER, n); }
    if (n.kind === K.VariableDeclaration && n.name.getText() === 'STORY')
        for (const q of n.initializer.elements) for (const o of q.properties.find(p => keyOf(p) === 'options').initializer.elements) emit(o.text, PLAYER, o);
    if (n.kind === K.ReturnStatement) spoken(n.expression, PLAYER, true);
    if (n.kind === K.PropertyAssignment && keyOf(n) === 'say') spoken(n.initializer, PLAYER, true);
    if (n.kind === K.VariableDeclaration && /_(STOPS|LINES)$/.test(n.name.getText()) && n.initializer?.properties)
        for (const p of n.initializer.properties) spoken(p.initializer, PLAYER, true);
    ts.forEachChild(n, walk);
})(file);

lines.set('player|Voice on.', { speaker: PLAYER, text: 'Voice on.', place: 'Anywhere', about: 'voice button' });

const slug = t => t.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').split('-').filter(Boolean).slice(0, 5).join('-');
const all = [...lines.values()].map(l => ({ ...l, id: `${l.speaker}-${slug(l.text)}-${createHash('sha1').update(l.speaker + l.text).digest('hex').slice(0, 4)}` }));

// --- Recordings ---
const VOICE = path.join(ROOT, 'assets', 'voice');
fs.mkdirSync(VOICE, { recursive: true });
const found = new Map(fs.readdirSync(VOICE).filter(f => /\.(mp3|m4a|wav|ogg)$/i.test(f)).map(f => [f.replace(/\.[^.]+$/, ''), f]));
// Changes with the sound, so a browser never plays an old recording from its cache
const mark = f => createHash('sha1').update(fs.readFileSync(path.join(VOICE, f))).digest('hex').slice(0, 6);
const index = {};
for (const l of all) if (found.has(l.id)) { index[`${l.speaker}|${l.text}`] = `${found.get(l.id)}?v=${mark(found.get(l.id))}`; l.file = found.get(l.id); found.delete(l.id); }
fs.writeFileSync(path.join(VOICE, 'index.json'), JSON.stringify(index, null, 1) + '\n');

// --- The script ---
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const cast = Object.keys(CAST).concat(all.map(l => l.speaker)).filter((s, i, a) => a.indexOf(s) === i && all.some(l => l.speaker === s));
const OUT = path.join(ROOT, 'voice');
fs.mkdirSync(OUT, { recursive: true });
const q = s => `"${s.replace(/"/g, '""')}"`;
fs.writeFileSync(path.join(OUT, 'script.csv'), 'file,character,place,about,recorded,line\n' + cast.flatMap(c => all.filter(l => l.speaker === c))
    .map(l => [l.id, CAST[l.speaker] || l.speaker, l.place, l.about, l.file ? 'yes' : '', l.text].map(q).join(',')).join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'script.html'), `<!DOCTYPE html><meta charset="utf-8"><title>The Fine Legacy: voice script</title>
<style>body{font:16px/1.5 Georgia,serif;max-width:900px;margin:40px auto;padding:0 20px;color:#222}h2{margin-top:2em}h3{margin:1.6em 0 .3em;color:#92400e}
table{width:100%;border-collapse:collapse}td{padding:7px 8px;border-top:1px solid #ddd;vertical-align:top}td:last-child{width:34%;font:12px ui-monospace,monospace;color:#666;word-break:break-all}small{color:#888}.done{color:#15803d}</style>
<h1>The Fine Legacy: voice script</h1>
<p>${all.length} lines. Save each recording under the name on its right, as mp3, m4a or wav, in <code>assets/voice/</code>. Then run <code>node scripts/voice.mjs</code>.</p>
${cast.map(c => { const own = all.filter(l => l.speaker === c); return `<h2>${esc(CAST[c] || c)} (${own.length} lines)</h2>` + [...new Set(own.map(l => l.place))].map(p =>
    `<h3>${esc(p)}</h3><table>${own.filter(l => l.place === p).map(l => `<tr><td>${esc(l.text)}<br><small>${esc(l.about)}</small></td><td${l.file ? ' class="done"' : ''}>${l.id}${l.file ? '<br>recorded' : ''}</td></tr>`).join('')}</table>`).join(''); }).join('\n')}
`);

for (const c of cast) { const own = all.filter(l => l.speaker === c); console.log(`${CAST[c] || c}: ${own.length} lines, ${own.reduce((n, l) => n + l.text.length, 0)} characters, ${own.filter(l => l.file).length} recorded`); }
if (found.size) console.log('No line matches these recordings (was the line changed?):\n  ' + [...found.values()].join('\n  '));
if (unresolved.length) console.log('Always the computer voice (the text changes as you play):\n  ' + unresolved.map(n => `${file.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${n.getText().slice(0, 110)}`).join('\n  '));
if (silent.length) console.log('On a card or letter, but not read out:\n  ' + silent.join('\n  '));
