import { DEFAULT_CELLS_PER_TILE } from '../constants.js';
import { boxBounds, circleOverlapsCell } from '../collision.js';
const FREE = { navigable: true, raw: 0 };
export class NavigationMap {
    cells;
    offsetX;
    offsetY;
    cellsPerTile;
    constructor(cells, offset, cellsPerTile) {
        this.cells = cells;
        this.offsetX = offset[0];
        this.offsetY = offset[1];
        this.cellsPerTile = cellsPerTile;
    }
    static empty() {
        return new NavigationMap([], [0, 0], DEFAULT_CELLS_PER_TILE);
    }
    static fromConfig(config) {
        return new NavigationMap(config.cells, config.offset, config.cellsPerTile ?? DEFAULT_CELLS_PER_TILE);
    }
    get cellSize() {
        return 1 / this.cellsPerTile;
    }
    get(x, y) {
        const col = Math.floor((x - this.offsetX) * this.cellsPerTile);
        const row = Math.floor((y - this.offsetY) * this.cellsPerTile);
        const raw = this.cells[row]?.[col];
        if (raw === undefined)
            return FREE;
        return { navigable: (raw & 0x80) === 0, raw };
    }
    isNavigable(x, y) {
        return this.get(x, y).navigable;
    }
    canFit(x, y, body) {
        if (this.cells.length === 0)
            return true;
        if ('circle' in body)
            return this.isAreaNavigable(x, y, body.circle);
        const [minX, minY, maxX, maxY] = boxBounds(x, y, body.box);
        const size = this.cellSize;
        const minCol = Math.floor((minX - this.offsetX) * this.cellsPerTile);
        const maxCol = Math.floor((maxX - this.offsetX) * this.cellsPerTile);
        const minRow = Math.floor((minY - this.offsetY) * this.cellsPerTile);
        const maxRow = Math.floor((maxY - this.offsetY) * this.cellsPerTile);
        for (let row = minRow; row <= maxRow; row++) {
            for (let col = minCol; col <= maxCol; col++) {
                const raw = this.cells[row]?.[col];
                if (raw === undefined || (raw & 0x80) === 0)
                    continue;
                const cellMinX = this.offsetX + col * size;
                const cellMinY = this.offsetY + row * size;
                if (cellMinX < maxX && cellMinX + size > minX && cellMinY < maxY && cellMinY + size > minY) {
                    return false;
                }
            }
        }
        return true;
    }
    isAreaNavigable(x, y, radius) {
        if (this.cells.length === 0)
            return true;
        const size = this.cellSize;
        const minCol = Math.floor((x - radius - this.offsetX) * this.cellsPerTile);
        const maxCol = Math.floor((x + radius - this.offsetX) * this.cellsPerTile);
        const minRow = Math.floor((y - radius - this.offsetY) * this.cellsPerTile);
        const maxRow = Math.floor((y + radius - this.offsetY) * this.cellsPerTile);
        for (let row = minRow; row <= maxRow; row++) {
            for (let col = minCol; col <= maxCol; col++) {
                const raw = this.cells[row]?.[col];
                if (raw === undefined || (raw & 0x80) === 0)
                    continue;
                const cellMinX = this.offsetX + col * size;
                const cellMinY = this.offsetY + row * size;
                if (circleOverlapsCell(x, y, radius, cellMinX, cellMinY, cellMinX + size, cellMinY + size)) {
                    return false;
                }
            }
        }
        return true;
    }
    getExtent() {
        if (this.cells.length === 0)
            return [0, 0, 0, 0];
        const rows = this.cells.length;
        const cols = Math.max(...this.cells.map((row) => row.length));
        return [
            this.offsetX,
            this.offsetY,
            this.offsetX + cols * this.cellSize,
            this.offsetY + rows * this.cellSize,
        ];
    }
}
export function checkNavigationConfig(sceneId, config) {
    const warnings = [];
    if (config.cells.length === 0) {
        warnings.push(`scene "${sceneId}": navigation declares no cells, so everywhere is walkable — ` +
            `omit "navigation" entirely if that is what you meant`);
        return warnings;
    }
    const width = config.cells[0].length;
    const ragged = config.cells
        .map((row, index) => [index, row.length])
        .filter(([, length]) => length !== width);
    if (ragged.length > 0) {
        const listed = ragged
            .slice(0, 5)
            .map(([index, length]) => `${index} (${length})`)
            .join(', ');
        const more = ragged.length > 5 ? `, and ${ragged.length - 5} more` : '';
        warnings.push(`scene "${sceneId}": navigation rows ${listed}${more} do not match row 0's ${width} cells — ` +
            `a short row reads as walkable past its end`);
    }
    return warnings;
}
