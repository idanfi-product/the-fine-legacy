import { DEFAULT_BODY_RADIUS } from '../constants.js';
import { checkNonNegative, describeValue } from '../guards.js';
const DEFAULT_SHAPE = { circle: DEFAULT_BODY_RADIUS };
export class CollisionComponent {
    shape;
    group;
    constructor(config) {
        this.shape = checkedShape(config.shape ?? DEFAULT_SHAPE);
        const group = config.group;
        if (group !== undefined && typeof group !== 'string') {
            throw new TypeError(`"group" must be a string, got ${describeValue(group)}`);
        }
        this.group = group ?? null;
    }
    getShape() {
        return 'circle' in this.shape ? { circle: this.shape.circle } : { box: [...this.shape.box] };
    }
    setShape(shape) {
        this.shape = checkedShape(shape);
    }
    getGroup() {
        return this.group;
    }
    setGroup(group) {
        if (group !== null && typeof group !== 'string') {
            throw new TypeError(`"group" must be a string or null, got ${describeValue(group)}`);
        }
        this.group = group;
    }
}
export function checkedShape(shape) {
    const hasCircle = shape !== null && typeof shape === 'object' && 'circle' in shape;
    const hasBox = shape !== null && typeof shape === 'object' && 'box' in shape;
    if (hasCircle && hasBox) {
        throw new TypeError('"shape" must have exactly one of "circle" or "box", got both');
    }
    if (hasCircle) {
        return { circle: checkNonNegative('circle', shape.circle) };
    }
    if (hasBox) {
        const box = shape.box;
        if (!Array.isArray(box) ||
            box.length !== 2 ||
            !box.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0)) {
            throw new TypeError(`"box" must be two finite numbers > 0, got ${describeValue(box)}`);
        }
        return { box: [box[0], box[1]] };
    }
    throw new TypeError('"shape" must be one of { circle } or { box }');
}
