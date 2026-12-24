export class ConfigError extends Error {
    name = 'ConfigError';
    constructor(message) {
        super(message);
    }
}
export class PlacementError extends Error {
    name = 'PlacementError';
    constructor(message) {
        super(message);
    }
}
