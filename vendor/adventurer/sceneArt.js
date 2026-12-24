import { TILE_SIZE } from './constants.js';
import { fmt } from './format.js';
const EPSILON = 1e-6;
export function resolveSceneArt(image, config, meta, warnings, what = 'sceneArt') {
    const natural = {
        width: meta.width / TILE_SIZE,
        height: meta.height / TILE_SIZE,
    };
    const area = config.area ?? {
        x: -natural.width / 2,
        y: -natural.height / 2,
        width: natural.width,
        height: natural.height,
    };
    const scaleX = area.width / natural.width;
    const scaleY = area.height / natural.height;
    if (Math.abs(scaleX - scaleY) > EPSILON) {
        const vertical = scaleY > scaleX;
        const factor = vertical ? scaleY / scaleX : scaleX / scaleY;
        warnings.push(`${what} "${config.resource}" is ${meta.width}x${meta.height} ` +
            `(${fmt(natural.width)}x${fmt(natural.height)} tiles) but area is ` +
            `${fmt(area.width)}x${fmt(area.height)} — art will stretch ` +
            `${vertical ? 'vertically' : 'horizontally'} by ${fmt(factor)}x`);
    }
    else if (Math.abs(scaleX - 1) > EPSILON) {
        warnings.push(`${what} "${config.resource}" will render at ${fmt(scaleX)}x its native pixel density ` +
            `(${meta.width}x${meta.height} over ${fmt(area.width)}x${fmt(area.height)} tiles), ` +
            `so it will resample`);
    }
    return { image, area, natural };
}
export function centreOf(rect) {
    return [rect.x + rect.width / 2, rect.y + rect.height / 2];
}
