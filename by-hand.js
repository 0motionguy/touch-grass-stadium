/**
 * The stadium builder in plain JavaScript. It makes exactly the same numbers as main.blood. Adapted from the game's own TypeScript.
 *
 * It works where Blood can't run, takes over when Blood stops, and is what test.js compares Blood with.
 * So the two always have to match: the same steps in the same order, rounded once at the end.
 *
 * `to` holds the vertex columns with enough room in them: { place, grain, dye, bit, count, seed }, see builder.js. `pen` is the current state, 24 numbers:
 *
 *     0-11   a 3x4 matrix, row by row             18      1 for things that are only seen from across the pitch
 *     12-15  what goes into `bit`                 19      the share of sides that stays, below 1 for small things
 *     16     material number                      20-23   1 to wind every face away from a center, and that center
 *     17     age of a neon tube
 */
const { PI, abs, cos, floor, imul, max, min, round, sin, sqrt } = Math

/** Material number of a neon tube. Its UV holds its age instead: old tubes flicker. */
const TUBE = 38

// Random numbers and colors.

/** The next random number, 0 to 1. The seeds are fixed, so every player sees the same stadium. */
export function luck(to) {
  to.seed = (imul(to.seed, 1664525) + 1013904223) | 0
  return (to.seed >>> 0) / 4294967296
}
const tint = (v, f) => max(0, min(255, (v & 255) * f + 0.5)) | 0
/** Makes a color lighter or darker, with a little random variation. */
function shade(to, color, by, spread) {
  const f = 1 + by + (luck(to) * 2 - 1) * spread
  return (tint(color >> 16, f) << 16) | (tint(color >> 8, f) << 8) | tint(color, f)
}
/** 0xRRGGBB and a material number, packed as the bytes R, G, B, material. */
export const ink = (color, kind) => ((color >> 16) & 255) | (color & 0xff00) | ((color & 255) << 16) | (kind << 24)

// Vertices and triangles.

function corner(to, pen, dye, x, y, z, u, v) {
  const n = to.count++, p = n * 3, b = n * 4, { place, grain, bit } = to
  place[p] = pen[0] * x + pen[1] * y + pen[2] * z + pen[3]
  place[p + 1] = pen[4] * x + pen[5] * y + pen[6] * z + pen[7]
  place[p + 2] = pen[8] * x + pen[9] * y + pen[10] * z + pen[11]
  grain[n * 2] = u
  grain[n * 2 + 1] = v
  to.dye[n] = dye
  bit[b] = pen[12]
  bit[b + 1] = pen[13]
  bit[b + 2] = pen[14]
  bit[b + 3] = pen[15]
}
function face(to, pen, color, ax, ay, az, bx, by, bz, cx, cy, cz, au, av, bu, bv, cu, cv) {
  const dye = ink(color, pen[16])
  if (pen[16] === TUBE) au = av = bu = bv = cu = cv = pen[17]
  corner(to, pen, dye, ax, ay, az, au, av)
  if (pen[20]) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az
    const out = (uy * vz - uz * vy) * ((ax + bx + cx) / 3 - pen[21]) + (uz * vx - ux * vz) * ((ay + by + cy) / 3 - pen[22]) + (ux * vy - uy * vx) * ((az + bz + cz) / 3 - pen[23])
    if (out < 0) {
      corner(to, pen, dye, cx, cy, cz, cu, cv)
      corner(to, pen, dye, bx, by, bz, bu, bv)
      return
    }
  }
  corner(to, pen, dye, bx, by, bz, bu, bv)
  corner(to, pen, dye, cx, cy, cz, cu, cv)
}
/** A quad as two triangles, with UVs from 0 to 1. */
function four(to, pen, color, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
  face(to, pen, color, ax, ay, az, bx, by, bz, cx, cy, cz, 0, 0, 1, 0, 1, 1)
  face(to, pen, color, ax, ay, az, cx, cy, cz, dx, dy, dz, 0, 0, 1, 1, 0, 1)
}

// Boxes.

/** One side of a box. `u` and `v` run along the face, `n` is its normal. */
function side(to, pen, tone, x, y, z, ux, uy, uz, vx, vy, vz, nx, ny, nz, lu, lv, ln, e, start, long) {
  const p = lu - e, q = lv - e
  const x0 = x + ux * -1 * p, y0 = y + uy * -1 * p, z0 = z + uz * -1 * p, x1 = x + ux * p, y1 = y + uy * p, z1 = z + uz * p
  const ax = x0 + vx * -1 * q + nx * ln, ay = y0 + vy * -1 * q + ny * ln, az = z0 + vz * -1 * q + nz * ln
  const bx = x1 + vx * -1 * q + nx * ln, by = y1 + vy * -1 * q + ny * ln, bz = z1 + vz * -1 * q + nz * ln
  const cx = x1 + vx * q + nx * ln, cy = y1 + vy * q + ny * ln, cz = z1 + vz * q + nz * ln
  const dx = x0 + vx * q + nx * ln, dy = y0 + vy * q + ny * ln, dz = z0 + vz * q + nz * ln
  // The UVs are in meters, with u along the longest side of the box: that is the way the wood grain runs.
  if (lv * 2 === long) {
    const u0 = start - lv, u1 = start + lv
    face(to, pen, tone, ax, ay, az, bx, by, bz, cx, cy, cz, u0, -lu, u0, lu, u1, lu)
    face(to, pen, tone, ax, ay, az, cx, cy, cz, dx, dy, dz, u0, -lu, u1, lu, u1, -lu)
  } else {
    const u0 = start - lu, u1 = start + lu
    face(to, pen, tone, ax, ay, az, bx, by, bz, cx, cy, cz, u0, -lv, u1, -lv, u1, lv)
    face(to, pen, tone, ax, ay, az, cx, cy, cz, dx, dy, dz, u0, -lv, u1, lv, u0, lv)
  }
}
/** A box: center, size and bevel (`cut`). Beveled edges catch the light. At most 132 vertices. */
export function box(to, pen, color, x, y, z, w, h, d, cut) {
  const far = pen[18] !== 0, a = w / 2, b = h / 2, c = d / 2, e = far && cut < 0.04 ? 0 : min(cut, a * 0.6, b * 0.6, c * 0.6)
  const start = luck(to) * 40, long = max(w, h, d)
  for (let i = -1; i < 2; i += 2) {
    if (i > 0 || !far) side(to, pen, shade(to, color, 0, 0.025), x, y, z, 1, 0, 0, 0, 1, 0, 0, 0, i, a, b, c, e, start, long)
    side(to, pen, shade(to, color, -0.05, 0.025), x, y, z, 0, 0, 1, 0, 1, 0, i, 0, 0, c, b, a, e, start, long)
    if (i > 0 || !far) side(to, pen, shade(to, color, i > 0 ? 0.07 : -0.16, 0.025), x, y, z, 1, 0, 0, 0, 0, 1, 0, i, 0, a, c, b, e, start, long)
  }
  if (!e) return
  const rim = shade(to, color, 0.13, 0.025), low = shade(to, color, -0.1, 0.025)
  for (let i = -1; i < 2; i += 2) for (let j = -1; j < 2; j += 2) {
    const tone = i > 0 ? rim : low
    four(to, pen, tone, x - a + e, y + i * b, z + j * (c - e), x + a - e, y + i * b, z + j * (c - e), x + a - e, y + i * (b - e), z + j * c, x - a + e, y + i * (b - e), z + j * c)
    four(to, pen, tone, x + j * (a - e), y + i * b, z - c + e, x + j * (a - e), y + i * b, z + c - e, x + j * a, y + i * (b - e), z + c - e, x + j * a, y + i * (b - e), z - c + e)
    four(to, pen, rim, x + i * (a - e), y - b + e, z + j * c, x + i * (a - e), y + b - e, z + j * c, x + i * a, y + b - e, z + j * (c - e), x + i * a, y - b + e, z + j * (c - e))
    for (let s = -1; s < 2; s += 2) face(to, pen, tone, x + j * (a - e), y + i * b, z + s * (c - e), x + j * a, y + i * (b - e), z + s * (c - e), x + j * (a - e), y + i * (b - e), z + s * c, 0, 0, 0, 0, 0, 0)
  }
}

// Tubes and lathe shapes.

const between = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
const along = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const s = 1 / (sqrt(dot(a, a)) || 1)
  return [a[0] * s, a[1] * s, a[2] * s]
}
/** Cosines and sines around a circle, one pair more than it has sides. Blood gets these tables too, because its own sine could differ in the last bit. */
const rounds = []
export function roundOf(sides) {
  if (!rounds[sides]) {
    const turn = (rounds[sides] = new Float64Array(sides * 2 + 2))
    for (let k = 0; k <= sides; k++) {
      const u = (k / sides) * (PI * 2)
      turn[k * 2] = cos(u)
      turn[k * 2 + 1] = sin(u)
    }
  }
  return rounds[sides]
}
/** Fewer sides for things that are far away or small on the screen. */
function sidesOf(pen, sides, cap, least) {
  if (pen[18]) sides = min(sides, cap)
  return pen[19] < 1 ? max(least, round(sides * pen[19])) : sides
}
const rings = []
/** A tube along `path`, a list of [x, y, z]. `end`: its radius at the other end. */
export function tube(to, pen, color, path, r, wanted, end) {
  const sides = sidesOf(pen, wanted, r < 0.03 ? 3 : r < 0.08 ? 4 : 6, 4), last = path.length - 1
  // At a sharp bend, make two tubes that overlap a little.
  for (let i = 1; i < last; i++) {
    const here = path[i], come = unit(between(path[i - 1], here)), go = unit(between(here, path[i + 1]))
    if (dot(come, go) > 0.62) continue
    tube(to, pen, color, [...path.slice(0, i), along(here, come, r * 0.7)], r, sides, end)
    tube(to, pen, color, [along(here, go, -r * 0.7), ...path.slice(i + 1)], r, sides, end)
    return
  }
  const turn = roundOf(sides), one = sides * 3, q = rings
  let across
  for (let i = 0, m = 0; i <= last; i++) {
    const p = path[i], way = unit(between(path[max(0, i - 1)], path[min(last, i + 1)]))
    if (!i) {
      const c = cross([0, 1, 0], way)
      across = dot(c, c) < 0.01 ? [1, 0, 0] : unit(c)
    }
    across = unit(along(across, way, -dot(across, way)))
    const up = cross(way, across), radius = r + ((end - r) * i) / last
    for (let s = 0; s < sides; s++) {
      const c = turn[s * 2], d = turn[s * 2 + 1]
      q[m++] = p[0] + (across[0] * c + up[0] * d) * radius
      q[m++] = p[1] + (across[1] * c + up[1] * d) * radius
      q[m++] = p[2] + (across[2] * c + up[2] * d) * radius
    }
  }
  const tone = Array.from({ length: sides }, () => shade(to, color, 0, 0.05))
  for (let i = 1; i <= last; i++) for (let s = 0; s < sides; s++) {
    const c = i * one + s * 3, d = i * one + ((s + 1) % sides) * 3, a = c - one, b = d - one
    four(to, pen, tone[s], q[a], q[a + 1], q[a + 2], q[b], q[b + 1], q[b + 2], q[d], q[d + 1], q[d + 2], q[c], q[c + 1], q[c + 2])
  }
  const z = last * one
  for (let s = 2; s < sides; s++) {
    const a = s * 3, b = a - 3
    face(to, pen, tone[0], q[0], q[1], q[2], q[a], q[a + 1], q[a + 2], q[b], q[b + 1], q[b + 2], 0, 0, 0, 0, 0, 0)
    face(to, pen, tone[0], q[z], q[z + 1], q[z + 2], q[z + b], q[z + b + 1], q[z + b + 2], q[z + a], q[z + a + 1], q[z + a + 2], 0, 0, 0, 0, 0, 0)
  }
}
/** A lathe shape: `profile` is a list of [radius, height], from the bottom up. `colors`: one for everything, or one per step. */
export function turned(to, pen, colors, profile, wanted, x, y, z, oval) {
  const sides = sidesOf(pen, wanted, profile.every((p) => p[0] < 0.16) ? 5 : 9, 5), turn = roundOf(sides)
  for (let i = 1; i < profile.length; i++) {
    const [r0, h0] = profile[i - 1], [r1, h1] = profile[i], y0 = y + h0, y1 = y + h1, color = colors[min(i - 1, colors.length - 1)]
    for (let s = 0; s < sides; s++) {
      const tone = shade(to, color, 0, 0.04), c0 = turn[s * 2], s0 = turn[s * 2 + 1], c1 = turn[s * 2 + 2], s1 = turn[s * 2 + 3]
      const ax = x + c0 * r0, az = z + s0 * r0 * oval, dx = x + c1 * r1, dz = z + s1 * r1 * oval
      if (r1) face(to, pen, tone, ax, y0, az, x + c0 * r1, y1, z + s0 * r1 * oval, dx, y1, dz, 0, 0, 0, 0, 0, 0)
      if (r0) face(to, pen, tone, ax, y0, az, dx, y1, dz, x + c1 * r0, y0, z + s1 * r0 * oval, 0, 0, 0, 0, 0, 0)
    }
  }
}

// Spectators.

/** Copies a finished model (a person, a tree, a car) to a new place in new colors. `pick` has a color index per vertex, `inks` the colors. */
export function paste(to, pen, { place: body, grain, pick }, inks) {
  const many = pick.length, n = to.count, { place, dye, bit } = to
  const x0 = pen[0], x1 = pen[1], x2 = pen[2], x3 = pen[3], y0 = pen[4], y1 = pen[5], y2 = pen[6], y3 = pen[7], z0 = pen[8], z1 = pen[9], z2 = pen[10], z3 = pen[11]
  for (let i = 0, p = n * 3; i < many * 3; i += 3, p += 3) {
    const x = body[i], y = body[i + 1], z = body[i + 2]
    place[p] = x0 * x + x1 * y + x2 * z + x3
    place[p + 1] = y0 * x + y1 * y + y2 * z + y3
    place[p + 2] = z0 * x + z1 * y + z2 * z + z3
  }
  to.grain.set(grain, n * 2)
  for (let i = 0; i < many; i++) dye[n + i] = inks[pick[i]]
  const a = pen[12], b = pen[13], c = pen[14], d = pen[15]
  for (let i = n * 4; i < (n + many) * 4; i += 4) {
    bit[i] = a
    bit[i + 1] = b
    bit[i + 2] = c
    bit[i + 3] = d
  }
  to.count += many
}

// Smooth normals.

/** Finds vertices at the same point, on a grid of 1 / `fine` meters. `which`: the number of that point for every vertex. `count`: how many points there are. */
function meet(place, fine) {
  const n = place.length / 3, which = new Uint32Array(n), spots = new Int32Array(n * 3)
  let size = 256, count = 0
  while (size * 2 < n * 3) size *= 2
  // 0 is an empty slot, otherwise the number of the point plus one.
  const table = new Uint32Array(size)
  for (let i = 0; i < n; i++) {
    const a = floor(place[i * 3] * fine + 0.5), b = floor(place[i * 3 + 1] * fine + 0.5), c = floor(place[i * 3 + 2] * fine + 0.5)
    let at = (imul(imul(a, 73856093) ^ imul(b, 19349663) ^ imul(c, 83492791), 0x9e3779b1) >>> 8) & (size - 1)
    for (;; at = (at + 1) & (size - 1)) {
      const id = table[at]
      if (!id) {
        spots[count * 3] = a
        spots[count * 3 + 1] = b
        spots[count * 3 + 2] = c
        which[i] = count++
        table[at] = count
        break
      }
      const s = (id - 1) * 3
      if (spots[s] === a && spots[s + 1] === b && spots[s + 2] === c) {
        which[i] = id - 1
        break
      }
    }
  }
  return { which, count }
}
/** All vertices at the same point share one normal: the average of the faces around it, weighted by area. */
export function soften(place) {
  const { which, count } = meet(place, 1000), n = which.length, out = new Float32Array(n * 3), sum = new Float64Array(count * 3)
  for (let i = 0; i < place.length; i += 9) {
    const ax = place[i], ay = place[i + 1], az = place[i + 2]
    const bx = place[i + 3] - ax, by = place[i + 4] - ay, bz = place[i + 5] - az, cx = place[i + 6] - ax, cy = place[i + 7] - ay, cz = place[i + 8] - az
    const x = by * cz - bz * cy, y = bz * cx - bx * cz, z = bx * cy - by * cx
    for (let v = 0; v < 3; v++) {
      const p = which[i / 3 + v] * 3
      sum[p] += x
      sum[p + 1] += y
      sum[p + 2] += z
    }
  }
  // Normalized once per point, not once per vertex: about five vertices share a point.
  for (let p = 0; p < sum.length; p += 3) {
    const x = sum[p], y = sum[p + 1], z = sum[p + 2], long = sqrt(x * x + y * y + z * z) || 1
    sum[p] = x / long
    sum[p + 1] = y / long
    sum[p + 2] = z / long
  }
  for (let i = 0; i < n; i++) {
    const p = which[i] * 3
    out[i * 3] = sum[p]
    out[i * 3 + 1] = sum[p + 1]
    out[i * 3 + 2] = sum[p + 2]
  }
  return out
}
/** For things with a drawn outline. `soft`: the average of all faces around a point, for the outline. `normal`: only of those at a shallow angle to the vertex's own face, for the shading. */
export function rim(place) {
  const { which, count } = meet(place, 2000), corners = which.length, faces = corners / 3, ways = new Float32Array(faces * 3)
  for (let f = 0; f < faces; f++) {
    const p = f * 9, ax = place[p], ay = place[p + 1], az = place[p + 2]
    const bx = place[p + 3] - ax, by = place[p + 4] - ay, bz = place[p + 5] - az, cx = place[p + 6] - ax, cy = place[p + 7] - ay, cz = place[p + 8] - az
    const x = by * cz - bz * cy, y = bz * cx - bx * cz, z = bx * cy - by * cx, s = 1 / (sqrt(x * x + y * y + z * z) || 1)
    ways[f * 3] = x * s
    ways[f * 3 + 1] = y * s
    ways[f * 3 + 2] = z * s
  }
  // The faces around every point, one list after the other: point p has starts[p] to starts[p + 1].
  const starts = new Uint32Array(count + 1), near = new Uint32Array(corners)
  for (const p of which) starts[p + 1]++
  for (let p = 0; p < count; p++) starts[p + 1] += starts[p]
  const next = starts.slice()
  for (let i = 0; i < corners; i++) near[next[which[i]]++] = floor(i / 3)
  const soft = new Float32Array(corners * 3), normal = new Float32Array(corners * 3)
  for (let i = 0; i < corners; i++) {
    const own = floor(i / 3) * 3, ax = ways[own], ay = ways[own + 1], az = ways[own + 2]
    let bx = 0, by = 0, bz = 0, dx = 0, dy = 0, dz = 0
    for (let j = starts[which[i]]; j < starts[which[i] + 1]; j++) {
      const f = near[j] * 3, x = ways[f], y = ways[f + 1], z = ways[f + 2]
      bx += x
      by += y
      bz += z
      if (x * ax + y * ay + z * az > 0.62) dx += x, dy += y, dz += z
    }
    const long = bx * bx + by * by + bz * bz, all = 1 / sqrt(long), some = 1 / (sqrt(dx * dx + dy * dy + dz * dz) || 1), flat = !(long > 1e-6)
    soft[i * 3] = flat ? ax : bx * all
    soft[i * 3 + 1] = flat ? ay : by * all
    soft[i * 3 + 2] = flat ? az : bz * all
    normal[i * 3] = dx * some
    normal[i * 3 + 1] = dy * some
    normal[i * 3 + 2] = dz * some
  }
  return { soft, normal }
}

// The wet street, the lawn and the blades of grass.

const ease = (d) => d * d * (3 - 2 * d)
/** Value noise at any point. `field`: 65,536 random numbers, a lattice of 256 by 256 that repeats. */
function noise(field, x, y) {
  const u = floor(x), v = floor(y), i = u + (v << 8), dx = ease(x - u), dy = ease(y - v)
  return (field[i & 65535] * (1 - dx) + field[(i + 1) & 65535] * dx) * (1 - dy) + (field[(i + 256) & 65535] * (1 - dx) + field[(i + 257) & 65535] * dx) * dy
}
/** Fills `out` with random numbers. */
export function throws(dice, out) {
  for (let i = 0; i < out.length; i++) out[i] = luck(dice)
  return out
}
/** Three layers of value noise at different scales: their steps per pixel along x and along y. */
const ALONG = [0.014, 0.047, 0.004], DOWN = [0.019, 0.068, 0.006]
/** An image of `wide` by `high` pixels: red, green, blue, and how wet it is as alpha. */
export function street(dice, wide, high) {
  const field = throws(dice, new Float32Array(65536)), out = new Uint8ClampedArray(wide * high * 4)
  // The same in every row, so it is computed once: for each layer the lattice point to the left of a pixel, and the eased distance from it.
  const [[wa, pa], [wb, pb], [wc, pc]] = ALONG.map((step) => {
    const whole = new Int32Array(wide), part = new Float64Array(wide)
    for (let i = 0; i < wide; i++) {
      whole[i] = floor(i * step)
      part[i] = ease(i * step - whole[i])
    }
    return [whole, part]
  })
  // Where one of the layers reaches its next lattice point. All pixels in between lie between the same twelve.
  const turns = [0]
  for (let i = 1; i < wide; i++) if (wa[i] !== wa[i - 1] || wb[i] !== wb[i - 1] || wc[i] !== wc[i - 1]) turns.push(i)
  turns.push(wide)
  let seed = dice.seed
  for (let j = 0, p = 0; j < high; j++) {
    const ya = j * DOWN[0], yb = j * DOWN[1], yc = j * DOWN[2], va = floor(ya), vb = floor(yb), vc = floor(yc), da = ease(ya - va), db = ease(yb - vb), dc = ease(yc - vc)
    for (let t = 1; t < turns.length; t++) {
      const from = turns[t - 1], to = turns[t], ia = wa[from] + (va << 8), ib = wb[from] + (vb << 8), ic = wc[from] + (vc << 8)
      const a0 = field[ia & 65535], a1 = field[(ia + 1) & 65535], a2 = field[(ia + 256) & 65535], a3 = field[(ia + 257) & 65535]
      const b0 = field[ib & 65535], b1 = field[(ib + 1) & 65535], b2 = field[(ib + 256) & 65535], b3 = field[(ib + 257) & 65535]
      const c0 = field[ic & 65535], c1 = field[(ic + 1) & 65535], c2 = field[(ic + 256) & 65535], c3 = field[(ic + 257) & 65535]
      for (let i = from; i < to; i++, p += 4) {
        const x = pa[i], y = pb[i], z = pc[i]
        const a = (a0 * (1 - x) + a1 * x) * (1 - da) + (a2 * (1 - x) + a3 * x) * da
        const b = (b0 * (1 - y) + b1 * y) * (1 - db) + (b2 * (1 - y) + b3 * y) * db
        const c = (c0 * (1 - z) + c1 * z) * (1 - dc) + (c2 * (1 - z) + c3 * z) * dc
        // luck(), without the detour through an object.
        seed = (imul(seed, 1664525) + 1013904223) | 0
        const light = 28 + ((seed >>> 0) / 4294967296) * 23 + 13 * b + 4 * c
        out[p] = light * 0.63
        out[p + 1] = light * 0.84
        out[p + 2] = light * 1.36
        out[p + 3] = 170 * a + 126 * b + 310 * c - 135
      }
    }
  }
  dice.seed = seed
  return out
}
/** The size of the lawn in pixels. */
export const LAWN = { wide: 2400, high: 1600 }
/** The lawn. `tile`: a grass texture, 400 by 400. `masks`: 600 by 400, its first three bytes per pixel say how dark, how dense and how rough the grass is there.
 *  main.blood computes it in f32, four pixels at a time, so every step is rounded to f32 here too. `out` then rounds to whole numbers by itself, a half to the even one, as main.blood does. */
export function lawn(tile, masks) {
  const { wide, high } = LAWN, out = new Uint8ClampedArray(wide * high * 4), f = Math.fround
  const [k32, k23, k7, k66, k62, k042] = [32, 23, 7, 0.66, 0.62, 0.042].map((v) => f(f(v) / 255)), [r0, g0, b0] = [1.06, 1.32, 0.42].map(f)
  // The brightness of the texture. Each row holds a row of the texture, followed by its mirror image.
  const turf = new Float32Array(400 * 800)
  for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) {
    const p = (y * 400 + x) * 4
    turf[y * 800 + x] = turf[(y + 1) * 800 - 1 - x] = tile[p + 1] * 0.48 + tile[p] * 0.27
  }
  // The mask is interpolated vertically once per row, then horizontally for the four pixels around each of its own: two on its left, two on its right.
  const [D, T, R] = [0, 1, 2].map(() => new Float32Array(602)), left = [0.375, 0.125, 0, 0], right = [0, 0, 0.125, 0.375]
  for (let y = 0, p = 0; y < high; y++) {
    const eighths = y * 2 + 5, row = eighths >> 3, part = (eighths & 7) / 8, upper = max(row - 1, 0) * 600, lower = min(row, 399) * 600, r = y % 800, own = (r < 400 ? r : 799 - r) * 800
    for (let k = 0; k < 602; k++) {
      const x = min(max(k - 1, 0), 599), a = (upper + x) * 4, b = (lower + x) * 4
      D[k] = masks[a] + (masks[b] - masks[a]) * part
      T[k] = masks[a + 1] + (masks[b + 1] - masks[a + 1]) * part
      R[k] = masks[a + 2] + (masks[b + 2] - masks[a + 2]) * part
    }
    for (let j = 0, t = own; j < 600; j++, t = j % 200 ? t : own) {
      const d = D[j + 1], d0 = D[j] - d, d1 = D[j + 2] - d, h = T[j + 1], h0 = T[j] - h, h1 = T[j + 2] - h, o = R[j + 1], o0 = R[j] - o, o1 = R[j + 2] - o
      for (let n = 0; n < 4; n++, p += 4, t++) {
        const dark = d + d0 * left[n] + d1 * right[n], thick = h + h0 * left[n] + h1 * right[n], rough = o + o0 * left[n] + o1 * right[n], light = f(f(turf[t] + f(thick * k32)) + f(rough * k23))
        out[p] = f(f(light * f(r0 - f(dark * k66))) + f(thick * k7))
        out[p + 1] = f(f(light * f(g0 - f(dark * k62))) + 15)
        out[p + 2] = f(f(light * f(b0 + f(dark * k042))) + 19)
        out[p + 3] = 255
      }
    }
  }
  return out
}
/** Tufts of grass: four blades each, one triangle per blade. */
export function blades(dice, field, tufts) {
  const place = new Float32Array(tufts * 36), tint = new Float32Array(tufts * 36), uv = new Float32Array(tufts * 24)
  let n = 0
  const put = (x, y, z, t) => {
    place[n * 3] = x
    place[n * 3 + 1] = y
    place[n * 3 + 2] = z
    tint[n * 3] = tint[n * 3 + 1] = t
    tint[n * 3 + 2] = min(1.32, t)
    uv[n * 2] = 0.5 + x / 48
    uv[n * 2 + 1] = 0.5 - z / 32
    n++
  }
  for (let i = 0; i < tufts; i++) {
    const x = luck(dice) * 41 - 20.5, z = luck(dice) * 23.8 - 12.4, tall = abs(z) > 9.45 || abs(x) > 16, h = noise(field, x * 0.79, z * 0.85)
    const height = tall ? 0.114 + 0.32 * h : 0.048 + h * h * 0.104, lean = (noise(field, x * 0.31, z * 0.59) - 0.4) * height * 1.75
    for (let j = 0; j < 4; j++) {
      const a = x + luck(dice) * 0.12, b = z + luck(dice) * 0.08, w = 0.008 + luck(dice) * 0.024, t = 0.66 + luck(dice) * 0.67
      put(a - w, -0.002, b, 0.65 * t)
      put(a + w, -0.002, b, 0.77 * t)
      const tip = a + lean + (luck(dice) - 0.5) * height
      put(tip, height * (luck(dice) * 0.74 + 0.64), b + 0.023, t * 1.73)
    }
  }
  return { place, tint, uv }
}

// Sorting into clusters, so that the game only draws what the camera can see.

/**
 * Removes duplicate vertices within a run of triangles and groups nearby runs into clusters. `clusters` has eight numbers for each of them: its start and
 * end in `indices`, then the lowest and the highest point of its bounding box. `moving`: the first cluster always has to be drawn, it holds everything
 * that moves and everything very large. `bent`: the ground curves down on all sides, as on the Moon.
 */
export function blocks({ place, grain, dye, bit, count }, soft, bent) {
  const words = (it, many) => new Uint32Array(it.buffer, it.byteOffset, many), p = words(place, count * 3), g = words(grain, count * 2), b = words(bit, count * 4), s = soft && words(soft, count * 3)
  // Runs of up to 128 triangles. A jump of more than 9 meters starts a new run too, as from the end of one row of seats to the start of the next.
  const runs = [0]
  for (let i = 3, from = 0; i < count; i += 3)
    if (i - from >= 384 || abs(place[i * 3] - place[from * 3]) + abs(place[i * 3 + 2] - place[from * 3 + 2]) > 9) runs.push((from = i))
  runs.push(count)
  const many = runs.length - 1, boxes = new Float64Array(many * 6), roaming = [], still = []
  // For every vertex the first identical one in its run, and a hash table to find it.
  const first = new Uint32Array(count), table = new Int32Array(1024)
  let kept = 0
  for (let r = 0; r < many; r++) {
    table.fill(-1)
    let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity, roams = false
    for (let i = runs[r]; i < runs[r + 1]; i++) {
      const i3 = i * 3, i4 = i * 4, x = place[i3], z = place[i3 + 2], how = bit[i4 + 3], kind = dye[i] >>> 24
      let y = place[i3 + 1]
      if (bent) {
        const out = sqrt(x * 0.8 * (x * 0.8) + z * z) - 17
        if (out > 0) y -= out * out * 0.0125
      }
      if (x < ax) ax = x
      if (x > bx) bx = x
      if (y < ay) ay = y
      if (y > by) by = y
      if (z < az) az = z
      if (z > bz) bz = z
      if ((how !== 1 && how < 22.5) || kind === 34 || kind === 35) roams = true
      let slot = (imul(imul(imul(p[i3], 0x9e3779b1) ^ p[i3 + 1], 0x85ebca6b) ^ p[i3 + 2], 0xc2b2ae35) ^ dye[i]) >>> 22
      for (;; slot = (slot + 1) & 1023) {
        const j = table[slot]
        if (j < 0) {
          table[slot] = first[i] = i
          kept++
          break
        }
        if (p[j * 3] === p[i3] && p[j * 3 + 1] === p[i3 + 1] && p[j * 3 + 2] === p[i3 + 2] && dye[j] === dye[i] && g[j * 2] === g[i * 2] && g[j * 2 + 1] === g[i * 2 + 1]
          && b[j * 4] === b[i4] && b[j * 4 + 1] === b[i4 + 1] && b[j * 4 + 2] === b[i4 + 2] && b[j * 4 + 3] === b[i4 + 3]) {
          first[i] = j
          break
        }
      }
    }
    boxes.set([ax, ay, az, bx, by, bz], r * 6)
    // Things larger than a stand are almost always visible, and would only blow up the bounding box of their cluster.
    ;(roams || sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay) + (bz - az) * (bz - az)) > 14 ? roaming : still).push(r)
  }
  // Splits the list in half along its longest axis until a cluster has at most sixteen runs.
  const groups = roaming.length ? [roaming] : []
  const split = (list) => {
    if (list.length <= 16) return void (list.length && groups.push(list.sort((a, b) => a - b)))
    const middle = (r, axis) => boxes[r * 6 + axis] + boxes[r * 6 + 3 + axis]
    let axis = 0, widest = -1
    for (let n = 0; n < 3; n++) {
      let low = Infinity, high = -Infinity
      for (const r of list) low = min(low, middle(r, n)), high = max(high, middle(r, n))
      if (high - low > widest) widest = high - low, axis = n
    }
    list.sort((a, b) => middle(a, axis) - middle(b, axis))
    split(list.slice(0, list.length >> 1))
    split(list.slice(list.length >> 1))
  }
  split(still)
  const P = new Uint32Array(kept * 3), G = new Uint32Array(kept * 2), D = new Uint32Array(kept), B = new Uint32Array(kept * 4), S = s && new Uint32Array(kept * 3)
  const steps = new (kept > 65535 ? Uint32Array : Uint16Array)(count), moved = new Uint32Array(count), lines = new Float64Array(groups.length * 8)
  let n = 0, k = 0
  groups.forEach((group, line) => {
    const box = [k, 0, Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (const r of group) {
      for (let a = 0; a < 3; a++) {
        box[a + 2] = min(box[a + 2], boxes[r * 6 + a])
        box[a + 5] = max(box[a + 5], boxes[r * 6 + 3 + a])
      }
      for (let i = runs[r]; i < runs[r + 1]; i++) {
        if (first[i] === i) {
          const i3 = i * 3, n3 = n * 3, i4 = i * 4, n4 = n * 4
          P[n3] = p[i3]
          P[n3 + 1] = p[i3 + 1]
          P[n3 + 2] = p[i3 + 2]
          G[n * 2] = g[i * 2]
          G[n * 2 + 1] = g[i * 2 + 1]
          D[n] = dye[i]
          B[n4] = b[i4]
          B[n4 + 1] = b[i4 + 1]
          B[n4 + 2] = b[i4 + 2]
          B[n4 + 3] = b[i4 + 3]
          if (S) {
            S[n3] = s[i3]
            S[n3 + 1] = s[i3 + 1]
            S[n3 + 2] = s[i3 + 2]
          }
          moved[i] = n++
        }
        steps[k++] = moved[first[i]]
      }
    }
    box[1] = k
    lines.set(box, line * 8)
  })
  const floats = (it) => it && new Float32Array(it.buffer)
  return { positions: floats(P), uvs: floats(G), colors: new Uint8Array(D.buffer), extra: floats(B), normals: floats(S), indices: steps, clusters: lines, moving: roaming.length > 0 }
}
