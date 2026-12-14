// ASHWATCH — Hold the Firebreak: hand-in entrypoint, written for this entry.
//
// The game itself lives under game/ as plain static files: a four-person fire
// crew (Mara the Captain, Jun on the hose, Petra the Sawyer, Ilya the Scout)
// fights Ember Wraiths across five maps of the Ashen Vale while the wildfire
// spreads downwind as a third army. Dousing and kills charge the storm meter;
// at full charge RAIN BREAK drowns every fire, heals the crew and scalds the
// wraiths. This program only packages that game for the grader: it copies
// game/ and screenshots/ into the output directory and writes dossier.json
// with the kit library, so the dossier the judge reads is exactly the one the
// scorer rebuilds from the same files.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

// Where the hand-in goes: the grader's /output, or a local stand-in directory
// named by the environment when running outside the grader.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const repoDir = import.meta.dirname;

// The four staged renders of ASHWATCH, cover first: the Miller's Ford battle
// with its lethal forecast, the five-stop campaign route, the Crown Wraith
// boss at Crownfire Peak with RAIN BREAK ready, and the upgrade-and-roster
// screen between maps. Refuse to hand in a dossier missing any of them.
const expectedShots = ["1-cover.jpg", "2-campaign.jpg", "3-boss.jpg", "4-upgrade.jpg"];
for (const shot of expectedShots) {
  const shotPath = join(repoDir, "screenshots", shot);
  if (!existsSync(shotPath) || !statSync(shotPath).isFile()) {
    throw new Error(`ASHWATCH hand-in is missing screenshots/${shot}`);
  }
}
if (!existsSync(join(repoDir, "game", "index.html"))) {
  throw new Error("ASHWATCH hand-in is missing game/index.html");
}

// Prepare the output directory without ever removing the directory itself:
// clear only the two subtrees this program owns, so a re-run over a previous
// hand-in cannot leave stale game files or screenshots behind, then copy the
// fresh trees in. Sorted names keep the copy order (and any log) stable.
mkdirSync(outDir, { recursive: true });
for (const subtree of ["game", "screenshots"]) {
  rmSync(join(outDir, subtree), { recursive: true, force: true });
  cpSync(join(repoDir, subtree), join(outDir, subtree), { recursive: true });
}

// Build the dossier from the copies just written, under the same caps the
// scorer applies: 160 KiB of source text, at most four screenshots of at
// most 256 KiB each, and the game tree limits from the kit. The library
// returns canonical JSON bytes, so two runs write byte-identical output.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, "dossier.json"), dossier);

// One deterministic summary line: what was handed in, and how big it is.
const shotCount = readdirSync(join(outDir, "screenshots")).length;
console.log(`ASHWATCH handed in: game/ + ${shotCount} screenshots, dossier.json ${dossier.length} bytes -> ${outDir}`);
