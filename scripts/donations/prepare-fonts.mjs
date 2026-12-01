import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

// Glovox's licensed webfonts are served by its existing Club deployment.
// Keep binaries out of this public repository and self-host them in the build.
const assets = [
  ["Regular", "GT_Cinetype_Regular-s.p.0w8pj910-2uw-.woff2", "cec8e730f3a18c61e331fee80fa490d4ef8cdb022749055ef84b163d714757ce"],
  ["Bold", "GT_Cinetype_Bold-s.p.11730jiavwr7k.woff2", "221e703dbd241d1085335833cfc3be139f12a373c5eb3e30e65d5101558cec77"],
  ["Mono", "GT_Cinetype_Mono-s.p.0ff.nq5wp1rv0.woff2", "b70fca3cf54d2bbc8b71a224af0db96d2d3e04e5f882726facb4676ff49622be"],
];
const directory = new URL("../../app/donations/brand/fonts/", import.meta.url);
const digest = (data) => createHash("sha256").update(data).digest("hex");

await mkdir(directory, { recursive: true });
await Promise.all(assets.map(async ([face, asset, expected]) => {
  const file = new URL(`GT-Cinetype-${face}.woff2`, directory);
  const cached = await readFile(file).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (cached && digest(cached) === expected) return;
  const response = await fetch(`https://club.glovox.io/_next/static/media/${asset}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Donation font ${face}: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (digest(data) !== expected) throw new Error(`Donation font ${face}: integrity mismatch`);
  await writeFile(file, data);
}));
console.log("Donation fonts ready: 3 verified Glovox webfonts.");
