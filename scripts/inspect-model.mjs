// Dumps materials, animations, bones and mesh-node names of a GLB.
// Usage: node scripts/inspect-model.mjs public/models/jalpa.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();

const mats = root.listMaterials().map((m) => {
  const c = m.getBaseColorFactor().map((v) => v.toFixed(2)).join(',');
  const e = m.getEmissiveFactor().map((v) => v.toFixed(2)).join(',');
  return `${m.getName()}  base[${c}] emis[${e}] met ${m.getMetallicFactor().toFixed(2)} rgh ${m.getRoughnessFactor().toFixed(2)} alpha ${m.getAlphaMode()}`;
});
console.log(`MATERIALS (${mats.length})\n` + mats.join('\n'));

console.log('\nANIMATIONS');
for (const a of root.listAnimations()) {
  const max = Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0]));
  console.log(`${a.getName()}  channels ${a.listChannels().length}  ${max.toFixed(2)}s`);
}

const skinJoints = new Set(root.listSkins().flatMap((s) => s.listJoints()));
console.log('\nBONES (named, not "_"-indexed)');
console.log([...skinJoints].map((j) => j.getName()).filter((n) => /bone/i.test(n)).join('\n'));

console.log('\nMESH NODES (name -> material)');
for (const n of root.listNodes()) {
  const mesh = n.getMesh();
  if (!mesh) continue;
  const m = mesh.listPrimitives().map((p) => p.getMaterial()?.getName()).join('|');
  console.log(`${n.getName()} -> ${m}`);
}
