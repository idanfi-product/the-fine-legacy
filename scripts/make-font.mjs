#!/usr/bin/env node
// Draws the game's own letters and writes them as two small font files:
// assets/fine-pixel.ttf (thin, for the panel) and assets/fine-pixel-bold.ttf (speech).
// Change a letter below, then run: node scripts/make-font.mjs
// One letter pixel is 1/8 of the font size, so 8, 16, 24px... are crisp.
import fs from 'node:fs';

// Rows from the top. Rows 0-6 stand on the line, 7 and 8 hang below it. '/' ends a row.
const G = {
    A: '.####./#....#/#....#/######/#....#/#....#/#....#', B: '#####./#....#/#....#/#####./#....#/#....#/#####.',
    C: '.####./#....#/#...../#...../#...../#....#/.####.', D: '#####./#....#/#....#/#....#/#....#/#....#/#####.',
    E: '######/#...../#...../#####./#...../#...../######', F: '######/#...../#...../#####./#...../#...../#.....',
    G: '.####./#....#/#...../#..###/#....#/#....#/.####.', H: '#....#/#....#/#....#/######/#....#/#....#/#....#',
    I: '###/.#./.#./.#./.#./.#./###', J: '.....#/.....#/.....#/.....#/#....#/#....#/.####.',
    K: '#....#/#...#./#..#../###.../#..#../#...#./#....#', L: '#..../#..../#..../#..../#..../#..../#####',
    M: '#......#/##....##/#.#..#.#/#..##..#/#......#/#......#/#......#', N: '#....#/##...#/#.#..#/#..#.#/#...##/#....#/#....#',
    O: '.####./#....#/#....#/#....#/#....#/#....#/.####.', P: '#####./#....#/#....#/#####./#...../#...../#.....',
    Q: '.####./#....#/#....#/#....#/#..#.#/#...#./.###.#', R: '#####./#....#/#....#/#####./#..#../#...#./#....#',
    S: '.####./#....#/#...../.####./.....#/#....#/.####.', T: '#######/...#.../...#.../...#.../...#.../...#.../...#...',
    U: '#....#/#....#/#....#/#....#/#....#/#....#/.####.', V: '#.....#/#.....#/#.....#/.#...#./.#...#./..#.#../...#...',
    W: '#......#/#......#/#......#/#..##..#/#.#..#.#/##....##/#......#', X: '#.....#/.#...#./..#.#../...#.../..#.#../.#...#./#.....#',
    Y: '#.....#/.#...#./..#.#../...#.../...#.../...#.../...#...', Z: '######/.....#/....#./..##../.#..../#...../######',
    a: '//.###./....#/.####/#...#/.####', b: '#..../#..../####./#...#/#...#/#...#/####.', c: '//.###./#...#/#..../#...#/.###.',
    d: '....#/....#/.####/#...#/#...#/#...#/.####', e: '//.###./#...#/#####/#..../.####', f: '..##/.#../####/.#../.#../.#../.#..',
    g: '//.####/#...#/#...#/#...#/.####/....#/.###.', h: '#..../#..../####./#...#/#...#/#...#/#...#', i: '#//#/#/#/#/#',
    j: '..#//..#/..#/..#/..#/..#/..#/##.', k: '#..../#..../#...#/#..#./###../#..#./#...#', l: '#./#./#./#./#./#./.#',
    m: '//######./#..#..#/#..#..#/#..#..#/#..#..#', n: '//####./#...#/#...#/#...#/#...#', o: '//.###./#...#/#...#/#...#/.###.',
    p: '//####./#...#/#...#/#...#/####./#..../#....', q: '//.####/#...#/#...#/#...#/.####/....#/....#', r: '//#.##/##../#.../#.../#...',
    s: '//.####/#..../.###./....#/####.', t: '/.#../####/.#../.#../.#../..##', u: '//#...#/#...#/#...#/#...#/.####',
    v: '//#...#/#...#/#...#/.#.#./..#..', w: '//#..#..#/#..#..#/#..#..#/#..#..#/.##.##.', x: '//#...#/.#.#./..#../.#.#./#...#',
    y: '//#...#/#...#/#...#/#...#/.####/....#/.###.', z: '//#####/...#./..#../.#.../#####',
    0: '.###./#...#/#...#/#...#/#...#/#...#/.###.', 1: '.#./##./.#./.#./.#./.#./###', 2: '.###./#...#/....#/..##./.#.../#..../#####',
    3: '.###./#...#/....#/..##./....#/#...#/.###.', 4: '...##/..#.#/.#..#/#...#/#####/....#/....#', 5: '#####/#..../####./....#/....#/#...#/.###.',
    6: '.###./#..../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./...#./..#../..#../..#..', 8: '.###./#...#/#...#/.###./#...#/#...#/.###.',
    9: '.###./#...#/#...#/.####/....#/....#/.###.',
    '.': '//////#', ',': '//////.#/.#/#.', ':': '///#///#', ';': '///.#///.#/.#/#.', '!': '#/#/#/#/#//#', '?': '.###./#...#/....#/..##./..#..//..#..',
    "'": '#/#', '"': '#.#/#.#', '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', '[': '##/#./#./#./#./#./##', ']': '##/.#/.#/.#/.#/.#/##',
    '-': '////####', '+': '//..#../..#../#####/..#../..#..', '=': '///####//####', '*': '/#.#/.#./#.#', '/': '....#/....#/...#./..#../.#.../#..../#....',
    '\\': '#..../#..../.#.../..#../...#./....#/....#', '_': '///////#####', '&': '.##.../#..#../#..#../.##.../#..#.#/#...#./.###.#',
    '%': '##...#/##..#./...#../..#.../.#..../#..##./...##.', '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.', '@': '.####./#....#/#.##.#/#.##.#/#.###./#...../.####.',
    '$': '..#../.####/#.#../.###./..#.#/####./..#..', '<': '/...#/..#./.#../..#./...#', '>': '/#.../.#../..#./.#../#...', '|': '#/#/#/#/#/#/#',
    '~': '///.#..#/#.##.', '^': '..#../.#.#./#...#', '`': '#./.#', '{': '..#/.#./.#./#../.#./.#./..#', '}': '#../.#./.#./..#/.#./.#./#..',
    '\u2013': '////#####', '\u2014': '////#######', '\u2018': '.#/#.', '\u2019': '.#/#.', '\u201c': '.#.#/#.#.', '\u201d': '.#.#/#.#.',
    '\u2026': '//////#.#.#', '\u00b7': '///#', '\u2022': '//.##./####/####/.##.', '\u00d7': '//#...#/.#.#./..#../.#.#./#...#', '\u00a3': '..##./.#..#/.#.../####./.#.../.#.../#####',
    '\u00bf': '..#..//..#../.##../#..../#...#/.###.', '\u00a1': '#//#/#/#/#/#', '\u00df': '.##../#..#./#..#./#.##./#...#/#...#/#.##.', '\u00b0': '.#./#.#/.#.',
    // Our own signs: play, pause, again, up, down, and the mark before a choice
    '\u25b6': '#..../###../####./#####/####./###../#....', '\u275a': '##/##/##/##/##/##/##', '\u21ba': '.#..../####../.#..#./.....#/#....#/#....#/.####.',
    '\u25ba': '/#..../###../#####/###../#....', '\u25b2': '//..#../.###./#####', '\u25bc': '//#####/.###./..#..'
};
// Accents sit on the letter's own drawing: small letters at rows 0-1, capitals one row lower and squashed.
const MARKS = { '\u0301': '..#/.#.', '\u0300': '#../.#.', '\u0302': '.#./#.#', '\u0308': '#.#/...', '\u0303': '.#.#/#.#.', '\u030a': '.#./.#.' };
for (const ch of 'áàâäãåéèêëíìîïóòôöõúùûüñÁÀÂÄÉÈÊËÍÏÓÔÖÚÜÑ') {
    const [base, mark] = ch.normalize('NFD');
    const small = base !== base.toUpperCase();
    let rows = (base === 'i' ? '//#/#/#/#/#' : G[base]).split('/');
    if (!small) rows = ['', '', ...rows.filter((_, i) => i !== 2 && i !== 4)];
    const wide = Math.max(...rows.map(r => r.length));
    const m = MARKS[mark].split('/');
    const w = Math.max(wide, m[0].length);
    const off = (n) => '.'.repeat(Math.floor((w - n) / 2));
    rows = rows.map(r => r && off(wide) + r);
    m.forEach((r, i) => { rows[i] = off(r.length) + r; });
    G[ch] = rows.join('/');
}
G['ç'] = G.c + '/..#../.#...';
const SPACE = 4;

const U = 100;        // font units in one letter pixel
const EM = 8 * U;
const TOP = 7;        // rows above the line

function shape(rows, bold) {
    const w = Math.max(0, ...rows.map(r => r.length)) + (bold ? 1 : 0);
    const on = rows.map(r => Array.from({ length: w }, (_, x) => r[x] === '#' || (bold && x > 0 && r[x - 1] === '#')));
    const boxes = [];
    const open = new Map(); // equal runs in rows below each other become one box
    on.forEach((row, y) => {
        const seen = new Set();
        for (let x = 0; x < w; x++) {
            if (!row[x]) continue;
            let e = x; while (e < w && row[e]) e++;
            const key = x + ',' + e;
            const b = open.get(key);
            if (b && b.y1 === y) b.y1 = y + 1; else { const n = { x0: x, x1: e, y0: y, y1: y + 1 }; boxes.push(n); open.set(key, n); }
            seen.add(key); x = e;
        }
        for (const k of open.keys()) if (!seen.has(k)) open.delete(k);
    });
    return { w, boxes };
}

function glyf({ boxes }) {
    if (!boxes.length) return Buffer.alloc(0);
    const pts = boxes.flatMap(b => {
        const [l, r, t, d] = [b.x0 * U, b.x1 * U, (TOP - b.y0) * U, (TOP - b.y1) * U];
        return [[l, d], [l, t], [r, t], [r, d]];
    });
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const n = boxes.length;
    const b = Buffer.alloc(10 + n * 2 + 2 + pts.length * 5);
    let o = 0;
    for (const v of [n, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]) o = b.writeInt16BE(v, o);
    for (let i = 0; i < n; i++) o = b.writeUInt16BE(i * 4 + 3, o);
    o = b.writeUInt16BE(0, o);
    for (const _ of pts) o = b.writeUInt8(1, o);
    let p = 0;
    for (const x of xs) { o = b.writeInt16BE(x - p, o); p = x; }
    p = 0;
    for (const y of ys) { o = b.writeInt16BE(y - p, o); p = y; }
    return Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]);
}

const be = (...parts) => Buffer.concat(parts.map(([size, ...vals]) => {
    const b = Buffer.alloc(size * vals.length);
    vals.forEach((v, i) => size === 2 ? b.writeUInt16BE(v & 0xffff, i * 2) : b.writeUInt32BE(v >>> 0, i * 4));
    return b;
}));

function build(file, bold) {
    const chars = Object.keys(G).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
    const box = shape(['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'], bold);
    const glyphs = [box, { w: SPACE - 1 + (bold ? 1 : 0), boxes: [] }, ...chars.map(c => shape(G[c].split('/'), bold))];
    const map = [[32, 1], ...chars.map((c, i) => [c.codePointAt(0), i + 2]), [160, 1]].sort((a, b) => a[0] - b[0]);
    const data = glyphs.map(glyf);
    const adv = glyphs.map(g => (g.w + 1) * U);
    const loca = [0]; for (const d of data) loca.push(loca.at(-1) + d.length);
    const seg = map.length + 1;
    const pow = 2 ** Math.floor(Math.log2(seg));
    const cmap4 = be([2, 4, 16 + seg * 8, 0, seg * 2, pow * 2, Math.log2(pow), (seg - pow) * 2], [2, ...map.map(m => m[0]), 0xffff], [2, 0],
        [2, ...map.map(m => m[0]), 0xffff], [2, ...map.map(m => m[1] - m[0]), 1], [2, ...Array(seg).fill(0)]);
    const family = 'Fine Pixel', style = bold ? 'Bold' : 'Regular';
    const names = [[1, family], [2, style], [3, `${family} ${style}`], [4, `${family} ${style}`], [5, 'Version 1.0'], [6, `FinePixel-${style}`]];
    const strs = names.map(n => Buffer.from(n[1], 'utf16le').swap16());
    let at = 0;
    const name = Buffer.concat([be([2, 0, names.length, 6 + names.length * 12]),
        ...names.map((n, i) => { const r = be([2, 3, 1, 0x409, n[0], strs[i].length, at]); at += strs[i].length; return r; }), ...strs]);
    const wide = Math.max(...adv);
    const os2 = Buffer.concat([be([2, 4, Math.round(adv.reduce((a, b) => a + b) / adv.length), bold ? 700 : 400, 5, 0, 400, 400, 0, 100, 400, 400, 0, 400, 100, 300, 0]),
        Buffer.alloc(10), be([4, 1, 0, 0, 0]), Buffer.from('FINE'), be([2, bold ? 0x20 : 0x40, 32, map.at(-1)[0], 8 * U, -2 * U, 0, 8 * U, 2 * U]), be([4, 1, 0]), be([2, 5 * U, 7 * U, 0, 32, 1])]);
    const tables = {
        'OS/2': os2, cmap: Buffer.concat([be([2, 0, 1, 3, 1], [4, 12]), cmap4]), glyf: Buffer.concat(data),
        head: Buffer.concat([be([4, 0x10000, 0x10000, 0, 0x5f0f3cf5], [2, 3, EM]), Buffer.alloc(16), be([2, 0, -2 * U, wide, 8 * U, bold ? 1 : 0, 8, 2, 1, 0])]),
        hhea: be([4, 0x10000], [2, 8 * U, -2 * U, 0, wide, 0, 0, wide, 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length]),
        hmtx: be([2, ...adv.flatMap((a, i) => [a, glyphs[i].boxes.length ? Math.min(...glyphs[i].boxes.map(b => b.x0)) * U : 0])]), loca: be([4, ...loca]),
        maxp: be([4, 0x10000], [2, glyphs.length, Math.max(...glyphs.map(g => g.boxes.length)) * 4, Math.max(...glyphs.map(g => g.boxes.length)), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0]),
        name, post: be([4, 0x30000, 0], [2, -100, 100], [4, 0, 0, 0, 0, 0])
    };
    const sum = (b) => { let s = 0; const p = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };
    const tags = Object.keys(tables);
    const p2 = 2 ** Math.floor(Math.log2(tags.length));
    let off = 12 + tags.length * 16;
    const dir = [be([4, 0x10000], [2, tags.length, p2 * 16, Math.log2(p2), (tags.length - p2) * 16])];
    const body = [];
    for (const t of tags) {
        const b = tables[t];
        dir.push(Buffer.from(t), be([4, sum(b), off, b.length]));
        const padded = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]);
        body.push(padded); off += padded.length;
    }
    const font = Buffer.concat([...dir, ...body]);
    const headAt = dir.slice(1).findIndex((_, i) => i % 2 === 0 && tags[i / 2] === 'head') / 2;
    font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, font.readUInt32BE(12 + headAt * 16 + 8) + 8);
    fs.writeFileSync(new URL('../assets/' + file, import.meta.url), font);
    console.log(file, chars.length + ' letters', font.length + ' bytes');
}
build('fine-pixel.ttf', false);
build('fine-pixel-bold.ttf', true);
