import { ConfigError } from '../errors.js';
export class SpriteSheet {
    url;
    config;
    constructor(url, config) {
        this.url = url;
        this.config = config;
    }
    get frameWidth() {
        return this.config.frameWidth;
    }
    get frameHeight() {
        return this.config.frameHeight;
    }
    getAnimationNames() {
        return Object.keys(this.config.animations);
    }
    getAnimation(name) {
        return this.config.animations[name] ?? null;
    }
    fpsFor(name) {
        return this.getAnimation(name)?.fps ?? this.config.fps;
    }
    frameRect(cell) {
        const [row, col] = cell;
        return [col * this.frameWidth, row * this.frameHeight, this.frameWidth, this.frameHeight];
    }
    validateAgainst(image, imageName) {
        const cols = Math.floor(image.width / this.frameWidth);
        const rows = Math.floor(image.height / this.frameHeight);
        for (const [name, animation] of Object.entries(this.config.animations)) {
            for (const [row, col] of animation.frames) {
                if (row < 0 || row >= rows || col < 0 || col >= cols) {
                    throw new ConfigError(`sheet "${this.url}" animation "${name}": cell [${row}, ${col}] is outside ` +
                        `"${imageName}", which is ${cols}x${rows} cells of ` +
                        `${this.frameWidth}x${this.frameHeight}`);
                }
            }
        }
    }
}
const FACINGS = new Set(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']);
function splitName(name) {
    const cut = name.lastIndexOf('_');
    if (cut <= 0)
        return { state: name, facing: null };
    const suffix = name.slice(cut + 1);
    return FACINGS.has(suffix)
        ? { state: name.slice(0, cut), facing: suffix }
        : { state: name, facing: null };
}
export function checkSheetFacings(url, sheet) {
    const byState = new Map();
    for (const name of Object.keys(sheet.animations)) {
        const { state, facing } = splitName(name);
        if (!byState.has(state))
            byState.set(state, []);
        if (facing)
            byState.get(state).push(name);
    }
    const withFacings = [...byState].filter(([, names]) => names.length > 0);
    const without = [...byState].filter(([, names]) => names.length === 0).map(([state]) => state);
    if (withFacings.length === 0 || without.length === 0)
        return [];
    const example = withFacings[0];
    return [
        `sheet "${url}": "${example[0]}" has facing variants (${example[1].sort().join(', ')}) ` +
            `but ${without.map((s) => `"${s}"`).join(', ')} ${without.length === 1 ? 'does' : 'do'} not — ` +
            `an entity will not keep its facing when its state changes`,
    ];
}
export function parseSpriteSheetConfig(url, raw) {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        throw new ConfigError(`sheet "${url}": config must be an object`);
    }
    const fields = raw;
    if (typeof fields['version'] !== 'string') {
        throw new ConfigError(`sheet "${url}": missing required field "version"`);
    }
    for (const key of ['frameWidth', 'frameHeight', 'fps']) {
        const value = fields[key];
        if (typeof value !== 'number' || !(value > 0)) {
            throw new ConfigError(`sheet "${url}": "${key}" must be a positive number`);
        }
    }
    const animations = fields['animations'];
    if (typeof animations !== 'object' || animations === null || Array.isArray(animations)) {
        throw new ConfigError(`sheet "${url}": "animations" must be a map of name to animation`);
    }
    const names = Object.keys(animations);
    if (names.length === 0) {
        throw new ConfigError(`sheet "${url}": needs at least one animation`);
    }
    for (const [name, animation] of Object.entries(animations)) {
        if (typeof animation !== 'object' || animation === null) {
            throw new ConfigError(`sheet "${url}" animation "${name}": must be an object`);
        }
        const frames = animation['frames'];
        if (!Array.isArray(frames) ||
            frames.length === 0 ||
            !frames.every((f) => Array.isArray(f) && f.length === 2 && f.every((n) => Number.isInteger(n)))) {
            throw new ConfigError(`sheet "${url}" animation "${name}": "frames" must be a non-empty list of [row, col]`);
        }
    }
    return raw;
}
