import { CAMERA_VERTICAL_TILES } from './constants.js';
import { centreOf } from './sceneArt.js';
function clampAxis(v, half, range) {
    if (!range)
        return v;
    const [min, max] = range;
    if (max - min <= half * 2)
        return (min + max) / 2;
    return Math.min(Math.max(v, min + half), max - half);
}
export class Camera {
    viewport;
    x = 0;
    y = 0;
    verticalTiles = CAMERA_VERTICAL_TILES;
    bounds = null;
    followTarget = null;
    constructor(viewport) {
        this.viewport = viewport;
    }
    configure(options) {
        this.verticalTiles = options.verticalTiles ?? CAMERA_VERTICAL_TILES;
        this.bounds = options.bounds ?? null;
        this.followTarget = options.follow ?? null;
        const [x, y] = options.location ?? (this.bounds ? centreOf(this.bounds) : [0, 0]);
        this.setLocation(x, y);
    }
    follow(entityId) {
        this.followTarget = entityId;
    }
    getFollowTarget() {
        return this.followTarget;
    }
    getLocation() {
        return [this.x, this.y];
    }
    setLocation(x, y) {
        const [halfWidth, halfHeight] = this.halfExtents();
        this.x = clampAxis(x, halfWidth, this.rangeX());
        this.y = clampAxis(y, halfHeight, this.rangeY());
    }
    getVerticalFieldOfView() {
        return this.verticalTiles;
    }
    setVerticalFieldOfView(tiles) {
        if (!(tiles > 0)) {
            throw new RangeError(`verticalTiles must be greater than 0, got ${tiles}`);
        }
        this.verticalTiles = tiles;
        this.setLocation(this.x, this.y);
    }
    getFieldOfView() {
        const [halfWidth, halfHeight] = this.halfExtents();
        return [this.x - halfWidth, this.y - halfHeight, this.x + halfWidth, this.y + halfHeight];
    }
    getBounds() {
        return this.bounds ? { ...this.bounds } : null;
    }
    setBounds(bounds) {
        this.bounds = bounds ? { ...bounds } : null;
        this.setLocation(this.x, this.y);
    }
    screenToTile(px, py) {
        const { width, height } = this.viewport();
        const [halfWidth, halfHeight] = this.halfExtents();
        return [
            this.x + ((px / width) * 2 - 1) * halfWidth,
            this.y + ((py / height) * 2 - 1) * halfHeight,
        ];
    }
    tileToScreen(x, y) {
        const { width, height } = this.viewport();
        const [halfWidth, halfHeight] = this.halfExtents();
        return [
            (((x - this.x) / halfWidth + 1) / 2) * width,
            (((y - this.y) / halfHeight + 1) / 2) * height,
        ];
    }
    halfExtentsInTiles() {
        return this.halfExtents();
    }
    halfExtents() {
        const { width, height } = this.viewport();
        const halfHeight = this.verticalTiles / 2;
        return [halfHeight * (width / height), halfHeight];
    }
    rangeX() {
        return this.bounds ? [this.bounds.x, this.bounds.x + this.bounds.width] : null;
    }
    rangeY() {
        return this.bounds ? [this.bounds.y, this.bounds.y + this.bounds.height] : null;
    }
}
