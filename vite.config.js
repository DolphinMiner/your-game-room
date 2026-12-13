import { defineConfig } from 'vite';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { readdirSync, existsSync } from 'node:fs';
import { personalBox } from './src/player/gba-cartridge.js';

// mGBA's WebAssembly workers share memory with the emulation thread.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// Both folders stay outside public/. Only insertion requests the cartridge bytes.
async function mountShelf(server) {
  const folders = process.env.ROOM_SKIP_LOCAL === '1' ? [] : ['game-collection/gba', 'local-cartridges'];
  const files = new Map();
  for (const folder of folders) {
    const dir = join(server.config.root, folder);
    const entries = await readdir(dir, { withFileTypes: true }).catch((error) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.gba')) continue;
      try {
        const path = join(dir, entry.name);
        if ((await stat(path)).size > 32 * 1024 * 1024) throw new Error('Cartridge exceeds the 32 MiB limit.');
        const { box } = await personalBox(new File([await readFile(path)], entry.name));
        // A local copy of a collection game shares the same SHA-256 and save.
        if (!files.has(box.id)) files.set(box.id, { box, path });
      } catch (error) {
        server.config.logger.warn(entry.name + ' · ' + error.message);
      }
    }
  }
  server.middlewares.use('/__room-local', async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const local = ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (
      !local ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host || '') ||
      req.method !== 'GET' ||
      req.headers['x-room-local'] !== '1' ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
    ) {
      res.writeHead(403).end();
      return;
    }
    if (req.url === '/index.json') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify([...files.values()].map(({ box }) => box)));
      return;
    }
    const entry = files.get(req.url.slice(1));
    if (entry) {
      try {
        const data = await readFile(entry.path);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.end(data);
        return;
      } catch {
        /* A file can be moved while previewing. */
      }
    }
    res.writeHead(404).end();
  });
}
// Public source archives have no retail artwork. Avoid even requesting a missing image.
const coverDir = new URL('./public/covers/web/', import.meta.url);
const covers = process.env.ROOM_SKIP_ARTWORK !== '1' && existsSync(coverDir) ? readdirSync(coverDir).filter(name => name.endsWith('.jpg')) : [];
export default defineConfig({
  define: { __ROOM_COVERS__: JSON.stringify(covers) },
  plugins: [{ name: 'room-private-shelf', configureServer: mountShelf, configurePreviewServer: mountShelf }],
  server: {
    headers,
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/game-collection/**', '**/local-cartridges/**'],
    },
  },
  preview: { headers },
});
