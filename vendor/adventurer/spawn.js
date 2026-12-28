import { ConfigError } from './errors.js';
export function resolveSpawnPoint(sceneId, config, requested) {
    const points = config.spawnPoints ?? {};
    const names = Object.keys(points);
    const known = names.length > 0 ? names.join(', ') : 'none';
    if (requested !== undefined) {
        const point = points[requested];
        if (!point) {
            throw new ConfigError(`scene "${sceneId}": unknown spawn point "${requested}" (known: ${known})`);
        }
        return point;
    }
    if (names.length === 0)
        return null;
    const defaults = names.filter((name) => points[name].default);
    if (defaults.length > 1) {
        throw new ConfigError(`scene "${sceneId}": ${defaults.map((n) => `"${n}"`).join(' and ')} are both marked ` +
            `"default" — only one spawn point may be`);
    }
    if (defaults.length === 1)
        return points[defaults[0]];
    if (names.length === 1)
        return points[names[0]];
    throw new ConfigError(`scene "${sceneId}": has ${names.length} spawn points (${known}) and none marked ` +
        `"default", so loadScene must name one`);
}
