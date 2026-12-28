import { drawnRect } from './pick.js';
const GRID = '#7fb0d8';
const BLOCKED = '#d8604f';
const BODY = '#f0c04a';
const ART = '#7ad19a';
const POINT = '#ffffff';
const SPAWN = '#6fe3a8';
const BOUNDS = '#c9a2f0';
const SELECTED = '#78dcff';
const CAMERA = '#f0a0d0';
const CROSS = 0.25;
const SPAWN_RADIUS = 0.45;
export const NO_DEBUG_VIEW = {
    grid: false,
    collision: false,
    anchor: false,
    spawns: false,
    bounds: false,
    camera: false,
};
function bodyShapes(x, y, shape, colour) {
    const outline = 'circle' in shape
        ? { kind: 'circle', x, y, radius: shape.circle, colour, fill: false }
        : {
            kind: 'rect',
            x: x - shape.box[0] / 2,
            y: y - shape.box[1] / 2,
            width: shape.box[0],
            height: shape.box[1],
            colour,
            fill: false,
        };
    return [{ ...outline, fill: true }, outline];
}
export function debugShapes(scene, view, context = {}) {
    const { world = [], selected = [], cameraBounds = null } = context;
    if (!scene)
        return [];
    const out = [];
    const extent = scene.tiles?.getExtent() ?? null;
    if (view.grid && extent) {
        out.push({ kind: 'grid', ...extent, step: 1, colour: GRID });
    }
    if (view.bounds && extent) {
        out.push({ ...(scene.tiles.getDrawnExtent()), kind: 'rect', colour: BOUNDS, fill: false });
    }
    if (view.spawns) {
        for (const [id, spawn] of Object.entries(scene.config.spawnPoints ?? {})) {
            const [x, y] = spawn.location;
            void id;
            out.push({ kind: 'circle', x, y, radius: SPAWN_RADIUS, colour: SPAWN, fill: false });
            out.push({ kind: 'cross', x, y, size: CROSS, colour: SPAWN });
        }
    }
    const chosen = new Set(selected);
    for (const id of selected) {
        const box = drawnRect(world, id);
        if (box)
            out.push({ kind: 'rect', ...box, colour: SELECTED, fill: false });
        const entity = scene.getEntity(id);
        if (!entity)
            continue;
        const [x, y] = entity.getLocation();
        out.push({ kind: 'cross', x, y, size: CROSS, colour: SELECTED });
        const body = entity.getComponent('collision');
        if (body)
            out.push(...bodyShapes(x, y, body.getShape(), SELECTED));
    }
    if (view.camera && cameraBounds) {
        out.push({ ...cameraBounds, kind: 'rect', colour: CAMERA, fill: false });
    }
    if (view.collision) {
        const navigation = scene.getNavigationMap();
        if (extent) {
            for (let y = 0; y < extent.height; y++) {
                for (let x = 0; x < extent.width; x++) {
                    const at = [extent.x + x, extent.y + y];
                    if (navigation.isNavigable(at[0] + 0.5, at[1] + 0.5))
                        continue;
                    out.push({ kind: 'rect', x: at[0], y: at[1], width: 1, height: 1, colour: BLOCKED, fill: true });
                }
            }
        }
        for (const entity of scene.getEntities()) {
            const body = entity.getComponent('collision');
            if (!body || chosen.has(entity.getId()))
                continue;
            const [x, y] = entity.getLocation();
            out.push(...bodyShapes(x, y, body.getShape(), BODY));
        }
    }
    if (view.anchor) {
        for (const entity of scene.getEntities()) {
            const sprite = entity.getComponent('sprite');
            if (!sprite || chosen.has(entity.getId()))
                continue;
            const [x, y] = entity.getLocation();
            out.push({ kind: 'cross', x, y, size: CROSS, colour: POINT });
        }
    }
    return out;
}
