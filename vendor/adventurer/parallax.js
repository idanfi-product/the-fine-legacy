export function parallaxFor(layer) {
    if (layer >= 1 && layer <= 3)
        return layer * 0.25;
    if (layer >= 21 && layer <= 24)
        return 1 + (layer - 20) * 0.25;
    return 1;
}
export function coverageFor(bounds, half, factor) {
    const [left, right] = travel(bounds.x, bounds.width, half.width);
    const [top, bottom] = travel(bounds.y, bounds.height, half.height);
    return {
        x: factor * left - half.width,
        y: factor * top - half.height,
        width: factor * (right - left) + half.width * 2,
        height: factor * (bottom - top) + half.height * 2,
    };
}
function travel(origin, extent, half) {
    if (extent <= half * 2) {
        const middle = origin + extent / 2;
        return [middle, middle];
    }
    return [origin + half, origin + extent - half];
}
export function fitTo(need, natural) {
    const width = Math.max(need.width, natural.width);
    const height = Math.max(need.height, natural.height);
    return {
        x: need.x + need.width / 2 - width / 2,
        y: need.y + need.height / 2 - height / 2,
        width,
        height,
    };
}
export function covers(outer, inner) {
    return (outer.x <= inner.x &&
        outer.y <= inner.y &&
        outer.x + outer.width >= inner.x + inner.width &&
        outer.y + outer.height >= inner.y + inner.height);
}
