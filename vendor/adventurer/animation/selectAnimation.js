export function horizontalOf(facing) {
    if (facing.includes('e'))
        return 'e';
    if (facing.includes('w'))
        return 'w';
    return null;
}
export function selectAnimation(available, state, facing) {
    const horizontal = horizontalOf(facing);
    for (const candidateState of state === 'idle' ? ['idle'] : [state, 'idle']) {
        const exact = `${candidateState}_${facing}`;
        if (available.includes(exact))
            return exact;
        if (horizontal) {
            const sideways = `${candidateState}_${horizontal}`;
            if (available.includes(sideways))
                return sideways;
        }
        if (available.includes(candidateState))
            return candidateState;
        const anyFacing = available.find((name) => name.startsWith(`${candidateState}_`));
        if (anyFacing)
            return anyFacing;
    }
    return null;
}
