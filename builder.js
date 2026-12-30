/**
 * The JavaScript side of the stadium builder. It says what goes where, Blood (stadium.wasm) computes the vertices, and by-hand.js does it where Blood can't.
 *
 *     const builder = await Builder.load(fetch('stadium.wasm'))        // undefined if Blood can't run here
 *     const stand = new Craft({ builder })
 *     stand.box(0xb98050, [0, 0.2, 0], [12, 0.4, 1], 0.03)              // color, center, size, bevel
 *     stand.tube(0x9aa4b2, [[-6, 0, 1], [-6, 3, 1], [6, 3, 1]], 0.05)   // color, path, radius
 *     const { positions, colors, indices } = stand.blocks()             // for the graphics card
 *     stand.free()
 *
 * Four rules, because Blood is young:
 * 1. It can't reach anything. A module that imports anything is refused.
 * 2. Its work and its memory are limited (tools/harden-wasm.mjs).
 * 3. Its answers have to be possible: addresses, counts, indices and clusters are checked before anything uses them.
 * 4. If it stops or gives an impossible answer, it isn't used again. JavaScript rebuilds the shape that was interrupted and carries on from there.
 *
 * Until blocks() returns them under their usual names, the vertices are four columns: `place` (position), `grain` (UV), `dye` (color and material) and
 * `bit` (four numbers for your shader). `soft` holds the smooth normals.
 */
import * as hand from './by-hand.js'

/** Work per call, roughly the number of instructions, and memory in pages of 64 kB (128 MB). The game's eight stadiums need at most 51 million and 36 MB. */
const LIMITS = { work: 400_000_000n, pages: 2048 }
const PEN = 24, PATH = 3 * 256, INKS = 4096, SIDES = 64, HILLS = 65536
/** Bytes per vertex: place 12, grain 8, dye 4, bit 16. */
const CORNER = 40

/** One instance of stadium.wasm, with a small scratch area in its memory: the pen, a path, the sine tables, colors, the random seed. */
export class Builder {
  #e
  #seen
  #at = {}
  #bodies = new WeakMap()
  #out = { at: 0, room: 0 }
  /** Every Craft whose vertices are in this memory. They are told when the memory grows and when the builder stops. */
  guests = new Set()
  stopped = false

  /** `module`: a WebAssembly.Module. */
  constructor(module, { work, pages } = LIMITS) {
    if (WebAssembly.Module.imports(module).length) throw new Error('the module imports something')
    const e = (this.#e = new WebAssembly.Instance(module).exports), at = this.#at, rounds = (SIDES + 1) * (SIDES + 2)
    this.work = work
    e.memory_pages.value = pages
    this.fill()
    e.__wasm_call_ctors?.()
    at.pen = this.#claim((PEN + PATH + rounds) * 8 + (INKS + 1) * 4)
    at.path = at.pen + PEN * 8
    at.rounds = at.path + PATH * 8
    at.inks = at.rounds + rounds * 8
    at.dice = at.inks + INKS * 4
    this.check()
    const turns = new Float64Array(e.memory.buffer, at.rounds, rounds)
    for (let s = 1; s <= SIDES; s++) turns.set(hand.roundOf(s), s * (s + 1))
  }
  /** Takes a Response, bytes or a compiled module, or a promise of one. Returns undefined if Blood can't run here. Then JavaScript builds everything. */
  static async load(source) {
    try {
      const it = await source
      if (it instanceof WebAssembly.Module) return new Builder(it)
      return new Builder(await WebAssembly.compile(it instanceof Response ? await it.arrayBuffer() : it))
    } catch (fault) {
      console.warn('Blood cannot run here, JavaScript builds everything:', fault)
    }
  }
  get exports() {
    return this.#e
  }
  get memory() {
    return this.#e.memory.buffer
  }
  /** When the memory grows, all views of it are detached. This recreates them, so it runs after everything that may have grown it. */
  check() {
    if (this.memory === this.#seen) return
    const b = (this.#seen = this.memory), at = this.#at
    this.pen = new Float64Array(b, at.pen, PEN)
    this.path = new Float64Array(b, at.path, PATH)
    this.inks = new Uint32Array(b, at.inks, INKS)
    this.dice = new Int32Array(b, at.dice, 1)
    for (const guest of this.guests) guest.look()
  }
  /** Gives the next call its full work budget. */
  fill() {
    this.#e.work_left.value = this.work
  }
  #claim(size) {
    const at = this.#e.blood_alloc(size, 16) >>> 0
    if (!at) throw new Error('out of memory')
    if (at % 16 || at + size > this.memory.byteLength) throw new Error('impossible address: ' + at)
    return at
  }
  /** Allocates memory. */
  take(size) {
    this.fill()
    const at = this.#claim(size)
    this.check()
    return at
  }
  give(at, size) {
    this.#e.blood_free(at, size)
  }
  stop(fault) {
    if (this.stopped) return
    this.stopped = true
    for (const guest of this.guests) guest.leave()
    this.guests.clear()
    console.warn('Blood has stopped, JavaScript builds the rest:', fault)
  }

  // A slice is passed as two numbers, address and length. `columns` are the four vertex columns and the number of vertices so far.
  box(columns, color, x, y, z, w, h, d, cut) {
    return this.#e.grass_box(this.#at.pen, PEN, this.#at.dice, 1, ...columns, color, x, y, z, w, h, d, cut)
  }
  tube(columns, color, path, r, sides, end) {
    const at = this.#at
    path.forEach((p, i) => this.path.set(p, i * 3))
    return this.#e.grass_tube(at.pen, PEN, at.dice, 1, ...columns, at.rounds, (SIDES + 1) * (SIDES + 2), color, at.path, path.length * 3, r, sides, end)
  }
  turned(columns, colors, profile, sides, x, y, z, oval) {
    const at = this.#at
    profile.forEach((p, i) => this.path.set(p, i * 2))
    this.inks.set(colors)
    return this.#e.grass_turned(at.pen, PEN, at.dice, 1, ...columns, at.rounds, (SIDES + 1) * (SIDES + 2), at.inks, colors.length, at.path, profile.length * 2, sides, x, y, z, oval)
  }
  /** Copies a model into the memory, once. After that a call only says where it goes and in which colors. */
  body(body) {
    let at = this.#bodies.get(body)
    if (at) return at
    const many = body.pick.length
    at = this.take(many * 34)
    new Float64Array(this.memory, at, many * 3).set(body.place)
    new Float32Array(this.memory, at + many * 24, many * 2).set(body.grain)
    new Uint16Array(this.memory, at + many * 32, many).set(body.pick)
    this.#bodies.set(body, at)
    return at
  }
  paste(columns, body, inks) {
    const at = this.#bodies.get(body), many = body.pick.length
    this.inks.set(inks)
    return this.#e.grass_paste(this.#at.pen, PEN, ...columns, at, many * 3, at + many * 24, many * 2, at + many * 32, many, this.#at.inks, inks.length)
  }
  soften(place, count, out) {
    this.fill()
    this.#e.grass_soft(place, count * 3, out, count * 3)
    this.check()
  }
  blocks([place, , grain, , dye, , bit, , n], soft, bent) {
    // Memory for the result, kept for the next time. Blood reads and writes four numbers at a time, so every column has some spare room at its end.
    const cells = 4 + 8 * (Math.ceil(n / 24) + 3), size = (k) => k * 56 + (4 + 8 * (Math.ceil(k / 24) + 3)) * 8 + 64, own = this.#out
    if (n > own.room) {
      if (own.at) this.give(own.at, size(own.room))
      own.at = 0
      own.at = this.take(size(n))
      own.room = n
    }
    const c = own.at, p = c + cells * 8, g = p + n * 12 + 16, d = g + n * 8 + 16, b = d + n * 4, s = b + n * 16, i = s + n * 12 + 16
    this.fill()
    this.#e.grass_blocks(place, n * 3 + 1, place, n * 3 + 1, grain, n * 2 + 2, dye, n, bit, n * 4, bit, n * 4, soft, soft ? n * 3 + 1 : 0, bent ? 1 : 0,
      p, n * 3 + 1, g, n * 2 + 2, d, n, b, n * 4, s, n * 3 + 1, i, n, c, cells)
    this.check()
    const m = this.memory, [kept, many, roams] = new Float64Array(m, c, 3)
    if (!Number.isInteger(kept) || !Number.isInteger(many) || kept < 0 || kept > n || many < 0 || many * 8 + 4 > cells) throw new Error(`impossible result: ${kept} vertices, ${many} clusters`)
    // Copies, because the next result goes into the same memory.
    const indices = new (kept > 65535 ? Uint32Array : Uint16Array)(m, i, n).slice(), clusters = new Float64Array(m, c + 32, many * 8).slice()
    possible(indices, clusters, kept)
    return {
      positions: new Float32Array(m, p, kept * 3).slice(), uvs: new Float32Array(m, g, kept * 2).slice(), colors: new Uint8Array(m, d, kept * 4).slice(), extra: new Float32Array(m, b, kept * 4).slice(),
      normals: soft ? new Float32Array(m, s, kept * 3).slice() : undefined, indices, clusters, moving: roams > 0,
    }
  }
  /** Allocates memory while `work` runs, and returns its result. */
  #for(size, work) {
    const at = this.take(size), made = work(at)
    this.give(at, size)
    return made
  }
  rim(corners) {
    const n = corners.length
    return this.#for(n * 12, (at) => {
      new Float32Array(this.memory, at, n).set(corners)
      this.fill()
      this.#e.grass_rim(at, n, at + n * 4, n, at + n * 8, n)
      this.check()
      return { soft: new Float32Array(this.memory, at + n * 4, n).slice(), normal: new Float32Array(this.memory, at + n * 8, n).slice() }
    })
  }
  /** One band of rows per call: Chrome starts WebAssembly with baseline code and only switches to the optimized version with the next call. */
  street(dice, wide, high) {
    const rows = 144, out = new Uint8ClampedArray(wide * high * 4), at = this.#at
    return this.#for(HILLS * 4 + wide * rows * 4, (field) => {
      const band = field + HILLS * 4
      this.dice[0] = dice.seed
      this.#e.grass_throws(at.dice, 1, field, HILLS)
      for (let top = 0; top < high; top += rows) {
        const end = Math.min(high, top + rows), many = wide * (end - top)
        this.fill()
        this.#e.grass_street(field, HILLS, at.dice, 1, band, many, wide, top, end)
        this.check()
        out.set(new Uint8Array(this.memory, band, many * 4), top * wide * 4)
      }
      dice.seed = this.dice[0]
      return out
    })
  }
  lawn(tile, masks) {
    const { wide, high } = hand.LAWN, rows = 100, many = wide * rows, bright = tile.length * 2, out = new Uint8ClampedArray(wide * high * 4)
    return this.#for(bright + masks.length + many * 4, (turf) => {
      const mask = turf + bright, to = mask + masks.length
      new Uint8Array(this.memory, mask, masks.length).set(masks)
      // For a moment, the texture is where the lawn will be.
      new Uint8Array(this.memory, to, tile.length).set(tile)
      this.#e.grass_turf(to, tile.length / 4, turf, bright / 4)
      for (let top = 0; top < high; top += rows) {
        this.fill()
        this.#e.grass_lawn(turf, bright / 4, mask, masks.length / 4, to, many, top)
        this.check()
        out.set(new Uint8Array(this.memory, to, many * 4), top * wide * 4)
      }
      return out
    })
  }
  blades(dice, field, tufts) {
    const step = 1000, place = new Float32Array(tufts * 36), tint = new Float32Array(tufts * 36), uv = new Float32Array(tufts * 24)
    return this.#for(HILLS * 4 + step * 384, (hills) => {
      const p = hills + HILLS * 4
      new Float32Array(this.memory, hills, HILLS).set(field)
      this.dice[0] = dice.seed
      for (let from = 0; from < tufts; from += step) {
        const many = Math.min(step, tufts - from), t = p + many * 144, u = t + many * 144
        this.fill()
        this.#e.grass_blades(hills, HILLS, this.#at.dice, 1, p, many * 36, t, many * 36, u, many * 24)
        this.check()
        place.set(new Float32Array(this.memory, p, many * 36), from * 36)
        tint.set(new Float32Array(this.memory, t, many * 36), from * 36)
        uv.set(new Float32Array(this.memory, u, many * 24), from * 24)
      }
      dice.seed = this.dice[0]
      return { place, tint, uv }
    })
  }
}

/** Every index has to point to a vertex that exists. The clusters have to follow each other from the first index to the last, each with a finite bounding box. */
function possible(indices, clusters, kept) {
  let highest = -1, end = 0
  for (let i = 0; i < indices.length; i++) if (indices[i] > highest) highest = indices[i]
  if (highest >= kept) throw new Error(`impossible index: ${highest} of ${kept} vertices`)
  for (let i = 0; i < clusters.length; i += 8) {
    const from = clusters[i], to = clusters[i + 1]
    if (from !== end || !(to > from) || !clusters.subarray(i + 2, i + 8).every(Number.isFinite)) throw new Error(`impossible cluster: ${from} to ${to}, after ${end}`)
    end = to
  }
  if (end !== indices.length) throw new Error(`the clusters end at ${end} of ${indices.length} indices`)
}
/** With Blood if it runs, otherwise in JavaScript. */
function either(builder, blood, byHand) {
  if (builder && !builder.stopped) try {
    return blood()
  } catch (fault) {
    builder.stop(fault)
  }
  return byHand()
}
/** Normals for things with a drawn outline: `soft` for the outline, `normal` for the shading. `corners`: positions, 3 floats per vertex. */
export const rim = (builder, corners) => either(builder, () => builder.rim(corners), () => hand.rim(corners))
/** A wet street as an image of `wide` by `high` pixels: red, green, blue, and how wet it is as alpha. `dice`: { seed }, which moves on. */
export function street(builder, dice, wide, high) {
  const { seed } = dice
  return either(builder, () => builder.street(dice, wide, high), () => hand.street(Object.assign(dice, { seed }), wide, high))
}
/** A lawn as an image of 2,400 by 1,600 pixels. `tile`: a grass texture, 400 by 400. `masks`: 600 by 400, its first three bytes per pixel say how dark, how dense and how rough the grass is there. */
export function lawn(builder, tile, masks) {
  if (tile.length !== 400 * 400 * 4 || masks.length !== 600 * 400 * 4) throw new RangeError('the texture has to be 400 by 400 pixels, the masks 600 by 400')
  return either(builder, () => builder.lawn(tile, masks), () => hand.lawn(tile, masks))
}
/** Tufts of four blades of grass, one triangle per blade. `field`: 65,536 random numbers from `throws`. */
export function blades(builder, dice, field, tufts) {
  const { seed } = dice
  return either(builder, () => builder.blades(dice, field, tufts), () => hand.blades(Object.assign(dice, { seed }), field, tufts))
}
export const { throws } = hand

/** Something under construction. Its vertices are in Blood's memory, or in arrays of its own if JavaScript builds it. */
export class Craft {
  #by
  #lies = 0
  #skin = { at: 0, size: 0 }
  count = 0
  soft = undefined

  /** `seed`: for the random numbers. `room`: how many vertices to allocate memory for at first. `solid`: all faces of a box point outwards. */
  constructor({ builder, seed = 7, room = 32768, solid = false } = {}) {
    Object.assign(this, { seed, room, solid })
    this.pen = new Float64Array(PEN)
    this.pen.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 20, 0, 0, 1])
    if (builder && !builder.stopped) try {
      this.#lies = builder.take(room * CORNER)
      this.#by = builder
      builder.guests.add(this)
      this.look()
      return
    } catch (fault) {
      builder.stop(fault)
    }
    this.#own(room)
  }
  #own(room) {
    const { place, grain, dye, bit } = this
    this.place = new Float32Array(room * 3)
    this.grain = new Float32Array(room * 2)
    this.dye = new Uint32Array(room)
    this.bit = new Float32Array(room * 4)
    if (place) this.place.set(place), this.grain.set(grain), this.dye.set(dye), this.bit.set(bit)
    this.room = room
  }
  /** Recreates the views of the builder's memory. */
  look() {
    const b = this.#by.memory, at = this.#lies, { room } = this
    this.place = new Float32Array(b, at, room * 3)
    this.grain = new Float32Array(b, at + room * 12, room * 2)
    this.dye = new Uint32Array(b, at + room * 20, room)
    this.bit = new Float32Array(b, at + room * 24, room * 4)
    if (this.soft) this.soft = new Float32Array(b, this.#skin.at, this.soft.length)
  }
  /** The builder has stopped. The vertices stay where they are, nothing else touches that memory anymore, and JavaScript adds the rest. */
  leave() {
    this.look()
    this.#lies = this.#skin.at = 0
  }
  /** Makes room for `n` more vertices. Returns whether they are in the builder's memory. */
  #need(n) {
    let { room } = this
    if (this.count + n <= room) return this.#lies > 0
    while (room < this.count + n) room *= 2
    if (this.#lies) try {
      // The memory may grow here. Then look() runs while everything is still at its old address.
      const from = this.#lies, was = this.room, to = this.#by.take(room * CORNER), all = new Uint8Array(this.#by.memory)
      for (const [at, size] of [[0, 12], [12, 8], [20, 4], [24, 16]]) all.copyWithin(to + room * at, from + was * at, from + was * at + this.count * size)
      this.#by.give(from, was * CORNER)
      this.#lies = to
      this.room = room
      this.look()
      return true
    } catch (fault) {
      this.#by.stop(fault)
    }
    this.#own(room)
    return false
  }
  #columns() {
    const at = this.#lies, { room } = this
    return [at, room * 3, at + room * 12, room * 2, at + room * 20, room, at + room * 24, room * 4, this.count]
  }
  /** Adds a shape of at most `n` vertices. If Blood stops in the middle, JavaScript builds it again from its start: `count` only changes once a shape is complete. */
  #make(n, blood, byHand) {
    this.soft = undefined
    if (this.#need(n)) try {
      const by = this.#by
      by.fill()
      by.pen.set(this.pen)
      by.dice[0] = this.seed
      const count = blood(by, this.#columns())
      // The call itself may have grown the memory.
      by.check()
      if (!(count >= this.count && count <= this.room)) throw new Error(`impossible count: ${count}, after ${this.count} and with room for ${this.room}`)
      this.count = count
      this.seed = by.dice[0]
      return
    } catch (fault) {
      this.#by.stop(fault)
    }
    byHand()
  }
  /** Changes a part of the pen while `make` runs. */
  #with(from, values, make) {
    const was = this.pen.slice()
    this.pen.set(values, from)
    make()
    this.pen.set(was)
  }
  /** The next random number, 0 to 1. */
  luck() {
    return hand.luck(this)
  }
  /** Moves everything that `make` builds to [x, y, z], rotates it about y (`turn`), x (`tip`) and z (`roll`), and scales it. Can be nested. */
  put([x, y, z], make, { turn = 0, tip = 0, roll = 0, size = 1 } = {}) {
    const a = Math.cos(turn), b = Math.sin(turn), c = Math.cos(tip), d = Math.sin(tip), e = Math.cos(roll), f = Math.sin(roll)
    const x0 = (a * e + b * d * f) * size, x1 = c * f * size, x2 = (a * d * f - b * e) * size
    const y0 = (b * d * e - a * f) * size, y1 = c * e * size, y2 = (b * f + a * d * e) * size
    const z0 = b * c * size, z1 = -d * size, z2 = a * c * size
    const { pen } = this, was = pen.slice()
    for (let r = 0; r < 12; r += 4) {
      const p = was[r], q = was[r + 1], s = was[r + 2]
      pen[r] = p * x0 + q * x1 + s * x2
      pen[r + 1] = p * y0 + q * y1 + s * y2
      pen[r + 2] = p * z0 + q * z1 + s * z2
      pen[r + 3] = p * x + q * y + s * z + was[r + 3]
    }
    make()
    pen.set(was)
  }
  /** Sets the material number for everything that `make` builds. It becomes the fourth byte of the color. 38 is a neon tube. */
  as(kind, make) {
    this.#with(16, [kind], make)
  }
  /** Sets the four numbers in `extra` for everything that `make` builds, for example how it moves. */
  moving(how, make) {
    this.#with(12, how, make)
  }
  /** For things that are only seen from across the pitch: boxes without back and underside, fewer sides on everything round. */
  far(make) {
    this.#with(18, [1], make)
  }
  /** For things that are small on the screen: `round` is the share of sides that stays, 0 to 1. */
  plain(round, make) {
    this.#with(19, [round], make)
  }
  /** A box: center, size and bevel. Beveled edges catch the light. */
  box(color, [x, y, z], [w, h, d], cut = 0) {
    this.pen.set([this.solid ? 1 : 0, x, y, z], 20)
    this.#make(132, (by, columns) => by.box(columns, color, x, y, z, w, h, d, cut), () => hand.box(this, this.pen, color, x, y, z, w, h, d, cut))
    this.pen[20] = 0
  }
  /** A tube along `path`, a list of [x, y, z]. `end`: its radius at the other end. */
  tube(color, path, r, sides = 6, end = r) {
    if (path.length * 3 > PATH || sides > SIDES) throw new RangeError(`at most ${PATH / 3} points and ${SIDES} sides`)
    this.#make(path.length * sides * 18, (by, columns) => by.tube(columns, color, path, r, sides, end), () => hand.tube(this, this.pen, color, path, r, sides, end))
  }
  /** A lathe shape: `profile` is a list of [radius, height], from the bottom up. `color`: one for everything, or a list with one per step. `oval` stretches it along z. */
  turned(color, profile, sides = 10, [x, y, z] = [0, 0, 0], oval = 1) {
    const colors = [color].flat()
    if (profile.length * 2 > PATH || sides > SIDES || colors.length > INKS) throw new RangeError(`at most ${PATH / 2} steps and ${SIDES} sides`)
    this.#make(profile.length * sides * 6, (by, columns) => by.turned(columns, colors, profile, sides, x, y, z, oval), () => hand.turned(this, this.pen, colors, profile, sides, x, y, z, oval))
  }
  /** An ellipsoid: center and three radii. */
  ball(color, at, [a, b, c], sides = 8, rows = 5) {
    const profile = Array.from({ length: rows + 1 }, (_, i) => [Math.sin((i / rows) * Math.PI) * a, -Math.cos((i / rows) * Math.PI) * b])
    this.put(at, () => this.turned(color, profile, sides, [0, 0, 0], c / a))
  }
  /** Everything built so far as a model for paste(). `wears` lists its colors. */
  body() {
    const { count } = this, of = new Map(), pick = new Uint16Array(count)
    this.dye.subarray(0, count).forEach((c, i) => {
      if (!of.has(c)) of.set(c, of.size)
      pick[i] = of.get(c)
    })
    if (of.size > INKS) throw new RangeError(`at most ${INKS} colors`)
    return { place: Float64Array.from(this.place.subarray(0, count * 3)), grain: this.grain.slice(0, count * 2), pick, wears: [...of.keys()] }
  }
  /** Adds a copy of a model. `wear` can change its colors and is called once for each of them: (red, green, blue, material) => [red, green, blue, material]. */
  paste(body, wear = (...as) => as) {
    const inks = new Uint32Array(body.wears.length)
    for (let i = 0; i < inks.length; i++) {
      const c = body.wears[i], [r, g, b, kind] = wear(c & 255, (c >> 8) & 255, (c >> 16) & 255, c >>> 24)
      inks[i] = hand.ink((r << 16) | (g << 8) | b, kind)
    }
    if (this.#lies) try {
      this.#by.body(body)
    } catch (fault) {
      this.#by.stop(fault)
    }
    this.#make(body.pick.length, (by, columns) => by.paste(columns, body, inks), () => hand.paste(this, this.pen, body, inks))
  }
  /** Computes smooth normals: all vertices at the same point share one. They are in `soft` until another shape is added. */
  soften() {
    const { count } = this, skin = this.#skin
    this.soft = undefined
    if (this.#lies) try {
      if (skin.at) this.#by.give(skin.at, skin.size)
      skin.at = 0
      skin.at = this.#by.take((skin.size = count * 12 + 16))
      this.#by.soften(this.#lies, count, skin.at)
      this.soft = new Float32Array(this.#by.memory, skin.at, count * 3)
      return
    } catch (fault) {
      this.#by.stop(fault)
    }
    this.soft = hand.soften(this.place.subarray(0, count * 3))
  }
  /** Typed arrays for the graphics card, without duplicate vertices and sorted into clusters, so that only the visible ones have to be drawn. The README lists them. */
  blocks({ bent = false } = {}) {
    if (this.#lies && this.count) try {
      return this.#by.blocks(this.#columns(), this.soft && this.#skin.at, bent)
    } catch (fault) {
      this.#by.stop(fault)
    }
    return hand.blocks(this, this.soft, bent)
  }
  /** Frees the memory. After that, this Craft can't be used anymore. */
  free() {
    if (!this.#lies) return
    this.#by.guests.delete(this)
    try {
      this.#by.give(this.#lies, this.room * CORNER)
      if (this.#skin.at) this.#by.give(this.#skin.at, this.#skin.size)
    } catch (fault) {
      this.#by.stop(fault)
    }
    this.#lies = this.#skin.at = this.count = this.room = 0
  }
}
