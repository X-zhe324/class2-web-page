// Download 3 realistic Quaternius CC0 youth characters (Ultimate Modular Men & Women Pack)
// from trebeljahr/quaternius-showcase via GitHub API, strip unused UVs/material bloat,
// repack compact GLB, gzip-compress to base64 JS modules, and inspect skeleton rest poses!
import { writeFile, mkdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const ASSETS = path.resolve(import.meta.dirname, 'assets')
await mkdir(ASSETS, { recursive: true })

const SPECS = [
  { key: 'youth-male-a', repoPath: 'public/glb/modular_men/Casual.glb', raw: 'raw-youth-male-a.glb' },
  { key: 'youth-female-a', repoPath: 'public/glb/modular_women/Casual.glb', raw: 'raw-youth-female-a.glb' },
  { key: 'youth-male-b', repoPath: 'public/glb/modular_men/Casual2.glb', raw: 'raw-youth-male-b.glb' }
]

// Compact GLB: drop TEXCOORD_0 & collapse all materials to 1 matte white PBR material
function compactGlb(buf) {
  const magic = buf.readUInt32LE(0)
  if (magic !== 0x46546C67) throw new Error('Not a valid GLB')
  const jsonLen = buf.readUInt32LE(12)
  const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'))
  const binStart = 20 + jsonLen + 8
  const binLen = buf.readUInt32LE(20 + jsonLen)
  const oldBin = buf.slice(binStart, binStart + binLen)

  // Drop TEXCOORD_* attributes & keep only referenced accessors
  const usedAcc = new Set()
  for (const m of gltf.meshes || []) {
    for (const p of m.primitives || []) {
      for (const k of Object.keys(p.attributes)) {
        if (k.startsWith('TEXCOORD_')) delete p.attributes[k]
        else usedAcc.add(p.attributes[k])
      }
      if (p.indices !== undefined) usedAcc.add(p.indices)
      p.material = 0
    }
  }
  for (const s of gltf.skins || []) {
    if (s.inverseBindMatrices !== undefined) usedAcc.add(s.inverseBindMatrices)
  }

  // Remap accessors and pack compact binary buffer (4-byte aligned)
  const accRemap = new Map()
  const newAccessors = []
  const newBufferViews = []
  const binChunks = []
  let offset = 0

  const pad4 = n => (n + 3) & ~3
  const copySlice = (bvIdx, byteOffset, byteLength, target) => {
    const bv = gltf.bufferViews[bvIdx]
    const start = (bv.byteOffset || 0) + (byteOffset || 0)
    const slice = oldBin.slice(start, start + byteLength)
    const newBvIdx = newBufferViews.length
    newBufferViews.push({
      buffer: 0,
      byteOffset: offset,
      byteLength,
      ...(target ? { target } : {})
    })
    binChunks.push(slice)
    const pad = pad4(byteLength) - byteLength
    if (pad > 0) binChunks.push(Buffer.alloc(pad))
    offset += byteLength + pad
    return newBvIdx
  }

  const compBytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }
  const typeCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

  for (const oldIdx of [...usedAcc].sort((a, b) => a - b)) {
    const acc = { ...gltf.accessors[oldIdx] }
    const bv = gltf.bufferViews[acc.bufferView]
    const elemSize = compBytes[acc.componentType] * typeCount[acc.type]
    const byteLen = bv.byteStride ? bv.byteStride * acc.count : elemSize * acc.count
    // Pack tightly if interleaved stride differs, otherwise direct slice
    if (bv.byteStride && bv.byteStride !== elemSize) {
      const packed = Buffer.alloc(elemSize * acc.count)
      const base = (bv.byteOffset || 0) + (acc.byteOffset || 0)
      for (let i = 0; i < acc.count; i++) {
        oldBin.copy(packed, i * elemSize, base + i * bv.byteStride, base + i * bv.byteStride + elemSize)
      }
      const newBvIdx = newBufferViews.length
      newBufferViews.push({ buffer: 0, byteOffset: offset, byteLength: packed.length, ...(bv.target ? { target: bv.target } : {}) })
      binChunks.push(packed)
      const pad = pad4(packed.length) - packed.length
      if (pad > 0) binChunks.push(Buffer.alloc(pad))
      offset += packed.length + pad
      acc.bufferView = newBvIdx
      acc.byteOffset = 0
    } else {
      acc.bufferView = copySlice(acc.bufferView, acc.byteOffset || 0, byteLen, bv.target)
      acc.byteOffset = 0
    }
    accRemap.set(oldIdx, newAccessors.length)
    newAccessors.push(acc)
  }

  for (const m of gltf.meshes || []) {
    for (const p of m.primitives || []) {
      for (const k of Object.keys(p.attributes)) p.attributes[k] = accRemap.get(p.attributes[k])
      if (p.indices !== undefined) p.indices = accRemap.get(p.indices)
    }
  }
  for (const s of gltf.skins || []) {
    if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = accRemap.get(s.inverseBindMatrices)
  }

  const outGltf = {
    asset: { version: '2.0', generator: 'cs2-prepare-quaternius' },
    scene: gltf.scene ?? 0,
    scenes: gltf.scenes,
    nodes: gltf.nodes,
    skins: gltf.skins,
    meshes: gltf.meshes,
    materials: [{
      name: 'ArchWhite',
      pbrMetallicRoughness: { baseColorFactor: [0.95, 0.945, 0.925, 1], metallicFactor: 0.02, roughnessFactor: 0.74 }
    }],
    accessors: newAccessors,
    bufferViews: newBufferViews,
    buffers: [{ byteLength: offset }]
  }

  const jsonBytes = Buffer.from(JSON.stringify(outGltf), 'utf8')
  const jsonPad = pad4(jsonBytes.length) - jsonBytes.length
  const fullJson = jsonPad ? Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]) : jsonBytes
  const fullBin = Buffer.concat(binChunks)
  const totalLen = 12 + 8 + fullJson.length + 8 + fullBin.length

  const out = Buffer.alloc(totalLen)
  out.writeUInt32LE(0x46546C67, 0)
  out.writeUInt32LE(2, 4)
  out.writeUInt32LE(totalLen, 8)
  out.writeUInt32LE(fullJson.length, 12)
  out.writeUInt32LE(0x4E4F534A, 16)
  fullJson.copy(out, 20)
  const bh = 20 + fullJson.length
  out.writeUInt32LE(fullBin.length, bh)
  out.writeUInt32LE(0x004E4942, bh + 4)
  fullBin.copy(out, bh + 8)
  return { out, outGltf }
}

// Inspect skeleton & world-space bone directions cleanly in Node using Three.js!
import * as T from 'three'
function inspectSkeleton(gltfJson, label) {
  const nodes = gltfJson.nodes.map(n => {
    const o = new T.Object3D()
    o.name = n.name || ''
    if (n.translation) o.position.fromArray(n.translation)
    if (n.rotation) o.quaternion.fromArray(n.rotation)
    if (n.scale) o.scale.fromArray(n.scale)
    return o
  })
  gltfJson.nodes.forEach((n, i) => (n.children || []).forEach(c => nodes[i].add(nodes[c])))
  const root = new T.Object3D()
  for (const r of gltfJson.scenes[gltfJson.scene || 0].nodes) root.add(nodes[r])
  root.updateMatrixWorld(true)

  const check = ['Hips', 'Abdomen', 'Torso', 'UpperArm.L', 'LowerArm.L', 'Hand.L', 'UpperArm.R', 'LowerArm.R', 'Hand.R', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R']
  const byName = new Map(nodes.map(o => [o.name, o]))
  console.log(`\n=== ${label} world bone positions & local dirs ===`)
  const wp = new T.Vector3()
  for (const name of check) {
    const b = byName.get(name)
    if (!b) continue
    b.getWorldPosition(wp)
    const dir = new T.Vector3(0, 1, 0).applyQuaternion(b.getWorldQuaternion(new T.Quaternion()))
    const fwd = new T.Vector3(0, 0, 1).applyQuaternion(b.getWorldQuaternion(new T.Quaternion()))
    console.log(`  ${name.padEnd(12)} pos=(${wp.x.toFixed(3)}, ${wp.y.toFixed(3)}, ${wp.z.toFixed(3)}) +Y=(${dir.x.toFixed(2)},${dir.y.toFixed(2)},${dir.z.toFixed(2)}) +Z=(${fwd.x.toFixed(2)},${fwd.y.toFixed(2)},${fwd.z.toFixed(2)})`)
  }
}

for (const spec of SPECS) {
  console.log('Fetching', spec.repoPath)
  const mr = await fetch('https://api.github.com/repos/trebeljahr/quaternius-showcase/contents/' + spec.repoPath, {
    headers: { 'User-Agent': 'node' }
  })
  if (!mr.ok) throw new Error(`HTTP ${mr.status} for ${spec.repoPath}`)
  const meta = await mr.json()
  const br = await fetch(meta.git_url, { headers: { 'User-Agent': 'node' } })
  const blob = await br.json()
  const rawBuf = Buffer.from(blob.content, 'base64')
  await writeFile(path.join(ASSETS, spec.raw), rawBuf)

  const { out, outGltf } = compactGlb(rawBuf)
  const gz = gzipSync(out, { level: 9 })
  const jsOut = `// Quaternius Ultimate Modular Men/Women Pack (CC0 1.0 Public Domain) — compact gzipped GLB\nexport default ${JSON.stringify(gz.toString('base64'))}\n`
  await writeFile(path.join(ASSETS, spec.key + '.js'), jsOut, 'utf8')
  console.log(`  raw=${(rawBuf.length/1024).toFixed(1)}KB  compact=${(out.length/1024).toFixed(1)}KB  gzip=${(gz.length/1024).toFixed(1)}KB  b64=${(jsOut.length/1024).toFixed(1)}KB`)
  if (spec.key === 'youth-male-a') inspectSkeleton(outGltf, spec.key)
  if (spec.key === 'youth-female-a') inspectSkeleton(outGltf, spec.key)
}
