// Compress the GLBs in public/models in place (spec §9 asset pipeline: meshopt geometry).
//
//   node tools/optimize-models.mjs          (or: npm run models:optimize)
//
// Run it after rebuilding a model with tools/build_avatar.py or tools/build_room.py. Files that
// are already compressed are skipped, so it's safe to run any time.
//
// Why not just `gltf-transform meshopt`: quantization stores its scale/offset in node transforms,
// and on leaf nodes that moves their origins (Screen, LampBulb, Mug...), which the code relies
// on. So each mesh first gets its own child node; the named node keeps its exact pivot.
import { readdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const DIR = resolve(import.meta.dirname, "..", "public", "models");

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

for (const file of (await readdir(DIR)).filter((f) => f.endsWith(".glb"))) {
  const path = join(DIR, file);
  const before = (await io.readBinary(await readFile(path))).getRoot();
  if (before.listExtensionsUsed().some((e) => e.extensionName === "EXT_meshopt_compression")) {
    console.log(`skip ${file} (already compressed)`);
    continue;
  }
  const doc = await io.read(path);
  const { size: rawSize } = await stat(path);

  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    node.setMesh(null).addChild(doc.createNode(`${node.getName()}_geo`).setMesh(mesh));
  }

  await doc.transform(
    dedup(),
    meshopt({
      encoder: MeshoptEncoder,
      level: "medium",
      quantizeColor: 16, // baked lighting lives in vertex colors: 8 bits would band in the dark
    })
  );
  await io.write(path, doc);
  const { size } = await stat(path);
  console.log(`${file}: ${kb(rawSize)} → ${kb(size)}`);
}
