export const MOVE_NORTH = 'move_north';
export const MOVE_SOUTH = 'move_south';
export const MOVE_EAST = 'move_east';
export const MOVE_WEST = 'move_west';
export class Input {
    active = new Set();
    setAction(action, active) {
        if (active)
            this.active.add(action);
        else
            this.active.delete(action);
    }
    isActive(action) {
        return this.active.has(action);
    }
    getActive() {
        return [...this.active].sort();
    }
    clearAll() {
        this.active.clear();
    }
    direction() {
        let x = 0;
        let y = 0;
        if (this.active.has(MOVE_EAST))
            x += 1;
        if (this.active.has(MOVE_WEST))
            x -= 1;
        if (this.active.has(MOVE_SOUTH))
            y += 1;
        if (this.active.has(MOVE_NORTH))
            y -= 1;
        return [x, y];
    }
}
