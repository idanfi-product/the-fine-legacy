const ZERO = { x: 0, y: 0 };
export function slide(from, delta, canStand) {
    if (delta.x === 0 && delta.y === 0)
        return ZERO;
    if (canStand(from.x + delta.x, from.y + delta.y))
        return delta;
    if (delta.x !== 0 && canStand(from.x + delta.x, from.y))
        return { x: delta.x, y: 0 };
    if (delta.y !== 0 && canStand(from.x, from.y + delta.y))
        return { x: 0, y: delta.y };
    return ZERO;
}
export function circleOverlapsCell(cx, cy, radius, minX, minY, maxX, maxY) {
    const nearestX = Math.min(Math.max(cx, minX), maxX);
    const nearestY = Math.min(Math.max(cy, minY), maxY);
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return dx * dx + dy * dy < radius * radius;
}
export function circlesOverlap(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const reach = ar + br;
    return dx * dx + dy * dy < reach * reach;
}
export function boxBounds(x, y, [width, height]) {
    const halfW = width / 2;
    const halfH = height / 2;
    return [x - halfW, y - halfH, x + halfW, y + halfH];
}
export function bodiesOverlap(ax, ay, a, bx, by, b) {
    if ('circle' in a) {
        if ('circle' in b)
            return circlesOverlap(ax, ay, a.circle, bx, by, b.circle);
        const [minX, minY, maxX, maxY] = boxBounds(bx, by, b.box);
        return circleOverlapsCell(ax, ay, a.circle, minX, minY, maxX, maxY);
    }
    if ('circle' in b)
        return bodiesOverlap(bx, by, b, ax, ay, a);
    const [aMinX, aMinY, aMaxX, aMaxY] = boxBounds(ax, ay, a.box);
    const [bMinX, bMinY, bMaxX, bMaxY] = boxBounds(bx, by, b.box);
    return aMinX < bMaxX && bMinX < aMaxX && aMinY < bMaxY && bMinY < aMaxY;
}
