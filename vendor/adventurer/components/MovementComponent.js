import { checkNonNegative, describeValue } from '../guards.js';
export function facingFrom(dx) {
    if (dx > 0)
        return 'e';
    if (dx < 0)
        return 'w';
    return null;
}
export class MovementComponent {
    speed;
    blockedBy;
    intent = [0, 0];
    moving = false;
    constructor(config) {
        this.speed = checkNonNegative('speed', config.speed);
        this.blockedBy = checkedGroups(config.blockedBy ?? []);
    }
    getBlockedBy() {
        return this.blockedBy;
    }
    setBlockedBy(groups) {
        this.blockedBy = checkedGroups(groups);
    }
    getSpeed() {
        return this.speed;
    }
    setSpeed(tilesPerSecond) {
        this.speed = checkNonNegative('speed', tilesPerSecond);
    }
    move(dx, dy) {
        this.intent = [dx, dy];
    }
    cancelMovement() {
        this.intent = [0, 0];
    }
    isMoving() {
        return this.moving;
    }
    step(dt) {
        const [ix, iy] = this.intent;
        this.intent = [0, 0];
        const length = Math.hypot(ix, iy);
        if (length === 0) {
            this.moving = false;
            return { dx: 0, dy: 0, facing: null, moving: false };
        }
        const nx = ix / length;
        const ny = iy / length;
        this.moving = true;
        return {
            dx: nx * this.speed * dt,
            dy: ny * this.speed * dt,
            facing: facingFrom(nx),
            moving: true,
        };
    }
}
function checkedGroups(groups) {
    if (!Array.isArray(groups)) {
        throw new TypeError(`"blockedBy" must be an array of group names, got ${describeValue(groups)}`);
    }
    groups.forEach((group, index) => {
        if (typeof group !== 'string') {
            throw new TypeError(`"blockedBy"[${index}] must be a string, got ${describeValue(group)}`);
        }
    });
    return [...groups];
}
