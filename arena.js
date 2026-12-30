// The plan of a small stadium. The Craft that it gets decides who builds it: Blood or JavaScript.
import { Craft } from './builder.js'

const STEEL = 0x9aa4b2, CONCRETE = 0x59606b, WOOD = 0xb98050, SKIN = 0xe0a878, RED = 0xd94a3a, WHITE = 0xffffff
/** Material number of everything that glows. */
const NEON = 38
const SHIRTS = [RED, 0x3a6fd9, 0xf2c230, 0xf4f4f4, 0x34a36b]
/** B, L, O and D as paths for neon tubes, on a grid of 4 by 6. */
const LETTERS = {
  B: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
  L: [[[0, 6], [0, 0], [4, 0]]],
  O: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]],
  D: [[[0, 0], [0, 6], [2, 6], [4, 4], [4, 2], [2, 0], [0, 0]]],
}
const { PI, cos, sin, floor } = Math

/** A spectator, modeled once: arms up, red shirt. Sits at the origin and looks along z. */
function fan() {
  const k = new Craft()
  k.turned(RED, [[0.15, 0], [0.2, 0.26], [0.11, 0.48], [0, 0.5]], 6, [0, 0.42, 0], 0.7)
  k.ball(SKIN, [0, 1.07, 0.02], [0.13, 0.16, 0.14], 6, 4)
  for (const s of [-1, 1]) {
    k.tube(0x2b3350, [[s * 0.08, 0.46, 0], [s * 0.1, 0.46, 0.36], [s * 0.1, 0, 0.4]], 0.075, 4)
    k.tube(SKIN, [[s * 0.17, 0.84, 0], [s * 0.33, 0.98, 0.1], [s * 0.3, 1.32, 0.14]], 0.045, 4)
  }
  return k.body()
}
/** Swaps the red shirt for another color. */
const wearing = (shirt) => (r, g, b, kind) => (r > 200 && g < 100 ? [shirt >> 16, (shirt >> 8) & 255, shirt & 255, kind] : [r, g, b, kind])

/** Rows of benches with people on them. The front is at z = 0, and it rises towards the back. */
function stand(k, wide, rows, people) {
  for (let r = 0; r < rows; r++) {
    const y = 0.35 + r * 0.5, z = -0.45 - r * 0.85
    k.box(CONCRETE, [0, y / 2, z - 0.1], [wide, y, 0.84], 0.03)
    k.box(WOOD, [0, y + 0.4, z - 0.2], [wide - 0.3, 0.07, 0.34], 0.02)
    for (let x = -wide / 2 + 0.5; x < wide / 2 - 0.4; x += 0.62) {
      // Some seats stay empty.
      if (k.luck() < 0.12) continue
      const shirt = SHIRTS[floor(k.luck() * SHIRTS.length)], place = [x + k.luck() * 0.12, y, z - 0.2], turn = k.luck() * 0.5 - 0.25, size = 0.92 + k.luck() * 0.16
      k.put(place, () => k.paste(people, wearing(shirt)), { turn, size })
    }
  }
}
/** A roof for a stand, on seven posts with a truss each. */
function roof(k, wide, rows) {
  const back = -rows * 0.85 - 0.3, front = 0.6, low = rows * 0.5 + 3.4, rise = 0.7
  /** A point below the roof: `u` goes from 0 at the back to 1 at the front, `down` is the distance in meters. */
  const under = (x, u, down) => [x, low + rise * u - down, back + (front - back) * u]
  for (let i = 0; i <= 6; i++) {
    const x = (i / 6 - 0.5) * wide
    k.tube(STEEL, [[x, 0, back], under(x, 0, 0), under(x, 1, 0)], 0.1, 6, 0.06)
    for (let n = 0; n < 5; n++) k.tube(STEEL, [under(x, n / 5, 0), under(x, (n + 0.5) / 5, 0.45), under(x, (n + 1) / 5, 0)], 0.035, 4)
  }
  k.put([0, low + rise / 2 + 0.2, (back + front) / 2], () => k.box(0xc9d2dc, [0, 0, 0], [wide + 0.8, 0.12, front - back + 0.8], 0.04), { tip: -Math.atan2(rise, front - back) })
}
function goal(k) {
  k.tube(WHITE, [[0, 0, -1.9], [0, 2.3, -1.9], [0, 2.3, 1.9], [0, 0, 1.9]], 0.07, 8)
  for (let z = -1.9; z < 2; z += 0.38) k.tube(WHITE, [[0, 2.3, z], [1.1, 2.1, z], [1.5, 0, z]], 0.014, 3)
  for (const [x, y] of [[1.16, 1.8], [1.26, 1.3], [1.35, 0.8], [1.44, 0.3]]) k.tube(WHITE, [[x, y, -1.9], [x, y, 1.9]], 0.014, 3)
}
function floodlight(k) {
  k.tube(STEEL, [[0, 0, 0], [0, 13, 0]], 0.24, 8, 0.12)
  k.box(0x2a2f3a, [0, 13.6, 0.1], [2.6, 1.7, 0.18], 0.04)
  k.as(NEON, () => {
    for (let i = 0; i < 12; i++) k.put([(i % 4) * 0.6 - 0.9, 13.1 + floor(i / 4) * 0.5, 0.2], () => k.turned(0xfff2c0, [[0.05, 0], [0.22, 0.12], [0.2, 0.16], [0, 0.16]], 8), { tip: PI / 2 })
  })
}
function pitch(k) {
  k.box(0x2e7d32, [0, -0.15, 0], [30, 0.3, 19], 0.08)
  const line = (x, z, long, deep) => k.box(WHITE, [x, 0.02, z], [long, 0.05, deep])
  for (const x of [-13, 0, 13]) line(x, 0, 0.1, 17)
  for (const z of [-8.5, 8.5]) line(0, z, 26.1, 0.1)
  for (const s of [-1, 1]) {
    line(s * 9.6, 0, 0.1, 9)
    for (const z of [-4.5, 4.5]) line(s * 11.3, z, 3.4, 0.1)
    k.box(0x7b3ff2, [0, 0.35, s * 9.1], [28, 0.7, 0.16], 0.03)
    k.put([s * 13, 0, 0], () => goal(k), { turn: s < 0 ? PI : 0 })
  }
  k.tube(WHITE, Array.from({ length: 37 }, (_, i) => [cos((i / 18) * PI) * 2.8, 0.02, sin((i / 18) * PI) * 2.8]), 0.05, 4)
}

/** The whole stadium: about 600 people, two goals, four floodlights, and BLOOD in neon on the roof of the main stand. */
export function arena(k) {
  const people = fan()
  pitch(k)
  k.put([0, 0, -10.2], () => { stand(k, 24, 9, people); roof(k, 24, 9) })
  k.put([0, 0, 10.2], () => stand(k, 24, 4, people), { turn: PI })
  for (const s of [-1, 1]) {
    k.put([s * 15.8, 0, 0], () => { stand(k, 13, 5, people); roof(k, 13, 5) }, { turn: (s * -PI) / 2 })
    for (const t of [-1, 1]) k.put([s * 17, 0, t * 12], () => floodlight(k), { turn: s * (s * t > 0 ? -2.4 : -0.7) })
  }
  k.put([-7.4, 9.6, -13.6], () => [...'BLOOD'].forEach((letter, i) => k.put([i * 3.1, 0, 0], () => {
    k.tube(STEEL, [[1.1, -1.3, 0], [1.1, 0, 0]], 0.06)
    k.as(NEON, () => { for (const bend of LETTERS[letter]) k.tube(0xff2d55, bend.map(([x, y]) => [x * 0.55, y * 0.55, 0]), 0.13, 8) })
  })))
}
