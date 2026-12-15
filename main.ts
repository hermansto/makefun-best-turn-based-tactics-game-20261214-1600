// Entrypoint entry taktik turn-based ini (Node 22, stdlib saja).
// Tugasnya sederhana: salin game/ dan screenshots/ ke folder output,
// lalu tulis dossier.json pakai library vendor dari kit make.fun.
// Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Batas dossier sesuai gate kompetisi: teks, screenshot, dan isi game/.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function salinFolder(nama: string): void {
  const sumber = join(rootDir, nama);
  if (!existsSync(sumber)) return;
  cpSync(sumber, join(outputDir, nama), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
salinFolder("game");
mkdirSync(join(outputDir, "screenshots"), { recursive: true });
salinFolder("screenshots");

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`dossier.json tertulis (${dossier.length} byte) di ${outputDir}`);
} catch (err) {
  console.error(`gagal bikin dossier: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
