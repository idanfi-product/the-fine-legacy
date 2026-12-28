import { ENTITY_LAYER_MAX, ENTITY_LAYER_MIN, PARALLAX_BACKGROUND_MAX, PARALLAX_BACKGROUND_MIN, MAX_SCENE_CELLS, SCENE_FORMAT_VERSION, } from './constants.js';
import { ConfigError } from './errors.js';
import { TILE_SETTINGS, cellAt, hasCells, isCellId } from './tiles/cells.js';
import { checkedShape } from './components/CollisionComponent.js';
import { describeValue, isNonNegativeFinite } from './guards.js';
export function validateSceneConfig(sceneId, config) {
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
        throw new ConfigError(`scene "${sceneId}": config must be an object`);
    }
    const fields = config;
    for (const ns of ['metadata', 'packs', 'layers', 'camera', 'tiles', 'navigation', 'spawnPoints', 'entities', 'player']) {
        const value = fields[ns];
        if (value !== undefined && (typeof value !== 'object' || value === null || Array.isArray(value))) {
            throw new ConfigError(`scene "${sceneId}": "${ns}" must be a map of id to object`);
        }
    }
    const metadata = fields['metadata'];
    const format = metadata?.['format'];
    const version = format?.['version'];
    if (typeof version !== 'string' || version.length === 0) {
        throw new ConfigError(`scene "${sceneId}": missing required field "metadata.format.version"`);
    }
    if (version !== SCENE_FORMAT_VERSION) {
        throw new ConfigError(`scene "${sceneId}": is format version "${version}", and this engine reads ` +
            `"${SCENE_FORMAT_VERSION}" — it needs migrating`);
    }
    const packs = fields['packs'];
    const manifests = packs?.['manifests'];
    if (manifests !== undefined) {
        if (!Array.isArray(manifests) || manifests.some((u) => typeof u !== 'string' || u.length === 0)) {
            throw new ConfigError(`scene "${sceneId}": "packs.manifests" must be a list of manifest URLs`);
        }
    }
    const layers = fields['layers'];
    for (const [id, layer] of Object.entries(layers ?? {})) {
        if (typeof layer !== 'object' || layer === null || Array.isArray(layer)) {
            throw new ConfigError(`scene "${sceneId}": layer "${id}" must be an object`);
        }
        const { fill, resource } = layer;
        if (fill === undefined && (typeof resource !== 'string' || resource.length === 0)) {
            throw new ConfigError(`scene "${sceneId}": layer "${id}" needs a "resource", or a "fill" to be the backdrop`);
        }
        if (fill !== undefined && typeof fill !== 'string') {
            throw new ConfigError(`scene "${sceneId}": layer "${id}" "fill" must be a colour, gradient or image`);
        }
    }
    const tiles = fields['tiles'];
    if (tiles !== undefined)
        validateTileLayerConfig(sceneId, tiles);
    const navigation = fields['navigation']?.['map'];
    if (navigation !== undefined)
        validateNavigationConfig(sceneId, navigation);
    const spawnPoints = fields['spawnPoints'];
    for (const [id, point] of Object.entries(spawnPoints ?? {})) {
        const location = point?.['location'];
        if (!Array.isArray(location) ||
            location.length !== 2 ||
            !location.every((n) => typeof n === 'number' && Number.isFinite(n))) {
            throw new ConfigError(`scene "${sceneId}" spawn point "${id}": "location" must be two finite numbers in tile space`);
        }
    }
    const entities = fields['entities'];
    for (const [id, entity] of Object.entries(entities ?? {})) {
        validateEntityConfig(id, entity);
    }
    const player = fields['player'];
    const players = Object.entries(player ?? {});
    for (const [id, config] of players) {
        if (typeof config !== 'object' || config === null || Array.isArray(config)) {
            throw new ConfigError(`scene "${sceneId}": "player" must be a map of id to object — a player is ` +
                `written as { "core:player": { ... } }, the way entities are, and "${id}" is not a config`);
        }
    }
    if (players.length > 1) {
        throw new ConfigError(`scene "${sceneId}": "player" names ${players.length} of them — a scene has one player, ` +
            `and which of ${players.map(([id]) => `"${id}"`).join(' and ')} it would be is not something ` +
            `to decide by the order they happen to be written in`);
    }
    for (const [id, config] of players)
        validateEntityConfig(id, config);
    return config;
}
export function validateEntityConfig(entityId, config) {
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
        throw new ConfigError(`entity "${entityId}": config must be an object`);
    }
    const fields = config;
    const location = fields['location'];
    if (!Array.isArray(location) ||
        location.length !== 2 ||
        !location.every((n) => typeof n === 'number' && Number.isFinite(n))) {
        throw new ConfigError(`entity "${entityId}": "location" must be two finite numbers in tile space`);
    }
    const name = fields['name'];
    if (name !== undefined && (typeof name !== 'string' || name.length === 0)) {
        throw new ConfigError(`entity "${entityId}": "name" must be something to call it, got ${describeValue(name)}`);
    }
    const selection = fields['selection'];
    if (selection !== undefined) {
        if (typeof selection !== 'object' || selection === null || Array.isArray(selection)) {
            throw new ConfigError(`entity "${entityId}": "selection" must be an object`);
        }
        for (const field of ['selectable', 'alpha']) {
            const value = selection[field];
            if (value !== undefined && typeof value !== 'boolean') {
                throw new ConfigError(`entity "${entityId}": "selection.${field}" is yes or no, got ${describeValue(value)}`);
            }
        }
    }
    const layer = fields['layer'];
    if (layer !== undefined) {
        if (typeof layer !== 'number' ||
            !Number.isInteger(layer) ||
            layer < ENTITY_LAYER_MIN ||
            layer > ENTITY_LAYER_MAX) {
            throw new ConfigError(`entity "${entityId}": layer ${layer} is outside the entity range ` +
                `${ENTITY_LAYER_MIN}-${ENTITY_LAYER_MAX}`);
        }
    }
    const sprite = fields['sprite'];
    if (sprite !== undefined) {
        if (typeof sprite !== 'object' || sprite === null) {
            throw new ConfigError(`entity "${entityId}": "sprite" must be an object`);
        }
        const resource = sprite['resource'];
        if (typeof resource !== 'string' || resource.length === 0) {
            throw new ConfigError(`entity "${entityId}": "sprite" requires a "resource"`);
        }
    }
    const collision = fields['collision'];
    if (collision !== undefined) {
        if (typeof collision !== 'object' || collision === null) {
            throw new ConfigError(`entity "${entityId}": "collision" must be an object`);
        }
        const { shape, group } = collision;
        if (shape !== undefined) {
            try {
                checkedShape(shape);
            }
            catch (cause) {
                throw new ConfigError(`entity "${entityId}": ${cause instanceof Error ? cause.message : String(cause)}`);
            }
        }
        if (group !== undefined && typeof group !== 'string') {
            throw new ConfigError(`entity "${entityId}": "group" must be a string, got ${describeValue(group)}`);
        }
    }
    const movement = fields['movement'];
    if (movement !== undefined) {
        if (typeof movement !== 'object' || movement === null) {
            throw new ConfigError(`entity "${entityId}": "movement" must be an object`);
        }
        const { speed, blockedBy } = movement;
        if (speed === undefined) {
            throw new ConfigError(`entity "${entityId}": "movement" requires a "speed"`);
        }
        checkNumber(entityId, 'speed', speed);
        if (blockedBy !== undefined) {
            if (!Array.isArray(blockedBy)) {
                throw new ConfigError(`entity "${entityId}": "blockedBy" must be an array of group names, ` +
                    `got ${describeValue(blockedBy)}`);
            }
            blockedBy.forEach((group, index) => {
                if (typeof group !== 'string') {
                    throw new ConfigError(`entity "${entityId}": "blockedBy"[${index}] must be a string, ` +
                        `got ${describeValue(group)}`);
                }
            });
        }
    }
}
export function checkEntityBody(entityId, config) {
    if (!config.movement || config.collision)
        return [];
    return [
        `entity "${entityId}" moves but declares no collision body — using the default ` +
            `circle and blocking nobody`,
    ];
}
function checkNumber(entityId, field, value) {
    if (value === undefined)
        return;
    if (!isNonNegativeFinite(value)) {
        throw new ConfigError(`entity "${entityId}": "${field}" must be a finite number >= 0, got ${describeValue(value)}`);
    }
}
export function validateNavigationConfig(sceneId, config) {
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
        throw new ConfigError(`scene "${sceneId}": "navigation" must be an object`);
    }
    const fields = config;
    const offset = fields['offset'];
    if (!Array.isArray(offset) ||
        offset.length !== 2 ||
        !offset.every((n) => typeof n === 'number' && Number.isFinite(n))) {
        throw new ConfigError(`scene "${sceneId}": navigation "offset" must be two finite numbers in tile space`);
    }
    const cellsPerTile = fields['cellsPerTile'];
    if (cellsPerTile !== undefined) {
        if (typeof cellsPerTile !== 'number' ||
            !Number.isInteger(cellsPerTile) ||
            cellsPerTile < 1) {
            throw new ConfigError(`scene "${sceneId}": navigation "cellsPerTile" must be a positive integer, ` +
                `got ${JSON.stringify(cellsPerTile)}`);
        }
    }
    const cells = fields['cells'];
    if (!Array.isArray(cells)) {
        throw new ConfigError(`scene "${sceneId}": navigation "cells" must be an array of rows`);
    }
    cells.forEach((row, rowIndex) => {
        if (!Array.isArray(row)) {
            throw new ConfigError(`scene "${sceneId}": navigation row ${rowIndex} must be an array of bytes`);
        }
        row.forEach((value, colIndex) => {
            if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 255) {
                throw new ConfigError(`scene "${sceneId}": navigation cell [${rowIndex}, ${colIndex}] must be a byte 0-255, ` +
                    `got ${JSON.stringify(value)}`);
            }
        });
    });
}
const SEAM_CELL_NAMES = ['edgesNS', 'edgesEW', 'diagonals', 'surrounded'];
const RESOURCE_TYPES = new Set(['static', 'background', 'animation', 'tileset']);
export function validatePackConfig(url, config) {
    const where = `pack "${url}"`;
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
        throw new ConfigError(`${where}: must be an object`);
    }
    const fields = config;
    const namespace = fields['namespace'];
    if (typeof namespace !== 'string' || !/^[a-z][a-z0-9-]*$/.test(namespace)) {
        throw new ConfigError(`${where}: "namespace" must be a lowercase name, got ${describeValue(namespace)}`);
    }
    const resources = fields['resources'];
    if (typeof resources !== 'object' || resources === null || Array.isArray(resources)) {
        throw new ConfigError(`${where}: "resources" must be a map of id to resource`);
    }
    for (const [id, value] of Object.entries(resources)) {
        const at = `${where} resource "${id}"`;
        if (typeof value !== 'object' || value === null) {
            throw new ConfigError(`${at}: must be an object`);
        }
        const resource = value;
        const type = resource['type'];
        if (typeof type !== 'string' || !RESOURCE_TYPES.has(type)) {
            throw new ConfigError(`${at}: "type" must be one of ${[...RESOURCE_TYPES].join(', ')}, ` +
                `got ${describeValue(type)}`);
        }
        if (typeof resource['image'] !== 'string' || resource['image'] === '') {
            throw new ConfigError(`${at}: requires an "image"`);
        }
        if (type === 'animation') {
            const frame = resource['frame'];
            if (!Array.isArray(frame) || frame.length !== 2 || !frame.every(isPositiveInt)) {
                throw new ConfigError(`${at}: "frame" must be [width, height] in source pixels`);
            }
        }
        if (type === 'tileset')
            validateTilesetTypes(`${at}`, resource['types']);
    }
    return config;
}
const isPositiveInt = (v) => typeof v === 'number' && Number.isInteger(v) && v > 0;
export function validateTilesetConfig(url, config) {
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
        throw new ConfigError(`tileset "${url}": config must be an object`);
    }
    const fields = config;
    if (typeof fields['version'] !== 'string') {
        throw new ConfigError(`tileset "${url}": missing required field "version"`);
    }
    if (typeof fields['image'] !== 'string' || fields['image'].length === 0) {
        throw new ConfigError(`tileset "${url}": requires an "image"`);
    }
    validateTilesetTypes(`tileset "${url}"`, fields['types']);
    return config;
}
function validateTilesetTypes(owner, types) {
    if (typeof types !== 'object' || types === null || Array.isArray(types)) {
        throw new ConfigError(`${owner}: "types" must be a map of id to tile type`);
    }
    if (Object.keys(types).length === 0) {
        throw new ConfigError(`${owner}: "types" must define at least one terrain`);
    }
    for (const [id, type] of Object.entries(types)) {
        const where = `${owner} type "${id}"`;
        if (typeof type !== 'object' || type === null) {
            throw new ConfigError(`${where}: must be an object`);
        }
        const fields = type;
        const kind = fields['kind'] ?? 'coplanar';
        if (kind !== 'coplanar' && kind !== 'structural') {
            throw new ConfigError(`${where}: "kind" must be 'coplanar' or 'structural', got ${describeValue(kind)}`);
        }
        const cell = (value, what) => {
            if (!Array.isArray(value) ||
                value.length !== 2 ||
                !value.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0)) {
                throw new ConfigError(`${where}: ${what} must be a cell [column, row] of non-negative integers, ` +
                    `got ${describeValue(value)}`);
            }
        };
        const cells = (value, what) => {
            if (!Array.isArray(value) || value.length === 0) {
                throw new ConfigError(`${where}: ${what} must be a non-empty list of cells`);
            }
            value.forEach((c, i) => cell(c, `${what}[${i}]`));
        };
        const dominance = fields['dominance'];
        if (typeof dominance !== 'number' || !Number.isFinite(dominance)) {
            throw new ConfigError(`${where}: "dominance" must be a finite number, got ${describeValue(dominance)}`);
        }
        cells(fields['plain'], '"plain"');
        const seams = fields['seams'];
        if (typeof seams !== 'object' || seams === null || Array.isArray(seams)) {
            throw new ConfigError(`${where}: "seams" must name where each seam cell lives`);
        }
        for (const name of SEAM_CELL_NAMES) {
            if (seams[name] === undefined) {
                throw new ConfigError(`${where}: "seams" is missing "${name}"`);
            }
            cells(seams[name], `seams "${name}"`);
        }
        for (const name of Object.keys(seams)) {
            if (!SEAM_CELL_NAMES.includes(name)) {
                throw new ConfigError(`${where}: "${name}" is not a seam cell (known: ${SEAM_CELL_NAMES.join(', ')})`);
            }
        }
    }
}
export function validateTileLayerConfig(sceneId, config) {
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
        throw new ConfigError(`scene "${sceneId}": "tiles" must be an object`);
    }
    const fields = config;
    const where = `scene "${sceneId}"`;
    const bounds = fields['bounds'];
    const width = bounds?.['width'];
    const height = bounds?.['height'];
    if (typeof bounds !== 'object' ||
        bounds === null ||
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1) {
        throw new ConfigError(`${where}: tiles "bounds" must be { width, height } of whole tiles, at least 1`);
    }
    if (width * height > MAX_SCENE_CELLS) {
        throw new ConfigError(`${where}: tiles are ${width} x ${height}, which is ` +
            `${(width * height).toLocaleString('en-US')} cells — ` +
            `over the limit of ${MAX_SCENE_CELLS.toLocaleString('en-US')}`);
    }
    const options = fields['options'];
    if (options !== undefined) {
        if (typeof options !== 'object' || options === null || Array.isArray(options)) {
            throw new ConfigError(`${where}: tiles "options" must be an object`);
        }
        const seed = options['seed'];
        if (seed !== undefined && (typeof seed !== 'number' || !Number.isFinite(seed))) {
            throw new ConfigError(`${where}: tiles "options.seed" must be a finite number`);
        }
    }
    for (const [id, value] of Object.entries(fields)) {
        if (TILE_SETTINGS.has(id))
            continue;
        if (!isCellId(id)) {
            throw new ConfigError(`${where}: tiles "${id}" is neither a cell coordinate like "3,4" nor a known ` +
                `setting (${[...TILE_SETTINGS].join(', ')})`);
        }
        const [x, y] = cellAt(id);
        if (x >= width || y >= height) {
            throw new ConfigError(`${where}: tiles cell "${id}" is outside the map, which is ${width} x ${height} — ` +
                `there is nowhere outside it`);
        }
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
            throw new ConfigError(`${where}: tiles cell "${id}" must be an object naming its terrain, got ` +
                describeValue(value));
        }
        const cell = value;
        if (typeof cell['t'] !== 'string' || cell['t'].length === 0) {
            throw new ConfigError(`${where}: tiles cell "${id}" must name a tile type in "t", got ${describeValue(cell['t'])}`);
        }
        for (const [choice, picked] of Object.entries(cell)) {
            if (choice === 't')
                continue;
            if (!VARIANT_CHOICES.has(choice)) {
                throw new ConfigError(`${where}: tiles cell "${id}" has no field "${choice}" — a cell is its type "t" and ` +
                    `the deliberate variants (${[...VARIANT_CHOICES].join(', ')})`);
            }
            if (!Number.isInteger(picked) || picked < 0) {
                throw new ConfigError(`${where}: tiles cell "${id}" variant "${choice}" must be a whole number of choices ` +
                    `from zero, got ${describeValue(picked)}`);
            }
        }
    }
}
const VARIANT_CHOICES = new Set(['plain', 'nw', 'ne', 'sw', 'se']);
export function checkTileLayerConfig(sceneId, config) {
    if (!hasCells(config)) {
        return [`scene "${sceneId}": tiles have no cells at all, so the scene has no ground`];
    }
    return [];
}
