const CELL = /^(0|[1-9]\d*),(0|[1-9]\d*)$/;
export const isCellId = (id) => CELL.test(id);
export const TILE_SETTINGS = new Set(['bounds', 'options']);
export const cellAt = (id) => {
    const comma = id.indexOf(',');
    return [Number(id.slice(0, comma)), Number(id.slice(comma + 1))];
};
export function hasCells(config) {
    for (const id in config)
        if (isCellId(id))
            return true;
    return false;
}
export function cellsOf(config) {
    const out = {};
    for (const [id, value] of Object.entries(config)) {
        if (isCellId(id))
            out[id] = value;
    }
    return out;
}
