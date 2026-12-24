import { ENTITY_LAYER_MAX, ENTITY_LAYER_MIN } from './constants.js';
export function bandOf(layer) {
    if (layer < ENTITY_LAYER_MIN)
        return layer;
    if (layer <= ENTITY_LAYER_MAX)
        return ENTITY_LAYER_MIN;
    return layer;
}
const byId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export function compareDisplayItems(a, b) {
    const bandA = bandOf(a.layer);
    const bandB = bandOf(b.layer);
    if (bandA !== bandB)
        return bandA - bandB;
    if (bandA !== ENTITY_LAYER_MIN) {
        return a.layer - b.layer || byId(a.id, b.id);
    }
    const floorA = Math.floor(a.location.y);
    const floorB = Math.floor(b.location.y);
    if (floorA !== floorB)
        return floorA - floorB;
    if (a.layer !== b.layer)
        return a.layer - b.layer;
    const fracA = a.location.y - floorA;
    const fracB = b.location.y - floorB;
    if (fracA !== fracB)
        return fracA - fracB;
    if (a.location.x !== b.location.x)
        return a.location.x - b.location.x;
    return byId(a.id, b.id);
}
