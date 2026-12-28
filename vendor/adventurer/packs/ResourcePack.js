import { ConfigError } from '../errors.js';
export class ResourcePack {
    namespace;
    url;
    base;
    resources;
    constructor(namespace, url, base, resources) {
        this.namespace = namespace;
        this.url = url;
        this.base = base;
        this.resources = resources;
    }
    static fromConfig(config, url) {
        const base = url.slice(0, url.lastIndexOf('/') + 1);
        return new ResourcePack(config.namespace, url, base, new Map(Object.entries(config.resources)));
    }
    ids() {
        return [...this.resources.keys()].map((id) => `${this.namespace}:${id}`);
    }
    has(id) {
        const local = this.local(id);
        return local !== null && this.resources.has(local);
    }
    typeOf(id) {
        return this.required(id).type;
    }
    imageOf(id) {
        return this.base + this.required(id).image;
    }
    anchorOf(id) {
        const resource = this.required(id);
        return 'anchor' in resource && resource.anchor ? [...resource.anchor] : null;
    }
    sheetOf(id) {
        const resource = this.required(id);
        if (resource.type !== 'animation')
            return null;
        const [frameWidth, frameHeight] = resource.frame;
        return {
            version: '1',
            frameWidth,
            frameHeight,
            fps: resource.fps,
            animations: resource.animations,
        };
    }
    tilesets() {
        const out = [];
        for (const [id, resource] of this.resources) {
            if (resource.type !== 'tileset')
                continue;
            out.push({
                id: `${this.namespace}:${id}`,
                config: {
                    version: '1',
                    image: this.base + resource.image,
                    tileSize: resource.tileSize,
                    types: resource.types,
                },
            });
        }
        return out;
    }
    tileTypes() {
        return this.tilesets().flatMap(({ config }) => Object.keys(config.types));
    }
    local(id) {
        const colon = id.indexOf(':');
        if (colon < 0)
            return null;
        return id.slice(0, colon) === this.namespace ? id.slice(colon + 1) : null;
    }
    required(id) {
        const local = this.local(id);
        const resource = local === null ? undefined : this.resources.get(local);
        if (!resource) {
            throw new ConfigError(`unknown resource "${id}" — pack "${this.namespace}" has ${this.ids().join(', ')}`);
        }
        return resource;
    }
}
