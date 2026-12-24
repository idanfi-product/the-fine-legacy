import { ConfigError } from '../errors.js';
import { TILE_SIZE } from '../constants.js';
import { ResourcePack } from './ResourcePack.js';
export class Resources {
    assets;
    packs = [];
    constructor(assets) {
        this.assets = assets;
    }
    async load(url) {
        const config = await this.assets.loadPack(url);
        const pack = ResourcePack.fromConfig(config, url);
        const clash = this.packs.find((p) => p.namespace === pack.namespace);
        if (clash) {
            if (clash.url === url)
                return;
            throw new ConfigError(`two packs claim namespace "${pack.namespace}": "${clash.url}" and "${url}" — ` +
                `a namespace is a pack's claim on every id that starts with it`);
        }
        this.packs.push(pack);
        await Promise.all([
            ...pack.ids().map((id) => this.assets.loadImage(pack.imageOf(id))),
            ...pack.tilesets().map(({ config: tileset }) => this.assets.loadImage(tileset.image)),
        ]);
    }
    ids() {
        return this.packs.flatMap((pack) => pack.ids());
    }
    tilesets() {
        return this.packs.flatMap((pack) => pack.tilesets());
    }
    tileTypes() {
        return this.packs.flatMap((pack) => pack.tileTypes());
    }
    catalogue() {
        const terrain = [];
        for (const { config } of this.tilesets()) {
            for (const [id, type] of Object.entries(config.types)) {
                const [col, row] = type.plain?.[0] ?? [0, 0];
                const size = config.tileSize ?? TILE_SIZE;
                terrain.push({
                    id,
                    image: config.image,
                    frame: [col * size, row * size, size, size],
                    navigable: type.navigable ?? true,
                    terrain: type.terrain ?? null,
                });
            }
        }
        const resources = [];
        for (const id of this.ids()) {
            const meta = this.assets.peekImage(this.imageOf(id));
            if (!meta)
                continue;
            const sheet = this.sheetOf(id);
            resources.push({
                id,
                type: this.packFor(id).typeOf(id),
                image: this.imageOf(id),
                width: (sheet?.frameWidth ?? meta.width) / TILE_SIZE,
                height: (sheet?.frameHeight ?? meta.height) / TILE_SIZE,
            });
        }
        return { terrain, resources };
    }
    imageOf(id) {
        return this.packFor(id).imageOf(id);
    }
    metaOf(id) {
        const image = this.imageOf(id);
        const meta = this.assets.peekImage(image);
        if (!meta)
            throw new ConfigError(`resource "${id}": image "${image}" is not loaded`);
        return meta;
    }
    anchorOf(id) {
        return this.packFor(id).anchorOf(id);
    }
    sheetOf(id) {
        return this.packFor(id).sheetOf(id);
    }
    packFor(id) {
        const pack = this.packs.find((p) => p.has(id));
        if (pack)
            return pack;
        const known = this.ids();
        throw new ConfigError(`unknown resource "${id}" — loaded packs provide ` +
            (known.length > 0 ? known.join(', ') : 'nothing'));
    }
}
