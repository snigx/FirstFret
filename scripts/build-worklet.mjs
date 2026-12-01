import fs from "node:fs";
import path from "node:path";
import esbuild from "esbuild";

const worklets = [
  {
    entry: "src/worklets/pitch-processor.ts",
    outfile: "public/worklets/pitch-processor.js",
  },
  {
    entry: "src/worklets/onset-processor.ts",
    outfile: "public/worklets/onset-processor.js",
  },
  {
    entry: "src/worklets/chroma-processor.ts",
    outfile: "public/worklets/chroma-processor.js",
  },
];

for (const w of worklets) {
  esbuild.buildSync({
    entryPoints: [w.entry],
    bundle: true,
    format: "iife",
    target: "es2022",
    outfile: w.outfile,
  });
  console.log(`Built ${w.outfile}`);
}

const modelSrcDir = path.resolve("node_modules/@spotify/basic-pitch/model");
const modelDestDir = path.resolve("public/models/basic-pitch");
if (fs.existsSync(modelSrcDir)) {
  fs.mkdirSync(modelDestDir, { recursive: true });
  for (const file of fs.readdirSync(modelSrcDir)) {
    fs.copyFileSync(path.join(modelSrcDir, file), path.join(modelDestDir, file));
  }
  console.log(`Copied BasicPitch model assets to ${modelDestDir}`);
}
