import { ConfigError } from './errors.js';
import { PARALLAX_BACKGROUND_MAX, PARALLAX_BACKGROUND_MIN } from './constants.js';
export function readLayers(sceneId, layers = {}) {
    let backdrop;
    let backdropId;
    const parallax = [];
    const art = [];
    for (const [id, config] of Object.entries(layers)) {
        const where = `scene "${sceneId}" layer "${id}"`;
        if (config.fill !== undefined) {
            if (config.resource !== undefined) {
                throw new ConfigError(`${where}: has both "fill" and "resource" — a layer is one or other`);
            }
            if (backdropId !== undefined) {
                throw new ConfigError(`${where}: "${backdropId}" is already the backdrop`);
            }
            backdrop = config.fill;
            backdropId = id;
            continue;
        }
        if (typeof config.resource !== 'string' || config.resource.length === 0) {
            throw new ConfigError(`${where}: needs a "resource", or a "fill" to be the backdrop`);
        }
        const layer = { id, resource: config.resource, ...(config.area ? { area: config.area } : {}) };
        if (config.parallax === undefined) {
            art.push(layer);
            continue;
        }
        const band = config.parallax;
        if (!Number.isInteger(band) ||
            band < PARALLAX_BACKGROUND_MIN ||
            band > PARALLAX_BACKGROUND_MAX) {
            throw new ConfigError(`${where}: "parallax" is ${band}, but the bands behind the scene are ` +
                `${PARALLAX_BACKGROUND_MIN}-${PARALLAX_BACKGROUND_MAX}`);
        }
        const taken = parallax.find((l) => l.band === band);
        if (taken) {
            throw new ConfigError(`${where}: band ${band} is already "${taken.id}"`);
        }
        parallax.push({ ...layer, band });
    }
    if (art.length > 1) {
        throw new ConfigError(`scene "${sceneId}": ${art.map((l) => `"${l.id}"`).join(' and ')} are both scene art — ` +
            `give one a "parallax" band, or make it an entity`);
    }
    parallax.sort((a, b) => a.band - b.band);
    return { backdrop, parallax, art: art[0] ?? null };
}
