export function pickFrom(items, x, y, opaque) {
    const hits = [];
    for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        const draw = item.sprites.find((sprite) => covers(item, sprite, x, y, opaque));
        if (draw)
            hits.push({ id: item.id, draw, rect: rectOf(item, draw) });
    }
    return hits;
}
export function drawnRect(items, id) {
    let box = null;
    for (const item of items) {
        if (item.id !== id)
            continue;
        for (const draw of item.sprites)
            box = box ? union(box, rectOf(item, draw)) : rectOf(item, draw);
    }
    return box;
}
const union = (a, b) => {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
        x,
        y,
        width: Math.max(a.x + a.width, b.x + b.width) - x,
        height: Math.max(a.y + a.height, b.y + b.height) - y,
    };
};
const rectOf = (item, draw) => ({
    x: item.location.x + draw.offset.x,
    y: item.location.y + draw.offset.y,
    width: draw.size.width,
    height: draw.size.height,
});
function covers(item, draw, x, y, opaque) {
    const left = item.location.x + draw.offset.x;
    const top = item.location.y + draw.offset.y;
    const { width, height } = draw.size;
    let px = x;
    let py = y;
    if (draw.rotation) {
        const angle = (-draw.rotation * Math.PI) / 180;
        const cx = left + width / 2;
        const cy = top + height / 2;
        const dx = x - cx;
        const dy = y - cy;
        px = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
        py = cy + dx * Math.sin(angle) + dy * Math.cos(angle);
    }
    if (px < left || px >= left + width || py < top || py >= top + height)
        return false;
    if (!opaque)
        return true;
    return opaque(item, draw, (px - left) / width, (py - top) / height);
}
