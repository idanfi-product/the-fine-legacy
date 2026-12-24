// Runs the adventurer map editor on this game's rooms. See scripts/editor.sh.
//
// The editor is used straight from its own checkout and never modified. This
// config only decides which files it sees: its projects live in editor/, and the
// art comes from this game's packs/ and assets/.
//
// Pressing Publish in the editor also writes scenes/<project>.json, which is the
// file the game loads.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = process.env.ADVENTURER || join(GAME, '..', 'adventurer');
const CONTENT = join(GAME, 'editor');
const TYPES = { '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const inside = (root, path) => {
    const full = normalize(join(root, path));
    return full.startsWith(root + sep) ? full : null;
};

async function publishScene(headerFile) {
    const header = JSON.parse(await readFile(headerFile, 'utf8'));
    if (!header.published) return;
    const dir = dirname(headerFile);
    const revision = `${String(header.published).padStart(4, '0')}.json`;
    const scene = JSON.parse(await readFile(join(dir, 'revisions', revision), 'utf8'));
    delete scene.metadata.revision;
    delete scene.player; // only there so Preview works; the game brings its own (world.js)
    const name = dir.slice(dir.lastIndexOf(sep) + 1);
    await writeFile(join(GAME, 'scenes', `${name}.json`), JSON.stringify(scene, null, 2) + '\n');
}

const body = async (req) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return Buffer.concat(chunks);
};

const gameFiles = {
    name: 'fine-legacy:files',
    configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
            // Our scenes name packs relative to the page, and the editor's page is here.
            const url = decodeURIComponent(req.url.split('?')[0]).replace(/^\/tools\/editor(?=\/(packs|assets)\/)/, '');
            const isContent = url.startsWith('/content/');
            if (!isContent && !/^\/(packs|assets)\//.test(url)) return next();
            // Invisible in the game, striped in the editor so there is something to click.
            const file = isContent ? inside(CONTENT, url.slice('/content/'.length))
                : url === '/assets/blocker.png' ? join(CONTENT, 'blocker.png')
                : inside(GAME, url);
            const end = (status, text = '') => { res.statusCode = status; res.end(text); };
            if (!file) return end(400, 'outside the game');
            try {
                if (req.method === 'GET') {
                    const data = await readFile(file);
                    res.setHeader('content-type', TYPES[extname(file)] || 'application/octet-stream');
                    res.setHeader('cache-control', 'no-store');
                    return res.end(data);
                }
                if (req.method === 'PUT' && isContent) {
                    await mkdir(dirname(file), { recursive: true });
                    await writeFile(file, await body(req));
                    if (file.endsWith(`${sep}scene-header.json`)) await publishScene(file);
                    return end(204);
                }
                return end(405);
            } catch (e) {
                return e.code === 'ENOENT' ? end(404, 'not found') : end(500, String(e));
            }
        });
    }
};

export default {
    root: ENGINE,
    publicDir: false,
    cacheDir: join(ENGINE, 'node_modules', '.vite-fine-legacy'),
    plugins: [gameFiles],
    server: { host: '127.0.0.1', port: 8766, strictPort: true }
};
