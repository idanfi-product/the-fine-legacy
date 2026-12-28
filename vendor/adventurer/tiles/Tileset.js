import { TILE_SIZE } from '../constants.js';
import { ConfigError } from '../errors.js';
const QUADRANT_CORNER = {
    nw: [0, 0],
    ne: [1, 0],
    sw: [0, 1],
    se: [1, 1],
};
const SEAM_CELLS = ['edgesNS', 'edgesEW', 'diagonals', 'surrounded'];
export class Tileset {
    url;
    image;
    tileSize;
    types;
    constructor(url, image, tileSize, types) {
        this.url = url;
        this.image = image;
        this.tileSize = tileSize;
        this.types = types;
    }
    static fromConfig(url, config, meta) {
        const tileSize = config.tileSize ?? TILE_SIZE;
        const types = new Map();
        for (const [id, type] of Object.entries(config.types)) {
            const where = `tileset "${url}" type "${id}"`;
            const check = (cell, what) => {
                const right = (cell[0] + 1) * tileSize;
                const bottom = (cell[1] + 1) * tileSize;
                if (right > meta.width || bottom > meta.height) {
                    throw new ConfigError(`${where}: ${what} is at cell ${cell[0]},${cell[1]}, which needs ` +
                        `${right}x${bottom} source pixels but "${config.image}" is ` +
                        `${meta.width}x${meta.height}`);
                }
                return cell;
            };
            const plain = (type.plain ?? []).map((c, i) => check(c, `plain variant ${i}`));
            const seams = new Map();
            for (const cell of SEAM_CELLS) {
                const declared = type.seams?.[cell];
                if (declared)
                    seams.set(cell, declared.map((c, i) => check(c, `${cell} variant ${i}`)));
            }
            types.set(id, {
                id,
                dominance: type.dominance ?? 0,
                navigable: type.navigable ?? true,
                terrain: type.terrain ?? null,
                plain,
                seams,
            });
        }
        return new Tileset(url, config.image, tileSize, types);
    }
    type(id) {
        return this.types.get(id) ?? null;
    }
    typeIds() {
        return [...this.types.keys()];
    }
    plainFrame(id, variant) {
        const cells = this.required(id).plain;
        if (cells.length === 0)
            throw new ConfigError(`tileset "${this.url}": "${id}" has no plain tile`);
        return this.frameOf(cells[variant % cells.length]);
    }
    seamFrame(id, cell, quadrant, variant) {
        const cells = this.required(id).seams.get(cell);
        if (!cells || cells.length === 0) {
            throw new ConfigError(`tileset "${this.url}": "${id}" has no "${cell}" seam`);
        }
        const [col, row] = cells[variant % cells.length];
        const half = this.tileSize / 2;
        const [qx, qy] = QUADRANT_CORNER[quadrant];
        return [col * this.tileSize + qx * half, row * this.tileSize + qy * half, half, half];
    }
    frameOf([col, row]) {
        return [col * this.tileSize, row * this.tileSize, this.tileSize, this.tileSize];
    }
    required(id) {
        const type = this.types.get(id);
        if (!type)
            throw new ConfigError(`tileset "${this.url}" has no type "${id}"`);
        return type;
    }
}
