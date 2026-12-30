// Checks that Blood and by-hand.js always build the same thing, to the last bit, also when Blood stops halfway:  node --test
//   CASES=<n> and FIRST=<n>: more, or other, random buildings. STADIUM=<file>: another build of stadium.wasm.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Builder, Craft, blades, lawn, rim, street, throws } from './builder.js'

const bytes = readFileSync(process.env.STADIUM ?? new URL('stadium.wasm', import.meta.url)), plan = new WebAssembly.Module(bytes)
const cases = +(process.env.CASES ?? 40), first = +(process.env.FIRST ?? 1)

// Random buildings.
let seed = 0
const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 8) / 16777216, int = (n) => Math.floor(rnd() * n), some = (a, b) => a + rnd() * (b - a)
const one = (list) => list[int(list.length)], V = (r) => [some(-r, r), some(-r, r), some(-r, r)], color = () => one([0, 0xffffff, 0x010203, int(0x1000000), int(0x1000000)])
/** Random models for paste(), with colors that repeat. */
const bodies = Array.from({ length: 6 }, (_, n) => {
  seed = 900 + n
  const many = 3 * (1 + int(200)), wears = Array.from({ length: 1 + int(40) }, () => ((one([20, 24, 99, 100]) << 24) | int(0x1000000)) >>> 0)
  return { place: Float64Array.from({ length: many * 3 }, () => (rnd() < 0.02 ? 0 : some(-1, 1.5))), grain: Float32Array.from({ length: many * 2 }, rnd), pick: Uint16Array.from({ length: many }, () => int(wears.length)), wears }
})
/** A random shape, as a function that adds it to a Craft. */
function thing(depth = 0) {
  const kind = int(depth > 3 ? 11 : 18), c = color()
  if (kind < 3) {
    const m = V(4), s = V(1).map(() => some(0.001, 5)), cut = one([0, 0, 0.01, 0.03, 0.05, 0.4, 9])
    if (rnd() < 0.2) s[1] = s[0]
    return (k) => k.box(c, m, s, cut)
  }
  if (kind < 6) {
    const wild = rnd() < 0.5, path = [V(2)]
    for (let i = 1, n = 2 + int(8); i < n; i++) path.push(path[i - 1].map((v, a) => v + (wild ? some(-1, 1) : a === 1 ? 0.5 : some(-0.1, 0.1))))
    const r = one([0.01, 0.029, 0.03, 0.05, 0.08, 0.3]), sides = one([3, 4, 5, 6, 7, 8, 12, 24, 40]), end = rnd() < 0.4 ? some(0, 0.3) : undefined
    return (k) => k.tube(c, path, r, sides, end)
  }
  if (kind < 8) {
    const n = 2 + int(7), profile = Array.from({ length: n }, (_, i) => [rnd() < 0.2 ? 0 : some(0.01, 1), i * 0.2]), colors = rnd() < 0.5 ? c : Array.from({ length: 1 + int(n) }, color)
    const sides = one([3, 5, 9, 10, 16, 52]), at = V(1), oval = one([1, 1, 0.5, 1.7])
    return (k) => k.turned(colors, profile, sides, at, oval)
  }
  if (kind === 8) { const at = V(2), s = V(1).map(() => some(0.02, 1)), n = one([4, 6, 8, 13]), rows = one([2, 3, 5, 8]); return (k) => k.ball(c, at, s, n, rows) }
  if (kind < 11) {
    const body = one(bodies), f = some(0.4, 1.2), tag = 100 + int(150)
    return (k) => k.paste(body, (r, g, b, kind) => (kind === 99 ? [r, g, b, tag] : [r, g, b].map((v) => Math.min(255, Math.floor(v * f))).concat(tag)))
  }
  const inner = Array.from({ length: 1 + int(3) }, () => thing(depth + 1)), all = (k) => () => inner.forEach((it) => it(k))
  if (kind < 14) { const at = V(12), how = { turn: some(-3, 3), tip: one([0, some(-3, 3)]), roll: one([0, some(-3, 3)]), size: one([1, 1, some(0.3, 2)]) }; return (k) => k.put(at, all(k), how) }
  if (kind === 14) { const m = one([20, 22, 26, 34, 35, 38, 41]); return (k) => k.as(m, all(k)) }
  if (kind === 15) { const how = [rnd(), some(-8, 8), some(0, 70), one([1, 2.5, 20, 23, 24, 25])]; return (k) => k.moving(how, all(k)) }
  return kind === 16 ? (k) => k.far(all(k)) : (k) => k.plain(0.7, all(k))
}

// Building and comparing.
const words = (it) => new Uint32Array(it.buffer.slice(it.byteOffset, it.byteOffset + it.byteLength))
/** Everything that comes out of random building number `c`. `before` is called ahead of every shape, of soften() and of blocks(). */
function building(c, builder, before = () => {}) {
  seed = (c + first) * 7919
  const k = new Craft({ builder, seed: int(1e9), solid: rnd() < 0.3, room: one([16, 1000, 32768]) }), bent = rnd() < 0.3, skin = rnd() < 0.6, out = {}
  k.pen[17] = rnd() < 0.3 ? some(0, 1) : 0
  const things = Array.from({ length: 1 + int(c % 10 ? 12 : 60) }, () => thing())
  things.forEach((it, i) => { before(i); it(k) })
  for (const [n, size] of [['place', 3], ['grain', 2], ['dye', 1], ['bit', 4]]) out[n] = words(k[n].subarray(0, k.count * size))
  before(things.length)
  if (skin) k.soften()
  if (skin) out.soft = words(k.soft)
  before(things.length + 1)
  const made = k.blocks({ bent })
  for (const [n, it] of Object.entries(made)) if (ArrayBuffer.isView(it)) out[n] = it.BYTES_PER_ELEMENT < 4 ? it : words(it)
  Object.assign(out, { wide: [made.indices.BYTES_PER_ELEMENT, +made.moving], dice: [k.luck()] })
  // And the normals of an outline around it.
  if (things.length < 6) for (const [n, it] of Object.entries(rim(builder, k.place.slice(0, k.count * 3)))) out['rim ' + n] = words(it)
  k.free()
  return out
}
function same(made, want, why) {
  assert.deepEqual(Object.keys(made), Object.keys(want), why)
  for (const [n, a] of Object.entries(want)) {
    const b = made[n]
    assert.equal(b.length, a.length, `${why}: the length of ${n}`)
    if (a.buffer && Buffer.compare(new Uint8Array(a.buffer), new Uint8Array(b.buffer)) === 0) continue
    a.forEach((v, i) => { if (v !== b[i]) assert.fail(`${why}: ${n}[${i}] is ${b[i]}, not ${v}`) })
  }
}
const quietly = (t) => t.mock.method(console, 'warn', () => {}).mock

test('stadium.wasm is the file the game serves, imports nothing, and its memory is limited', () => {
  if (!process.env.STADIUM) assert.ok(readFileSync(new URL('README.md', import.meta.url), 'utf8').includes(createHash('sha256').update(bytes).digest('hex')), 'its SHA-256 is in the README')
  assert.deepEqual(WebAssembly.Module.imports(plan), [])
  assert.throws(() => new Builder(plan).take(200 * 2 ** 20), /out of memory/)
})

test('random buildings are identical to the last bit, by Blood and by JavaScript', () => {
  let vertices = 0
  for (let c = 0; c < cases; c++) {
    const builder = new Builder(plan), want = building(c), made = building(c, builder)
    assert.ok(!builder.stopped, `building ${c + first}: Blood stopped`)
    assert.equal(builder.guests.size, 0, 'nothing is left in its memory')
    same(made, want, `building ${c + first}`)
    vertices += want.dye.length
  }
  assert.ok(vertices > cases * 400, `${vertices} vertices`)
})

test('clusters are split at the same places', () => {
  const builder = new Builder(plan)
  // A box has 36 vertices, a run 384. Up to 16 runs stay one cluster, 17 are split once, 33 twice.
  for (const many of [0, 1, 10, 170, 175, 341, 350, 1900]) {
    const [want, made] = [undefined, builder].map((by) => {
      const k = new Craft({ builder: by })
      for (let i = 0; i < many; i++) k.box(0x808080, [(i * 7) % 5, (i * 5) % 3, (i * 3) % 4], [1, 1, 1])
      const { clusters, indices, positions } = k.blocks()
      k.free()
      return { clusters: words(clusters), indices, positions: words(positions) }
    })
    same(made, want, `${many} boxes`)
  }
  assert.ok(!builder.stopped)
})

test('street, lawn and blades of grass are identical', () => {
  const builder = new Builder(plan)
  for (const [w, h, from] of [[311, 190, 739], [97, 300, 5], [1, 1, 8]]) {
    const a = { seed: from }, b = { seed: from }
    same({ street: street(builder, a, w, h) }, { street: street(undefined, b, w, h) }, `${w} by ${h}`)
    assert.equal(a.seed, b.seed, 'the same seed afterwards')
  }
  seed = 4
  const tile = Uint8ClampedArray.from({ length: 400 * 400 * 4 }, () => int(256)), masks = Uint8ClampedArray.from({ length: 600 * 400 * 4 }, () => int(256))
  same({ lawn: lawn(builder, tile, masks) }, { lawn: lawn(undefined, tile, masks) }, 'the lawn')
  const field = throws({ seed: 77 }, new Float32Array(65536)), a = { seed: 5 }, b = { seed: 5 }, made = blades(builder, a, field, 2300), want = blades(undefined, b, field, 2300)
  for (const n of ['place', 'tint', 'uv']) same({ [n]: words(made[n]) }, { [n]: words(want[n]) }, 'blades')
  assert.equal(a.seed, b.seed)
  assert.ok(!builder.stopped)
})

test('Blood stops in the middle of a building: JavaScript carries on, and the result is identical', (t) => {
  const said = quietly(t)
  let stopped = 0
  for (let c = 0; c < cases * 2; c++) {
    const builder = new Builder(plan), want = building(c), calls = said.callCount()
    seed = c + 5
    const when = int(12), much = BigInt(one([0, 40, 400, 4000, 40000]) + int(300))
    same(building(c, builder, (at) => { if (at === when) builder.work = much }), want, `building ${c + first}, only ${much} units of work from shape ${when} on`)
    if (builder.stopped) { stopped++; assert.equal(said.callCount(), calls + 1, 'one warning') }
  }
  assert.ok(stopped > cases / 2, `Blood stopped ${stopped} times`)
})

test('Blood runs out of work or out of memory: JavaScript carries on, and the result is identical', (t) => {
  quietly(t)
  let stopped = 0
  for (let c = 0; c < cases; c++) {
    const want = building(c), weak = new Builder(plan, { work: BigInt(20000 + ((c * 48271 * 7919) % 4_000_000)), pages: 2048 }), small = new Builder(plan, { work: 400_000_000n, pages: 18 })
    same(building(c, weak), want, `building ${c + first}, out of work`)
    same(building(c, small), want, `building ${c + first}, out of memory`)
    stopped += weak.stopped + small.stopped
  }
  assert.ok(stopped > cases / 2, `Blood stopped ${stopped} times`)
})

test('Blood lies about an address, a count, an index or a cluster: it is caught, and the result is identical', (t) => {
  quietly(t)
  const real = WebAssembly.Instance
  let caught = 0
  for (let c = 0; c < cases * 3; c++) {
    const want = building(c), which = Math.floor(c / 3)
    let asked = 0
    const lie = (name, truth, given, memory) => {
      // The first allocation is the scratch area. A builder that lies about that one never starts.
      if (c % 3 === 0) return name === 'blood_alloc' && ++asked === 2 + (which % 3) ? [truth + 8, 200001, 0xfffffff0][(which % 7) % 3] : truth
      if (c % 3 === 1) return /box|tube|turned|paste/.test(name) && ++asked === 1 + (which % 9) ? [NaN, 2e9, -5][which % 3] : truth
      if (name === 'grass_blocks') {
        // `cells`: the number of vertices and of clusters, then start, end and bounding box of the first cluster. `steps`: the first index.
        const cells = new Float64Array(memory.buffer, given.at(-2), 7), wide = cells[0] > 65535, steps = new (wide ? Uint32Array : Uint16Array)(memory.buffer, given.at(-4), 1)
        const lies = [() => (cells[0] = 1e9), () => (cells[0] = NaN), () => (cells[0] = -1), () => (cells[0] = 0.5), () => (cells[1] = 1e6), () => cells[1]--,
          () => (steps[0] = wide ? 4e9 : 65535), () => (cells[4] = 9e6), () => (cells[5] = -5), () => cells[5]++, () => (cells[6] = NaN)]
        lies[which % lies.length]()
      }
      return truth
    }
    WebAssembly.Instance = function (of) {
      const e = new real(of).exports
      return { exports: Object.fromEntries(Object.entries(e).map(([n, it]) => [n, typeof it === 'function' ? (...given) => lie(n, it(...given), given, e.memory) : it])) }
    }
    let builder
    try { builder = new Builder(plan) } finally { WebAssembly.Instance = real }
    same(building(c, builder), want, `building ${c + first}, with a lie`)
    if (builder.stopped) caught++
  }
  assert.ok(caught > cases * 2, `caught ${caught} of ${cases * 3} lies`)
})

test('another shape after soften() discards the normals', () => {
  const both = [undefined, new Builder(plan)].map((builder) => {
    const k = new Craft({ builder, room: 64 })
    k.ball(0xffffff, [0, 1, 0], [1, 1, 1], 12, 8)
    k.soften()
    assert.equal(k.soft.length, k.count * 3)
    // More than there is room for, so the memory grows and all views of it are recreated.
    for (let i = 0; i < 3000; i++) k.box(0x808080, [i, 0, 0], [1, 1, 1], 0.1)
    assert.equal(k.soft, undefined)
    const { normals, positions } = k.blocks()
    assert.equal(normals, undefined)
    return { positions: words(positions) }
  })
  same(both[1], both[0], 'after soften()')
})

test('where Blood cannot run, JavaScript builds everything', async (t) => {
  const said = quietly(t)
  assert.equal(await Builder.load(new Uint8Array([1, 2, 3])), undefined)
  assert.equal(await Builder.load(Promise.reject(new Error('no such file'))), undefined)
  assert.equal(said.callCount(), 2)
  assert.ok((await Builder.load(bytes)) instanceof Builder)
  const k = new Craft()
  k.box(0xb98050, [0, 0, 0], [1, 1, 1])
  assert.equal(k.count, 36)
})
