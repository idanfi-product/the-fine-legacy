export function parseBackdrop(value) {
    if (value === undefined || value === '')
        return null;
    if (value.startsWith('#'))
        return { kind: 'color', value };
    if (value.includes('gradient('))
        return { kind: 'gradient', css: value };
    return { kind: 'image', image: value };
}
