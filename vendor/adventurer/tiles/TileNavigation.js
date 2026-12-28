import { boxBounds } from '../collision.js';
const FREE = { navigable: true, raw: 0 };
const BLOCKED = { navigable: false, raw: 255 };
export class TileNavigation {
    tiles;
    override;
    overrideExtent;
    constructor(tiles, override) {
        this.tiles = tiles;
        this.override = override;
        const extent = override?.getExtent() ?? null;
        this.overrideExtent = extent && (extent[2] > extent[0] || extent[3] > extent[1]) ? extent : null;
    }
    get(x, y) {
        if (this.override && this.inOverride(x, y))
            return this.override.get(x, y);
        return this.tiles.isNavigable(x, y) ? FREE : BLOCKED;
    }
    isNavigable(x, y) {
        return this.get(x, y).navigable;
    }
    isAreaNavigable(x, y, radius) {
        return this.canFit(x, y, { circle: radius });
    }
    canFit(x, y, body) {
        const [minX, minY, maxX, maxY] = bounds(x, y, body);
        for (let ty = Math.floor(minY); ty <= Math.floor(maxY - 1e-9); ty++) {
            for (let tx = Math.floor(minX); tx <= Math.floor(maxX - 1e-9); tx++) {
                if (this.overrideExtent && this.inOverride(tx + 0.5, ty + 0.5))
                    continue;
                if (this.tiles.isNavigable(tx + 0.5, ty + 0.5))
                    continue;
                return false;
            }
        }
        return this.override ? this.override.canFit(x, y, body) : true;
    }
    getExtent() {
        const { x, y, width, height } = this.tiles.getExtent();
        return [x, y, x + width, y + height];
    }
    inOverride(x, y) {
        const [left, top, right, bottom] = this.overrideExtent;
        return x >= left && x < right && y >= top && y < bottom;
    }
}
function bounds(x, y, body) {
    if ('circle' in body)
        return [x - body.circle, y - body.circle, x + body.circle, y + body.circle];
    return boxBounds(x, y, body.box);
}
