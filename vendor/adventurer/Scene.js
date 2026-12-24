import { Entity } from './Entity.js';
import { ConfigError, PlacementError } from './errors.js';
import { bodiesOverlap } from './collision.js';
import { NavigationMap } from './navigation/NavigationMap.js';
import { TileNavigation } from './tiles/TileNavigation.js';
import { CollisionComponent } from './components/CollisionComponent.js';
export class Scene {
    id;
    config;
    art;
    backdrop;
    resources;
    tiles;
    parallax;
    entities = new Map();
    navigation;
    constructor(id, config, art, backdrop, resources, tiles = null, parallax = []) {
        this.id = id;
        this.config = config;
        this.art = art;
        this.backdrop = backdrop;
        this.resources = resources;
        this.tiles = tiles;
        this.parallax = parallax;
        const override = config.navigation?.map ? NavigationMap.fromConfig(config.navigation.map) : null;
        this.navigation = tiles
            ? new TileNavigation(tiles, override)
            : (override ?? NavigationMap.empty());
    }
    getNavigationMap() {
        return this.navigation;
    }
    canStand(mover, x, y) {
        if (!this.navigation.canFit(x, y, mover.body))
            return false;
        if (mover.blockedBy.length === 0)
            return true;
        for (const entity of this.entities.values()) {
            if (entity.getId() === mover.id)
                continue;
            const collision = entity.getComponent('collision');
            if (!(collision instanceof CollisionComponent))
                continue;
            const group = collision.getGroup();
            if (group === null || !mover.blockedBy.includes(group))
                continue;
            const [bx, by] = entity.getLocation();
            if (bodiesOverlap(x, y, mover.body, bx, by, collision.getShape()))
                return false;
        }
        return true;
    }
    getId() {
        return this.id;
    }
    getSceneArtArea() {
        return this.art ? { ...this.art.area } : null;
    }
    getEntity(id) {
        return this.entities.get(id) ?? null;
    }
    getEntities() {
        return [...this.entities.values()];
    }
    createEntity(id, config) {
        if (this.entities.has(id)) {
            throw new ConfigError(`entity "${id}" already exists in scene "${this.id}"`);
        }
        const entity = Entity.fromConfig(id, config, this.resources);
        const [x, y] = entity.getLocation();
        const refusal = this.refusePlacement({ id, body: entity.getBody(), group: entity.getGroup(), blockedBy: entity.blockedByGroups() }, x, y);
        if (refusal)
            throw new PlacementError(refusal);
        this.adopt(entity);
        return entity;
    }
    removeEntity(id) {
        this.entities.get(id)?.attachTo(null);
        return this.entities.delete(id);
    }
    canPlace(placement, x, y) {
        return this.refusePlacement(placement, x, y) === null;
    }
    refusePlacement(placement, x, y) {
        const id = placement.id ?? '(new)';
        const mover = { id, body: placement.body, blockedBy: placement.blockedBy ?? [] };
        if (!this.navigation.canFit(x, y, placement.body)) {
            return `entity "${id}" cannot be placed at ${x}, ${y}: the terrain is blocked there`;
        }
        for (const entity of this.entities.values()) {
            if (entity.getId() === id)
                continue;
            const [ox, oy] = entity.getLocation();
            const other = entity.getComponent('collision');
            if (other instanceof CollisionComponent) {
                const group = other.getGroup();
                if (group !== null && mover.blockedBy.includes(group)) {
                    if (bodiesOverlap(x, y, placement.body, ox, oy, other.getShape())) {
                        return `entity "${id}" cannot be placed at ${x}, ${y}: entity "${entity.getId()}" is there`;
                    }
                }
            }
            if (placement.group !== null && entity.blockedByGroups().includes(placement.group)) {
                if (bodiesOverlap(x, y, placement.body, ox, oy, entity.getBody())) {
                    return (`entity "${id}" cannot be placed at ${x}, ${y}: it would trap entity ` +
                        `"${entity.getId()}", which is standing there`);
                }
            }
        }
        return null;
    }
    entityList() {
        return [...this.entities.values()];
    }
    adopt(entity) {
        this.entities.set(entity.getId(), entity);
        entity.attachTo(this);
    }
}
