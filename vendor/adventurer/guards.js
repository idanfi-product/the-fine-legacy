export function describeValue(value) {
    return typeof value === 'number' ? String(value) : JSON.stringify(value);
}
export function isNonNegativeFinite(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
export function checkNonNegative(field, value) {
    if (!isNonNegativeFinite(value)) {
        throw new RangeError(`"${field}" must be a finite number >= 0, got ${describeValue(value)}`);
    }
    return value;
}
