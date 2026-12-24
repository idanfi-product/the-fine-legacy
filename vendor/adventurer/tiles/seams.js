const QUADRANTS = [
    ['nw', 'n', 'w', 'nw'],
    ['ne', 'n', 'e', 'ne'],
    ['sw', 's', 'w', 'sw'],
    ['se', 's', 'e', 'se'],
];
export function seamsFor(mine, around, dominance) {
    const mineDominance = mine === null ? -Infinity : dominance(mine);
    if (mineDominance === null)
        return [];
    const louder = [...new Set(Object.values(around).filter((t) => t !== null))]
        .filter((type) => (dominance(type) ?? -Infinity) > mineDominance)
        .sort((a, b) => (dominance(a) ?? 0) - (dominance(b) ?? 0));
    const pieces = [];
    for (const type of louder) {
        for (const [quadrant, edgeH, edgeV, diagonal] of QUADRANTS) {
            const cell = cellFor(around[edgeH] === type, around[edgeV] === type, around[diagonal] === type);
            if (cell)
                pieces.push({ quadrant, cell, type });
        }
    }
    return pieces;
}
function cellFor(hasH, hasV, hasDiagonal) {
    if (hasH && hasV)
        return 'surrounded';
    if (hasH)
        return 'edgesNS';
    if (hasV)
        return 'edgesEW';
    return hasDiagonal ? 'diagonals' : null;
}
