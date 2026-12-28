import { cellAt, isCellId } from './cells.js';
import { seamsFor } from './seams.js';
const NEIGHBOURS = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
    ['ne', 1, -1],
    ['se', 1, 1],
    ['sw', -1, 1],
    ['nw', -1, -1],
];
const QUADRANT_OFFSET = { nw: [0, 0], ne: [0.5, 0], sw: [0, 0.5], se: [0.5, 0.5] };
const QUADRANTS = ['nw', 'ne', 'sw', 'se'];
const SEAM_REACH = 0.5;
const QUADRANT_NEIGHBOURS = {
    nw: [[0, -1], [-1, 0], [-1, -1]],
    ne: [[0, -1], [1, 0], [1, -1]],
    sw: [[0, 1], [-1, 0], [-1, 1]],
    se: [[0, 1], [1, 0], [1, 1]],
};
function hash(seed, x, y, salt) {
    let h = (2166136261 ^ seed) >>> 0;
    for (const value of [x, y]) {
        h = Math.imul(h ^ (value & 0xffff), 16777619) >>> 0;
        h ^= h >>> 13;
    }
    for (let i = 0; i < salt.length; i++) {
        h = Math.imul(h ^ salt.charCodeAt(i), 16777619) >>> 0;
    }
    return (h ^ (h >>> 16)) >>> 0;
}
export class TileMap {
    types;
    sheets;
    seed;
    overrides;
    constructor(types, sheets, seed, overrides) {
        this.types = types;
        this.sheets = sheets;
        this.seed = seed;
        this.overrides = overrides;
    }
    static fromConfig(config, tilesets) {
        const sheets = new Map();
        for (const set of tilesets) {
            for (const id of set.typeIds())
                sheets.set(id, set);
        }
        const { width, height } = config.bounds;
        const grid = Array.from({ length: height }, () => Array.from({ length: width }, () => null));
        const overrides = {};
        for (const id in config) {
            if (!isCellId(id))
                continue;
            const cell = config[id];
            const [x, y] = cellAt(id);
            grid[y][x] = sheets.get(cell.t)?.type(cell.t) ?? null;
            let chosen;
            for (const choice in cell) {
                if (choice === 't')
                    continue;
                (chosen ??= {})[choice] = cell[choice];
            }
            if (chosen)
                overrides[id] = chosen;
        }
        return new TileMap(grid, sheets, config.options?.seed ?? 0, overrides);
    }
    typeAt(x, y) {
        const col = Math.floor(x);
        const row = Math.floor(y);
        return this.types[row]?.[col] ?? null;
    }
    isNavigable(x, y) {
        return this.typeAt(x, y)?.navigable ?? false;
    }
    getExtent() {
        const rows = this.types.length;
        const cols = Math.max(0, ...this.types.map((row) => row.length));
        return { x: 0, y: 0, width: cols, height: rows };
    }
    getDrawnExtent() {
        const { x, y, width, height } = this.getExtent();
        return { x: x - SEAM_REACH, y: y - SEAM_REACH, width: width + SEAM_REACH * 2, height: height + SEAM_REACH * 2 };
    }
    draws(view) {
        const out = [];
        const width = Math.max(0, ...this.types.map((row) => row.length));
        const left = Math.max(-1, Math.floor(view.x));
        const top = Math.max(-1, Math.floor(view.y));
        const right = Math.min(width, Math.ceil(view.x + view.width) - 1);
        const bottom = Math.min(this.types.length, Math.ceil(view.y + view.height) - 1);
        for (let row = top; row <= bottom; row++) {
            for (let col = left; col <= right; col++) {
                const mine = this.types[row]?.[col] ?? null;
                if (!mine) {
                    out.push(...this.seamQuarters(null, col, row));
                    continue;
                }
                const x = col;
                const y = row;
                const chosen = this.overrides[`${x},${y}`];
                const sheet = this.sheets.get(mine.id);
                const dominanceOf = (id) => this.sheets.get(id).type(id).dominance;
                out.push({
                    image: sheet.image,
                    frame: sheet.plainFrame(mine.id, chosen?.plain ?? hash(this.seed, x, y, 'plain')),
                    offset: { x, y },
                    size: { width: 1, height: 1 },
                });
                out.push(...this.seamQuarters(mine.id, x, y));
            }
        }
        return out;
    }
    seamQuarters(mine, x, y) {
        const chosen = this.overrides[`${x},${y}`];
        const dominanceOf = (id) => this.sheets.get(id).type(id).dominance;
        return seamsFor(mine, this.around(x, y), dominanceOf).map((piece) => {
            const [dx, dy] = QUADRANT_OFFSET[piece.quadrant];
            const art = this.sheets.get(piece.type);
            return {
                image: art.image,
                frame: art.seamFrame(piece.type, piece.cell, piece.quadrant, chosen?.[piece.quadrant] ?? hash(this.seed, x, y, piece.quadrant)),
                offset: { x: x + dx, y: y + dy },
                size: { width: 0.5, height: 0.5 },
            };
        });
    }
    around(x, y) {
        const out = {};
        for (const [dir, dx, dy] of NEIGHBOURS)
            out[dir] = this.typeAt(x + dx, y + dy)?.id ?? null;
        return out;
    }
}
