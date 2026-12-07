/**
 * main.ts — entrypoint and dossier launcher for "KICKOFF ARENA".
 *
 * The game itself is a dependency-free static five-a-side soccer game
 * (game/index.html + game/src/*.js, canvas, no network). This program is
 * the small Node entrypoint that ships with it:
 *
 *   node main.ts                      print the game dossier (default)
 *   MAKEFUN_OUTPUT_DIR=<dir> node main.ts
 *                                     print the dossier, then copy the game
 *                                     files into <dir>
 *   node main.ts --serve [port]       serve the game over HTTP (default 8080)
 *
 * Node 22+, standard library only. Source paths are always resolved
 * relative to this file, never to the process working directory.
 */

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

/** Directory this entrypoint lives in — the game root. */
const HERE: string = dirname(fileURLToPath(import.meta.url));

/** Core game files, relative to HERE. */
const GAME_FILES: readonly string[] = [
  "index.html",
  "src/config.js",
  "src/input.js",
  "src/main.js",
  "src/random.js",
  "src/render.js",
  "src/shots.js",
  "src/world.js",
];

/** Screenshot files that ship with the game, relative to HERE. */
const SCREENSHOTS: readonly string[] = [
  "1-start.jpg",
  "2-play.jpg",
  "3-goal.jpg",
  "4-end.jpg",
];

/** The caps the scorer enforces on the handed-in output. */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The dossier text buildDossier writes for this entry. */
function dossierText(outDir: string): string {
  return buildDossier(outDir, CAPS);
}

/** Copy game/ + screenshots/ into `outDir` and write dossier.json. */
function handIn(outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(HERE, "game"), join(outDir, "game"), { recursive: true });
  mkdirSync(join(outDir, "screenshots"), { recursive: true });
  if (existsSync(join(HERE, "screenshots"))) {
    cpSync(join(HERE, "screenshots"), join(outDir, "screenshots"), { recursive: true });
  }
  try {
    writeFileSync(join(outDir, "dossier.json"), dossierText(outDir));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

/** Print the dossier to stdout (default mode, no output dir). */
function printDossier(): void {
  const tmp = join(HERE, ".dossier-tmp");
  try {
    handIn(tmp);
    process.stdout.write(readFileSync(join(tmp, "dossier.json"), "utf8"));
  } finally {
    // The temp dir holds only a copy of what handIn wrote; remove it.
    try {
      rmSync(tmp, { recursive: true, force: true });
    } catch {
      // A leftover temp dir is harmless; the dossier already printed.
    }
  }
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

/** Serve game/ on localhost so the game can be played and screenshotted. */
function serve(port: number): void {
  const root = resolve(join(HERE, "game"));
  createServer((request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400).end("bad request");
      return;
    }
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = resolve(join(root, normalize(pathname)));
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end("forbidden");
      return;
    }
    try {
      const data = readFileSync(file);
      response.writeHead(200, {
        "content-type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
        "content-length": data.length,
        "cache-control": "no-store",
      });
      response.end(data);
    } catch {
      response.writeHead(404).end("not found");
    }
  }).listen(port, "127.0.0.1", () => {
    console.log(`KICKOFF ARENA is on http://localhost:${port}`);
  });
}

const args = process.argv.slice(2);
if (args[0] === "--serve") {
  const port = Number(args[1] ?? "8080");
  serve(Number.isInteger(port) && port > 0 && port < 65536 ? port : 8080);
} else if (process.env.MAKEFUN_OUTPUT_DIR) {
  handIn(process.env.MAKEFUN_OUTPUT_DIR);
  console.log(`handed in to ${process.env.MAKEFUN_OUTPUT_DIR}`);
} else {
  printDossier();
}
