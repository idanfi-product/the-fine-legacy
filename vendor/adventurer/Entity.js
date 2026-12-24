import { DEFAULT_BODY_RADIUS, DEFAULT_ENTITY_LAYER } from './constants.js';
import { ConfigError, PlacementError } from './errors.js';
import { selectAnimation } from './animation/selectAnimation.js';
import { slide } from './collision.js';
import { CollisionComponent, checkedShape } from './components/CollisionComponent.js';
import { MovementComponent } from './components/MovementComponent.js';
import { SpriteComponent } from './components/SpriteComponent.js';
const isTickable = (value) => typeof value?.tick === 'function';
const DEFAULT_SHAPE = { circle: DEFAULT_BODY_RADIUS };
const STATE_IDLE = 'idle';
const STATE_WALK = 'walk';
export class Entity {
    id;
    location;
    layer;
    facing;
    state;
    resources;
    components = new Map();
    lastSelection = null;
    world = null;
    constructor(id, location, layer, facing, state, resources) {
        this.id = id;
        this.location = location;
        this.layer = layer;
        this.facing = facing;
        this.state = state;
        this.resources = resources;
    }
    static fromConfig(id, config, resources) {
        const entity = new Entity(id, [config.location[0], config.location[1]], config.layer ?? DEFAULT_ENTITY_LAYER, config.facing ?? 's', config.state ?? STATE_IDLE, resources);
        if (config.sprite)
            entity.addComponent('sprite', config.sprite);
        if (config.collision)
            entity.addComponent('collision', config.collision);
        if (config.movement)
            entity.addComponent('movement', config.movement);
        entity.syncAnimation();
        return entity;
    }
    getId() {
        return this.id;
    }
    getLocation() {
        return [this.location[0], this.location[1]];
    }
    setLocation(x, y) {
        this.checkPlacement(x, y, this.getBody(), this.getGroup());
        this.location = [x, y];
    }
    getLayer() {
        return this.layer;
    }
    setLayer(layer) {
        this.layer = layer;
    }
    getFacing() {
        return this.facing;
    }
    setFacing(facing) {
        this.facing = facing;
    }
    getState() {
        return this.state;
    }
    setState(state) {
        this.state = state;
    }
    hasComponent(name) {
        return this.components.has(name);
    }
    getComponent(name) {
        return this.components.get(name) ?? null;
    }
    addComponent(name, config) {
        const component = this.buildComponent(name, config);
        this.components.set(name, component);
        if (name === 'sprite')
            this.lastSelection = null;
        return component;
    }
    removeComponent(name) {
        return this.components.delete(name);
    }
    tick(dt, world) {
        this.stepMovement(dt, world);
        for (const component of this.components.values()) {
            if (isTickable(component))
                component.tick(dt);
        }
        this.syncAnimation();
    }
    getBody() {
        const collision = this.components.get('collision');
        return collision instanceof CollisionComponent ? collision.getShape() : DEFAULT_SHAPE;
    }
    getGroup() {
        const collision = this.components.get('collision');
        return collision instanceof CollisionComponent ? collision.getGroup() : null;
    }
    setBody(shape) {
        const collision = this.requireCollision('setBody');
        this.checkPlacement(this.location[0], this.location[1], checkedShape(shape), this.getGroup());
        collision.setShape(shape);
    }
    setGroup(group) {
        const collision = this.requireCollision('setGroup');
        this.checkPlacement(this.location[0], this.location[1], this.getBody(), group);
        collision.setGroup(group);
    }
    requireCollision(operation) {
        const collision = this.components.get('collision');
        if (!(collision instanceof CollisionComponent)) {
            throw new PlacementError(`entity "${this.id}": ${operation} needs a collision component; add one first`);
        }
        return collision;
    }
    checkPlacement(x, y, body, group) {
        if (!this.world)
            return;
        const refusal = this.world.refusePlacement({ id: this.id, body, group, blockedBy: this.blockedBy() }, x, y);
        if (refusal)
            throw new PlacementError(refusal);
    }
    blockedByGroups() {
        return this.blockedBy();
    }
    blockedBy() {
        const movement = this.components.get('movement');
        return movement instanceof MovementComponent ? movement.getBlockedBy() : [];
    }
    attachTo(world) {
        this.world = world;
    }
    stepMovement(dt, world) {
        const movement = this.components.get('movement');
        if (!(movement instanceof MovementComponent))
            return;
        const step = movement.step(dt);
        if (!world) {
            this.commitStep(step, step.dx, step.dy);
            return;
        }
        const mover = {
            id: this.id,
            body: this.getBody(),
            blockedBy: movement.getBlockedBy(),
        };
        const from = { x: this.location[0], y: this.location[1] };
        const delta = slide(from, { x: step.dx, y: step.dy }, (x, y) => world.canStand(mover, x, y));
        this.commitStep(step, delta.x, delta.y);
    }
    commitStep(step, dx, dy) {
        this.location = [this.location[0] + dx, this.location[1] + dy];
        if (step.facing)
            this.facing = step.facing;
        if (this.state === STATE_IDLE || this.state === STATE_WALK) {
            this.state = step.moving ? STATE_WALK : STATE_IDLE;
        }
    }
    toDisplayItem() {
        const sprite = this.components.get('sprite');
        if (!(sprite instanceof SpriteComponent))
            return null;
        return {
            id: this.id,
            layer: this.layer,
            location: { x: this.location[0], y: this.location[1] },
            sprites: [sprite.toDraw()],
        };
    }
    syncAnimation() {
        const sprite = this.components.get('sprite');
        if (!(sprite instanceof SpriteComponent))
            return;
        const key = `${this.state}|${this.facing}`;
        if (key === this.lastSelection)
            return;
        const available = sprite.getAnimations();
        if (available.length === 0)
            return;
        const name = selectAnimation(available, this.state, this.facing);
        if (name)
            sprite.play(name);
        this.lastSelection = key;
    }
    buildComponent(name, config) {
        switch (name) {
            case 'sprite':
                return SpriteComponent.create(config, this.resources);
            case 'movement':
                return new MovementComponent(config);
            case 'collision':
                return new CollisionComponent(config);
            default:
                throw new ConfigError(`entity "${this.id}": unknown component "${name}" ` +
                    `(known: sprite, movement, collision)`);
        }
    }
}
