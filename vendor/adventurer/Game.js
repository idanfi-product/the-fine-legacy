import { Camera } from './Camera.js';
import { Entity } from './Entity.js';
import { Input } from './Input.js';
import { Scene } from './Scene.js';
import { Resources } from './packs/Resources.js';
import { NO_DEBUG_VIEW, debugShapes } from './debug.js';
import { DEFAULT_PLAYER_ID, LAYER_SCENE_ART, PARALLAX_BACKGROUND_MIN, TILE_SIZE } from './constants.js';
import { ConfigError } from './errors.js';
import { isCellId } from './tiles/cells.js';
import { drawnRect, pickFrom } from './pick.js';
import { coverageFor, covers, fitTo, parallaxFor } from './parallax.js';
import { parseBackdrop } from './backdrop.js';
import { readLayers } from './layers.js';
import { centreOf, resolveSceneArt } from './sceneArt.js';
import { checkSheetFacings } from './animation/SpriteSheet.js';
import { TileMap } from './tiles/TileMap.js';
import { Tileset } from './tiles/Tileset.js';
import { checkNavigationConfig } from './navigation/NavigationMap.js';
import { resolveSpawnPoint } from './spawn.js';
import { compareDisplayItems } from './sort.js';
import { checkEntityBody, checkTileLayerConfig, validateSceneConfig } from './validation.js';
const describe = (cause) => cause instanceof Error ? cause.message : String(cause);
const isNamespace = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
function checkedViewport(size) {
    if (!(size.width > 0) || !(size.height > 0)) {
        throw new RangeError(`viewport must have positive width and height, got ${size.width}x${size.height}`);
    }
    return { width: size.width, height: size.height };
}
function drawnBounds(_scene, tiles) {
    return tiles?.getDrawnExtent() ?? null;
}
const EPSILON = 1e-6;
const round = (value) => Math.round(value * 10) / 10;
function playerOf(scene, game) {
    const declared = Object.entries(scene.player ?? {})[0];
    if (declared)
        return declared;
    if (game?.player)
        return [game.player.id ?? DEFAULT_PLAYER_ID, game.player];
    return null;
}
function union(a, b) {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
        x,
        y,
        width: Math.max(a.x + a.width, b.x + b.width) - x,
        height: Math.max(a.y + a.height, b.y + b.height) - y,
    };
}
function placed(art, id, layer) {
    const [cx, cy] = centreOf(art.area);
    return {
        id,
        layer,
        location: { x: cx, y: cy },
        sprites: [
            {
                image: art.image,
                offset: { x: art.area.x - cx, y: art.area.y - cy },
                size: { width: art.area.width, height: art.area.height },
            },
        ],
    };
}
export class Game {
    renderer;
    assets;
    resources;
    viewport;
    debugView = NO_DEBUG_VIEW;
    selection = [];
    sceneCameraBounds = null;
    seed;
    camera;
    config;
    scene = null;
    sceneConfig = null;
    warnings = [];
    input = new Input();
    player = null;
    constructor(options) {
        this.renderer = options.renderer;
        this.assets = options.assets;
        this.resources = new Resources(options.assets);
        this.viewport = checkedViewport(options.viewport);
        this.seed = options.seed ?? 0;
        this.config = options.config ?? null;
        this.camera = new Camera(() => this.viewport);
        void this.seed;
        this.renderer.resize(this.viewport.width, this.viewport.height);
    }
    getConfig() {
        return this.config;
    }
    getViewportSize() {
        return { ...this.viewport };
    }
    setViewportSize(width, height) {
        this.viewport = checkedViewport({ width, height });
        const [x, y] = this.camera.getLocation();
        this.camera.setLocation(x, y);
        this.renderer.resize(width, height);
    }
    getCamera() {
        return this.camera;
    }
    setDebugView(view) {
        this.debugView = { ...this.debugView, ...view };
    }
    getCatalogue() {
        return this.resources.catalogue();
    }
    getDebugView() {
        return { ...this.debugView };
    }
    setSelection(ids) {
        this.selection = [...ids];
    }
    getSelection() {
        return [...this.selection];
    }
    getSceneCameraBounds() {
        return this.sceneCameraBounds ? { ...this.sceneCameraBounds } : null;
    }
    getWarnings() {
        return [...this.warnings];
    }
    getCurrentScene() {
        return this.scene;
    }
    getInput() {
        return this.input;
    }
    getPlayer() {
        return this.player;
    }
    async loadAssets(images, sheets = []) {
        await Promise.all([
            ...images.map((image) => this.assets.loadImage(image)),
            ...sheets.map((sheet) => this.assets.loadSheet(sheet)),
        ]);
    }
    async loadScene(sceneId, spawnId) {
        const sceneConfig = this.config?.scenes?.[sceneId];
        if (sceneConfig === undefined) {
            const known = Object.keys(this.config?.scenes ?? {});
            throw new ConfigError(`unknown scene "${sceneId}" (known: ${known.length > 0 ? known.join(', ') : 'none'})`);
        }
        const validated = validateSceneConfig(sceneId, sceneConfig);
        const spawn = resolveSpawnPoint(sceneId, validated, spawnId);
        for (const url of validated.packs?.manifests ?? []) {
            try {
                await this.resources.load(url);
            }
            catch (cause) {
                throw new ConfigError(`pack "${url}": ${describe(cause)}`);
            }
        }
        this.build(sceneId, validated, spawn);
    }
    setScene(sceneId, patch) {
        if (!this.sceneConfig)
            throw new ConfigError('setScene needs a scene: load one first');
        const merged = { ...this.sceneConfig };
        for (const [ns, ids] of Object.entries(patch)) {
            const current = merged[ns];
            if (!isNamespace(current) || !isNamespace(ids)) {
                merged[ns] = ids;
                continue;
            }
            const next = { ...current, ...ids };
            for (const [id, value] of Object.entries(ids)) {
                if (value === null)
                    delete next[id];
            }
            merged[ns] = next;
        }
        const validated = validateSceneConfig(sceneId, merged);
        this.build(sceneId, validated, null, patch.camera?.view === undefined);
    }
    build(sceneId, validated, spawn, keepCamera = false) {
        const referenced = Object.entries(validated.entities ?? {});
        const declaredPlayer = playerOf(validated, this.config);
        if (declaredPlayer && !this.player)
            referenced.push(declaredPlayer);
        const layers = readLayers(sceneId, validated.layers);
        const wanted = [];
        if (layers.art)
            wanted.push([layers.art.resource, `layer "${layers.art.id}"`]);
        for (const layer of layers.parallax)
            wanted.push([layer.resource, `layer "${layer.id}"`]);
        for (const [id, entity] of referenced) {
            if (entity.sprite)
                wanted.push([entity.sprite.resource, `entity "${id}"`]);
        }
        for (const [resource, owner] of wanted) {
            try {
                this.resources.imageOf(resource);
            }
            catch (cause) {
                throw new ConfigError(`${owner}: ${describe(cause)}`);
            }
        }
        const warnings = [];
        let art = null;
        if (layers.art) {
            const { id, resource } = layers.art;
            const image = this.resources.imageOf(resource);
            art = resolveSceneArt(image, layers.art, this.resources.metaOf(resource), warnings, `layer "${id}"`);
        }
        const parallax = layers.parallax.map((layer) => {
            const image = this.resources.imageOf(layer.resource);
            const meta = this.resources.metaOf(layer.resource);
            return resolveSceneArt(image, layer, meta, warnings, `layer "${layer.id}"`);
        });
        if (validated.navigation) {
            if (validated.navigation?.map)
                warnings.push(...checkNavigationConfig(sceneId, validated.navigation.map));
        }
        for (const [id, entity] of referenced) {
            warnings.push(...checkEntityBody(id, entity));
        }
        let tiles = null;
        if (validated.tiles) {
            warnings.push(...checkTileLayerConfig(sceneId, validated.tiles));
            const sets = this.resources.tilesets().map(({ id, config }) => {
                const meta = this.assets.peekImage(config.image);
                if (!meta)
                    throw new ConfigError(`tiles: "${config.image}" failed to load`);
                return Tileset.fromConfig(id, config, meta);
            });
            const known = new Set(sets.flatMap((set) => set.typeIds()));
            const sheetList = this.resources.tilesets().map(({ id }) => id).join(', ');
            for (const at in validated.tiles) {
                if (!isCellId(at))
                    continue;
                const cell = validated.tiles[at];
                if (!known.has(cell.t)) {
                    throw new ConfigError(`scene "${sceneId}": tiles cell "${at}" names "${cell.t}", which is not defined by ` +
                        sheetList);
                }
            }
            tiles = TileMap.fromConfig(validated.tiles, sets);
        }
        for (const resource of this.resources.ids()) {
            const sheet = this.resources.sheetOf(resource);
            if (sheet)
                warnings.push(...checkSheetFacings(resource, sheet));
        }
        const scene = new Scene(sceneId, validated, art, parseBackdrop(layers.backdrop), this.resources, tiles, parallax);
        for (const [id, config] of Object.entries(validated.entities ?? {})) {
            try {
                scene.adopt(Entity.fromConfig(id, config, this.resources));
            }
            catch (cause) {
                throw new ConfigError(`entity "${id}": ${describe(cause)}`);
            }
        }
        if (declaredPlayer) {
            if (!this.player) {
                const [playerId, playerConfig] = declaredPlayer;
                try {
                    this.player = Entity.fromConfig(playerId, playerConfig, this.resources);
                }
                catch (cause) {
                    throw new ConfigError(`player: ${describe(cause)}`);
                }
            }
            this.player.attachTo(null);
            if (spawn) {
                this.player.setLocation(spawn.location[0], spawn.location[1]);
                if (spawn.facing)
                    this.player.setFacing(spawn.facing);
            }
            scene.adopt(this.player);
        }
        for (const entity of scene.entityList()) {
            if (entity.blockedByGroups().length === 0 && !entity.hasComponent('movement'))
                continue;
            const [x, y] = entity.getLocation();
            const refusal = scene.refusePlacement({
                id: entity.getId(),
                body: entity.getBody(),
                group: entity.getGroup(),
                blockedBy: entity.blockedByGroups(),
            }, x, y);
            if (refusal)
                throw new ConfigError(`scene "${sceneId}": ${refusal}`);
        }
        this.scene = scene;
        this.sceneConfig = validated;
        this.warnings = warnings;
        this.sceneCameraBounds =
            validated.camera?.bounds ?? drawnBounds(scene, tiles) ?? art?.area ?? null;
        if (this.sceneCameraBounds) {
            const [halfWidth, halfHeight] = this.camera.halfExtentsInTiles();
            parallax.forEach((layer, index) => {
                const band = index + PARALLAX_BACKGROUND_MIN;
                const need = coverageFor(this.sceneCameraBounds, { width: halfWidth, height: halfHeight }, parallaxFor(band));
                const short = layer.natural.width < need.width - EPSILON || layer.natural.height < need.height - EPSILON;
                if (!short)
                    return;
                warnings.push(`layer "${layers.parallax[index].id}" is ${Math.round(layer.natural.width * TILE_SIZE)}x` +
                    `${Math.round(layer.natural.height * TILE_SIZE)} but has to cover ` +
                    `${round(need.width)}x${round(need.height)} tiles at this zoom — ` +
                    `${Math.ceil(need.width * TILE_SIZE)}x${Math.ceil(need.height * TILE_SIZE)} pixels. ` +
                    `It will be stretched until it is redrawn.`);
            });
        }
        this.camera.configure({
            bounds: this.sceneCameraBounds,
            verticalTiles: keepCamera
                ? this.camera.getVerticalFieldOfView()
                : validated.camera?.view?.verticalTiles,
            location: keepCamera ? this.camera.getLocation() : validated.camera?.view?.location,
            follow: keepCamera
                ? this.camera.getFollowTarget()
                : (validated.camera?.view?.follow ?? this.player?.getId() ?? null),
        });
        this.followCamera();
    }
    tick(dt) {
        this.driveInput();
        const world = this.scene ?? undefined;
        for (const entity of this.scene?.entityList() ?? [])
            entity.tick(dt, world);
        this.followCamera();
    }
    driveInput() {
        const movement = this.player?.getComponent('movement');
        if (!movement)
            return;
        const [dx, dy] = this.input.direction();
        if (dx !== 0 || dy !== 0)
            movement.move(dx, dy);
    }
    followCamera() {
        const target = this.camera.getFollowTarget();
        if (!target)
            return;
        const entity = this.scene?.getEntity(target);
        if (!entity)
            return;
        const [x, y] = entity.getLocation();
        this.camera.setLocation(x, y);
    }
    render() {
        this.renderer.render(this.buildDisplayList());
    }
    pick(x, y, options = {}) {
        const scene = this.scene;
        if (!scene)
            return [];
        const entities = this.buildDisplayList().world.filter((item) => {
            if (!scene.getEntity(item.id))
                return false;
            if (options.includeUnselectable)
                return true;
            return this.sceneConfig?.entities?.[item.id]?.selection?.selectable !== false;
        });
        return pickFrom(entities, x, y, options.alpha === false ? undefined : this.opaqueAt());
    }
    drawnRect(id) {
        if (!this.scene)
            return null;
        return drawnRect(this.buildDisplayList().world, id);
    }
    opaqueAt() {
        const peek = this.assets.peekOpacity;
        if (!peek)
            return undefined;
        return (item, draw, u, v) => {
            if (this.sceneConfig?.entities?.[item.id]?.selection?.alpha === false)
                return true;
            const mask = peek.call(this.assets, draw.image);
            if (!mask)
                return true;
            const [fx, fy, fw, fh] = draw.frame ?? [0, 0, mask.width, mask.height];
            return mask.opaqueAt(Math.floor(fx + u * fw), Math.floor(fy + v * fh));
        };
    }
    destroy() {
        this.renderer.destroy();
    }
    stretched(layer, band) {
        const bounds = this.sceneCameraBounds;
        if (!bounds)
            return layer;
        const [halfWidth, halfHeight] = this.camera.halfExtentsInTiles();
        const need = coverageFor(bounds, { width: halfWidth, height: halfHeight }, parallaxFor(band));
        return covers(layer.area, need) ? layer : { ...layer, area: fitTo(need, layer.natural) };
    }
    buildDisplayList() {
        const [x, y] = this.camera.getLocation();
        const world = [];
        const tiles = this.scene?.tiles;
        if (tiles) {
            const [left, top, right, bottom] = this.camera.getFieldOfView();
            world.push({
                id: 'ground',
                layer: LAYER_SCENE_ART,
                location: { x: 0, y: 0 },
                sprites: tiles.draws({ x: left, y: top, width: right - left, height: bottom - top }),
            });
        }
        this.scene?.parallax.forEach((layer, index) => {
            const band = index + PARALLAX_BACKGROUND_MIN;
            world.push(placed(this.stretched(layer, band), `parallax:${band}`, band));
        });
        const art = this.scene?.art;
        if (art) {
            world.push(placed(art, 'sceneArt', LAYER_SCENE_ART));
        }
        for (const entity of this.scene?.entityList() ?? []) {
            const item = entity.toDisplayItem();
            if (item)
                world.push(item);
        }
        world.sort(compareDisplayItems);
        return {
            backdrop: this.scene?.backdrop ?? null,
            view: { x, y, verticalTiles: this.camera.getVerticalFieldOfView() },
            world,
            overlay: [],
            debug: debugShapes(this.scene, this.debugView, {
                world,
                selected: this.selection,
                cameraBounds: this.sceneCameraBounds,
            }),
        };
    }
}
