// Builds the small stadium from arena.js with Blood and with JavaScript:  node example.js
// Prints how long both of them took and whether the results are identical, and writes arena.stl, which GitHub shows in 3D.
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { arena } from './arena.js'
import { Builder, Craft } from './builder.js'

const builder = await Builder.load(readFile(new URL('stadium.wasm', import.meta.url)))
/** The whole job, as the game does it for every stand: vertices, smooth normals, clusters. */
function build(by) {
  // Enough memory from the start. Otherwise both of them would spend much of the time copying everything into larger arrays.
  const k = new Craft({ builder: by, solid: true, room: 400_000 }), from = performance.now()
  arena(k)
  k.soften()
  const ready = k.blocks()
  return { ms: performance.now() - from, k, ready }
}
/** All results, as raw bytes. */
const all = ({ k, ready }) => [k.place.subarray(0, k.count * 3), k.soft, ...Object.values(ready).filter(ArrayBuffer.isView)].map((it) => Buffer.from(it.buffer, it.byteOffset, it.byteLength))

/** The triangles as a binary STL file, with z up. */
function stl({ place, count }) {
  const file = Buffer.alloc(84 + (count / 3) * 50), at = (i) => [place[i * 3], -place[i * 3 + 2], place[i * 3 + 1]]
  file.write('A small stadium, built by Blood. github.com/0motionguy/touch-grass-stadium')
  file.writeUInt32LE(count / 3, 80)
  for (let i = 0, to = 84; i < count; i += 3, to += 50) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)], p = b.map((v, n) => v - a[n]), q = c.map((v, n) => v - a[n])
    const out = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], long = Math.hypot(...out) || 1
    ;[...out.map((v) => v / long), ...a, ...b, ...c].forEach((v, n) => file.writeFloatLE(v, to + n * 4))
  }
  return file
}

if (process.argv[2]) {
  // One build in a fresh process, for the timing below. The first build is the one a player waits for.
  console.log(build(process.argv[2] === 'Blood' ? builder : undefined).ms)
} else {
  // They take turns, so that a busy computer slows both down equally.
  const first = { JavaScript: [], Blood: [] }, later = { JavaScript: [], Blood: [] }
  for (let i = 0; i < 9; i++) for (const name in first) first[name].push(+execFileSync(process.execPath, [fileURLToPath(import.meta.url), name]))
  for (let i = 0; i < 25; i++) for (const name in later) {
    const { ms, k } = build(name === 'Blood' ? builder : undefined)
    later[name].push(ms)
    k.free()
  }
  const middle = (list) => `${[...list].sort((a, b) => a - b)[list.length >> 1].toFixed(1)} ms`.padStart(14)
  const one = build(), two = build(builder), same = all(one).every((it, i) => it.equals(all(two)[i]))
  console.log(`${(two.k.count / 3).toLocaleString('en')} triangles`.padEnd(18) + '   first build   later ones')
  for (const name in first) console.log(name.padEnd(18) + middle(first[name]) + middle(later[name].slice(5)))
  console.log(`the same to the last bit: ${same ? 'yes' : 'NO'}`)
  if (!same || !builder || builder.stopped) process.exitCode = 1
  await writeFile(new URL('arena.stl', import.meta.url), stl(two.k))
}
