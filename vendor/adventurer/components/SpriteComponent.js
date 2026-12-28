import { TILE_SIZE } from '../constants.js';
import { ConfigError } from '../errors.js';
import { SpriteSheet } from '../animation/SpriteSheet.js';
const DEFAULT_ANCHOR = [0.5, 1];
const DEFAULT_ANIMATION = 'idle';
export class SpriteComponent {
    image;
    natural;
    anchor;
    scale;
    rotation;
    sheet;
    current = null;
    elapsed = 0;
    constructor(image, natural, anchor, scale, rotation, sheet) {
        this.image = image;
        this.natural = natural;
        this.anchor = anchor;
        this.scale = scale;
        this.rotation = rotation;
        this.sheet = sheet;
        if (sheet) {
            const names = sheet.getAnimationNames();
            this.current = names.includes(DEFAULT_ANIMATION) ? DEFAULT_ANIMATION : (names[0] ?? null);
        }
    }
    static create(config, resources) {
        const image = resources.imageOf(config.resource);
        const meta = resources.metaOf(config.resource);
        const sheetConfig = resources.sheetOf(config.resource);
        let sheet = null;
        if (sheetConfig) {
            sheet = new SpriteSheet(config.resource, sheetConfig);
            sheet.validateAgainst(meta, image);
        }
        const frameWidth = sheet ? sheet.frameWidth : meta.width;
        const frameHeight = sheet ? sheet.frameHeight : meta.height;
        return new SpriteComponent(image, [frameWidth / TILE_SIZE, frameHeight / TILE_SIZE], config.anchor ?? resources.anchorOf(config.resource) ?? DEFAULT_ANCHOR, config.scale ?? [1, 1], config.rotation ?? 0, sheet);
    }
    getImage() {
        return this.image;
    }
    getSizeInTiles() {
        return [this.natural[0] * this.scale[0], this.natural[1] * this.scale[1]];
    }
    getAnchor() {
        return [this.anchor[0], this.anchor[1]];
    }
    setScale(x, y) {
        this.scale = [x, y];
    }
    setRotation(deg) {
        this.rotation = deg;
    }
    getAnimations() {
        return this.sheet?.getAnimationNames() ?? [];
    }
    getCurrentAnimation() {
        return this.current;
    }
    play(name, options) {
        if (!this.sheet) {
            throw new ConfigError(`sprite "${this.image}" has no animation sheet, so "${name}" cannot play`);
        }
        if (!this.sheet.getAnimation(name)) {
            throw new ConfigError(`unknown animation "${name}" in sheet "${this.sheet.url}" ` +
                `(known: ${this.sheet.getAnimationNames().join(', ')})`);
        }
        if (name === this.current && !options?.restart)
            return;
        this.current = name;
        this.elapsed = 0;
    }
    getFrameIndex() {
        const animation = this.currentAnimation();
        if (!animation || !this.sheet || !this.current)
            return 0;
        const advanced = Math.floor(this.elapsed * this.sheet.fpsFor(this.current));
        return animation.loop
            ? advanced % animation.frames.length
            : Math.min(advanced, animation.frames.length - 1);
    }
    isFinished() {
        const animation = this.currentAnimation();
        if (!animation || animation.loop || !this.sheet || !this.current)
            return false;
        return Math.floor(this.elapsed * this.sheet.fpsFor(this.current)) >= animation.frames.length;
    }
    tick(dt) {
        if (this.sheet)
            this.elapsed += dt;
    }
    toDraw() {
        const [width, height] = this.getSizeInTiles();
        const draw = {
            image: this.image,
            offset: { x: -this.anchor[0] * width, y: -this.anchor[1] * height },
            size: { width, height },
        };
        const animation = this.currentAnimation();
        if (animation && this.sheet) {
            const cell = animation.frames[this.getFrameIndex()];
            if (cell)
                draw.frame = this.sheet.frameRect(cell);
        }
        if (this.rotation !== 0)
            draw.rotation = this.rotation;
        return draw;
    }
    currentAnimation() {
        return this.current ? (this.sheet?.getAnimation(this.current) ?? null) : null;
    }
}
