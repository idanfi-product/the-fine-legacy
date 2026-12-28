// The bridge between The Fine Legacy and the adventurer engine.
//
// The engine owns a room's data, collisions, depth order and animation. The game
// (index.html) owns verbs, inventory, dialogue and puzzles. The game thinks in
// 640x360 canvas pixels, the engine in tiles: one tile is 20 canvas pixels.
import { Game } from './vendor/adventurer/Game.js';
import { validatePackConfig } from './vendor/adventurer/validation.js';

const TILE = 20;
const PLAYER = 'fine:player';
const PLAYER_SPEED = 145; // canvas pixels per second
const HERO_SCALE = 1.2316; // makes the standing hero 112 canvas pixels tall
const FLOOR = ['floor_north', 'floor_south', 'floor_west', 'floor_east'];
const BLOCKER = 'fine:blocker'; // an invisible collision box: its picture is stretched over it

class ImageAssets {
    images = new Map();
    async loadImage(url) {
        if (!this.images.has(url)) {
            const img = new Image();
            // Not decode(): it stalls for seconds while the tab is in the background.
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = () => reject(new Error(`could not load image "${url}"`));
                img.src = url;
            });
            this.images.set(url, img);
        }
        return this.peekImage(url);
    }
    peekImage(url) {
        const img = this.images.get(url);
        return img ? { width: img.naturalWidth, height: img.naturalHeight } : null;
    }
    async loadPack(url) { return validatePackConfig(url, await fetchJson(url)); }
    // Art, sheets and tilesets all come from packs, so nothing is loaded by itself.
    async loadSheet(url) { throw new Error(`"${url}": sheets come from packs`); }
    async loadTileset(url) { throw new Error(`"${url}": tilesets come from packs`); }
    peekSheet() { return null; }
    peekTileset() { return null; }
}

// Draws the engine's display list on the game's 2D canvas. hooks.before / after
// are keyed by item id and let the game paint puzzle state at the right depth;
// hooks.replace may draw the item itself, and returns true if it did.
class CanvasRenderer {
    constructor(assets) { this.assets = assets; }
    resize() {}
    destroy() {}
    render(list) {
        const { ctx, before = {}, after = {}, replace = {} } = this.target;
        const ox = 320 - list.view.x * TILE;
        const oy = 180 - list.view.y * TILE;
        for (const item of list.world) {
            for (const d of item.sprites) {
                const img = this.assets.images.get(d.image);
                const r = {
                    x: ox + (item.location.x + d.offset.x) * TILE,
                    y: oy + (item.location.y + d.offset.y) * TILE,
                    w: d.size.width * TILE,
                    h: d.size.height * TILE
                };
                before[item.id]?.(r);
                if (!replace[item.id]?.(r, d.frame, img)) {
                    const f = d.frame || [0, 0, img.naturalWidth, img.naturalHeight];
                    ctx.save();
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                    ctx.drawImage(img, ...f, r.x, r.y, r.w, r.h);
                    ctx.restore();
                }
                after[item.id]?.(r);
            }
        }
    }
}

async function fetchJson(url) {
    const res = await fetch(url, { cache: 'no-cache' }); // ask each time: an old layout with new code breaks rooms
    if (!res.ok) throw new Error(`could not load "${url}": ${res.status}`);
    return res.json();
}

const box = (x, y, w, h) => ({
    location: [(x + w / 2) / TILE, (y + h / 2) / TILE],
    collision: { shape: { box: [w / TILE, h / TILE] }, group: 'obstacle' }
});

const px = (n) => Math.round(n * TILE * 100) / 100;

// An engine room, in the shape the game's own rooms use.
function geometryOf(config) {
    const rects = {};
    for (const [id, e] of Object.entries(config.entities)) {
        // The map editor can add things that block nothing, or that block in a circle.
        // The engine handles both; only boxes have a place in the game's edit mode.
        if (!e.collision?.shape?.box) continue;
        const [w, h] = e.collision.shape.box;
        rects[id] = {
            id, label: e.name || id, blocksWalk: true,
            x: px(e.location[0] - w / 2), y: px(e.location[1] - h / 2), w: px(w), h: px(h)
        };
    }
    for (const id of FLOOR) if (!rects[id]) throw new Error(`the room has no "${id}"`);
    const spawns = Object.values(config.spawnPoints);
    const spawn = spawns.find(p => p.default) || spawns[0];
    return {
        spawn: { x: px(spawn.location[0]), y: px(spawn.location[1]), facing: spawn.facing === 'w' ? -1 : 1 },
        walkBounds: {
            minX: rects.floor_west.x + rects.floor_west.w, maxX: rects.floor_east.x,
            minY: rects.floor_north.y + rects.floor_north.h, maxY: rects.floor_south.y
        },
        colliders: Object.values(rects).filter(r => !FLOOR.includes(r.id))
    };
}

// A room knows its layout at once, and can be entered at once. Its art arrives
// later (each background is a few MB); until then nobody moves and render() says so.
class Room {
    static async load(id, assets) {
        const room = new Room();
        room.id = id;
        room.config = await fetchJson(`scenes/${id}.json`);
        room.renderer = new CanvasRenderer(assets);
        room.at = room.geometry.spawn;
        room.ready = false;
        room.looks = {};
        return room;
    }

    // Load the art and start the engine. Safe to call again after a failure.
    async open() {
        const game = new Game({
            renderer: this.renderer,
            assets: this.renderer.assets,
            viewport: { width: 640, height: 360 },
            config: {
                version: '1',
                initialScene: this.id,
                scenes: { [this.id]: this.config },
                player: {
                    id: PLAYER,
                    location: [0, 0],
                    sprite: { resource: 'fine:hero' },
                    collision: { shape: { box: [26 / TILE, 12 / TILE] }, group: 'player' },
                    movement: { speed: PLAYER_SPEED / TILE, blockedBy: ['obstacle'] }
                }
            }
        });
        await game.loadScene(this.id);
        this.game = game;
        this.ready = true;
        this.place(this.at.x, this.at.y);
    }

    get geometry() { return geometryOf(this.config); }
    get player() { return this.game.getPlayer(); }

    // The room's picture, or undefined while it loads.
    get background() {
        if (!this.ready) return undefined;
        const url = this.game.getCatalogue().resources.find(r => r.id === this.config.layers.art.resource).image;
        return this.renderer.assets.images.get(url);
    }

    canStand(x, y) {
        if (!this.ready) return false;
        const mover = { id: PLAYER, body: this.player.getBody(), blockedBy: ['obstacle'] };
        return this.game.getCurrentScene().canStand(mover, x / TILE, y / TILE);
    }

    // Put the player here, or as near as there is room: the map editor can leave
    // something standing on a doorway. Returns where they ended up.
    place(x, y) {
        this.at = { x, y };
        if (!this.ready) return this.at;
        for (let radius = 0; radius <= 640; radius += 4) {
            for (let turn = 0; turn < (radius ? 24 : 1); turn++) {
                const px = x + Math.cos(turn * Math.PI / 12) * radius;
                const py = y + Math.sin(turn * Math.PI / 12) * radius;
                if (!this.canStand(px, py)) continue;
                this.player.setLocation(px / TILE, py / TILE);
                return this.position();
            }
        }
        throw new Error(`there is nowhere to stand in "${this.id}"`);
    }

    // For a scene the player does not control: stand anywhere, even outside the picture,
    // and walk through what is normally in the way.
    offstage(x, y) {
        this.at = { x, y };
        if (this.ready) this.player.setLocation(x / TILE, y / TILE);
        return this.at;
    }
    setSolid(solid) {
        if (this.ready) this.player.getComponent('movement').setBlockedBy(solid ? ['obstacle'] : []);
    }

    position() {
        if (!this.ready) return this.at;
        const [x, y] = this.player.getLocation();
        return { x: x * TILE, y: y * TILE };
    }

    // Walk by up to (dx, dy) canvas pixels, sliding along whatever is in the way.
    move(dx, dy) {
        if (!this.ready) return this.at;
        this.player.getComponent('movement').move(dx, dy);
        this.game.tick(Math.hypot(dx, dy) / PLAYER_SPEED);
        this.moved = true;
        return this.position();
    }

    // Once per game frame: a frame without a step is time standing still.
    frame(dt) {
        if (this.ready && !this.moved) this.game.tick(dt);
        this.walking = this.moved;
        this.moved = false;
    }

    // Swap an object's picture for another, as a puzzle changes it.
    look(id, resource) {
        const sprite = this.config.entities[id]?.sprite;
        if (!sprite || (this.looks[id] || sprite.resource) === resource) return;
        this.game.getCurrentScene().getEntity(id).addComponent('sprite', { ...sprite, resource });
        this.looks[id] = resource;
    }

    render(ctx, { scale, facing, pose, looks = {}, states = {}, before, after, replace }) {
        if (!this.ready) {
            ctx.fillStyle = '#0b0d12';
            ctx.fillRect(0, 0, 640, 360);
            ctx.fillStyle = '#facc15';
            ctx.font = 'bold 14px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.failed ? 'This room could not load. Please refresh.' : 'Loading...', 320, 180);
            ctx.textAlign = 'left';
            return;
        }
        for (const [id, resource] of Object.entries(looks)) this.look(id, resource);
        // Everybody else in the room is idle unless told to talk, wake up, jump...
        const scene = this.game.getCurrentScene();
        for (const [id, e] of Object.entries(this.config.entities)) {
            if (e.sprite && e.sprite.resource !== BLOCKER) scene.getEntity(id)?.setState(states[id] || 'idle');
        }
        const p = this.player;
        p.setFacing(facing === -1 ? 'w' : 'e');
        // The engine walks him; standing still he can reach, talk or blink.
        // While he is on the move his legs come first, also when he is in the middle of a sentence.
        if (this.walking) { if (p.getState() !== 'walk') p.setState('walk'); }
        else if (pose === 'reach' || (pose && p.getState() !== 'walk')) p.setState(pose);
        else if (['reach', 'talk', 'blink'].includes(p.getState())) p.setState('idle');
        p.getComponent('sprite').setScale(HERO_SCALE * scale, HERO_SCALE * scale);
        this.renderer.target = { ctx, before, after, replace };
        this.game.render();
    }

    // Take the edit mode's boxes. Returns what the engine refused, or null.
    applyGeometry({ colliders, walkBounds: wb }) {
        if (!this.ready) return 'the room is still loading';
        const old = this.config.entities;
        const entities = {
            floor_north: { ...old.floor_north, ...box(0, 0, 640, wb.minY) }
        };
        for (const c of colliders) {
            const was = old[c.id] || { sprite: { resource: BLOCKER } };
            const made = { ...was, name: c.label, ...box(c.x, c.y, c.w, c.h) };
            if (made.sprite?.resource === BLOCKER) {
                made.sprite = { ...made.sprite, scale: made.collision.shape.box };
            }
            entities[c.id] = made;
        }
        const patch = { ...entities };
        for (const id of Object.keys(old)) {
            if (old[id].collision?.shape?.box && !FLOOR.includes(id) && !entities[id]) patch[id] = null;
        }
        try {
            this.game.setScene(this.id, { entities: patch });
        } catch (e) {
            return e.message;
        }
        this.looks = {}; // the scene was rebuilt with every object as its file says
        const next = { ...old, ...entities };
        for (const id of Object.keys(patch)) if (patch[id] === null) delete next[id];
        this.config = { ...this.config, entities: next };
        return null;
    }

    setBackground(img) {
        const url = this.game.getCatalogue().resources.find(r => r.id === this.config.layers.art.resource).image;
        this.renderer.assets.images.set(url, img);
    }
}

// Every room's layout, with the first room ready to play. The rest load behind it,
// and onReady(id) is called as each one arrives.
export async function loadWorld(ids, first, onReady) {
    const assets = new ImageAssets();
    const rooms = await Promise.all(ids.map(id => Room.load(id, assets)));
    const world = Object.fromEntries(rooms.map(r => [r.id, r]));
    await world[first].open();
    for (const room of rooms) {
        if (room.ready) continue;
        room.open().then(() => onReady(room.id), (e) => {
            room.failed = true;
            console.error(`room "${room.id}":`, e);
        });
    }
    return world;
}
