<a href="https://play.pnl.meme"><img src="docs/touch-grass.webp" width="100%" alt="A flying kick sends a penguin with a green mohawk head over heels. Then the stadium and the city around it sink out of an evening sky and rise again under a red edge, while the match goes on."></a>

# Touch Grass: stadiums built by Blood

**4v4 football where everybody gets tackled. Free, in your browser.**

Pass, shoot and tackle with a keyboard, a gamepad or your thumbs. You don't need a wallet or a coin, and there is nothing to install. Solana, Phantom, Jupiter and Pump.fun have their signs around the pitch.

### [▶ Play Touch Grass](https://play.pnl.meme)

Most of each stadium isn't downloaded. Your own device builds it before the match starts, and [Blood](https://github.com/anomalyco/blood) makes most of the triangles. This repository is that Blood code, with tests that you can run yourself.

In the film, everything that Blood builds comes up under the red edge. Whatever keeps floating in the empty sky is made by JavaScript. The real build is faster than the film: a laptop needs half a second for this stadium.

## What Blood builds

<p><img src="docs/hong-kong.jpg" width="100%" alt="Hong Kong: a robot in blue is knocked off his feet in a wet street at night, between houses full of neon signs"></p>

**Hong Kong, 431,000 triangles from Blood.** 486 neon tubes light up the street, and none of the signs is financial advice. Blood also paints the wet asphalt, pixel by pixel. 180 people came to watch, and most of them dance in the rain.

<p><img src="docs/clover-hill.jpg" width="100%" alt="Clover Hill: two teams fight for the ball on a sunny meadow with flowers, trees and an old town behind it"></p>

**Clover Hill, 407,000 triangles from Blood.** 156,000 of them are blades of grass, each with its own height, lean and color. Go on, touch it.

<p><img src="docs/the-moon.jpg" width="100%" alt="The Moon: a brawl on a striped pitch among craters, with the earth in a black sky"></p>

**The Moon, 205,000 triangles from Blood.** The ground curves away on all sides. Blood sorts everything along that curve, so the game only draws what the camera can see. 93 people made it, as promised.

[`main.blood`](main.blood) has about 1,100 lines and compiles to 65 kB of WebAssembly, 20 kB with Brotli. It makes boxes, tubes and lathe shapes, puts spectators into their seats, computes smooth normals, paints the street and the lawn, and sorts the result into clusters for the graphics card.

A spectator is modeled once and then copied into the stands, each time in a new place and in new colors. One function moves the body, the other one dresses it:

```rust
@overflow(wrap)
priv fn put_down(mut to: [f32], k: Pen, body: [f64]) {
    let i: u64 = 0
    while i + 3 <= body.len() {
        let x = body[i]
        let y = body[i + 1]
        let z = body[i + 2]
        to[i] = (k.x0 * x + k.x1 * y + k.x2 * z + k.x3).to_f32()
        to[i + 1] = (k.y0 * x + k.y1 * y + k.y2 * z + k.y3).to_f32()
        to[i + 2] = (k.z0 * x + k.z1 * y + k.z2 * z + k.z3).to_f32()
        i += 3
    }
}

priv fn dress(mut to: [u32], pick: [u16], inks: [u32]) {
    for i in 0..pick.len() { to[i] = inks[pick[i].to_u64()] }
}
```

The match, the players, the shaders, the rendering and the plans of the game's eight stadiums are TypeScript and three.js. They are not in this repository.

## Stadiums go up in a third less time on a phone

| Stadium | Before (ms) | With Blood (ms) | Saved |
|---|--:|--:|--:|
| Hong Kong | 2,276 | **1,489** | 35% |
| Clover Hill | 2,375 | **1,645** | 31% |

That is the first build of a whole stadium after a page load, in Chrome on a Galaxy S22 Ultra, as the median of five alternating runs. "Before" is the game's old builder in JavaScript. JavaScript still does the rest of each stadium. The lawn of Clover Hill moved to Blood after these runs, so its saving isn't in the table yet. In the game itself, the stadium on a returning player's home screen appears 0.6 seconds sooner on that phone.

**How much of that is Blood, and how much is the new algorithm?** We also wrote the new algorithm in JavaScript, step for step ([`by-hand.js`](by-hand.js)). On a laptop with a Core i9-14900HX, that version took 7% less CPU time in Hong Kong and 16% less on Clover Hill. Blood took 30% and 35% less.

The ranges, the other browsers and all eight stadiums are in [docs/measurements.md](docs/measurements.md).

## Try it

You need Node 22 or newer. There is nothing to install.

```sh
git clone https://github.com/0motionguy/touch-grass-stadium
cd touch-grass-stadium
node demo.js        # prints an address, open it in your browser
node example.js     # builds the same stadium with JavaScript and with Blood, timed
node --test         # checks that both always build the same thing
```

This is what `node demo.js` shows. You can turn it with your mouse or your finger. The page loads three.js from jsDelivr:

<a href="arena.stl"><img src="docs/arena.jpg" width="100%" alt="The small stadium from demo.js at night: three stands with roofs, about 600 people with their arms up, two goals, four floodlights, and BLOOD in red neon on the roof"></a>

[`arena.js`](arena.js) describes this stadium. GitHub can also [show it in 3D](arena.stl), without colors.

And this is what `node example.js` says on the same laptop as above:

```
113,104 triangles    first build   later ones
JavaScript              149.3 ms       75.7 ms
Blood                   107.0 ms       50.9 ms
the same to the last bit: yes
```

## Use it in your own page

`builder.js`, `by-hand.js` and `stadium.wasm` work in any three.js page. [docs/use-it.md](docs/use-it.md) has a sample to copy and a list of the arrays you get.

## Blood is young, so the game never depends on it

Blood calls itself early pre-alpha. Four rules keep the game running whatever happens:

1. **It can't reach anything.** The module has no capabilities and no imports: no page, no files, no network, no clock. The loader refuses a module that imports anything.
2. **It can't run forever or fill up the memory.** A counter in the module charges every loop and every long function. A call may spend 400 million units, and the module may use 128 MB. No call in the eight stadiums needs more than 51 million, and no stadium more than 36 MB. [`tools/harden-wasm.mjs`](tools/harden-wasm.mjs) adds the counter.
3. **Its answers have to be possible.** Addresses, counts, indices and clusters are checked before anything uses them.
4. **JavaScript takes over.** If Blood stops or gives an impossible answer, JavaScript rebuilds the shape that was interrupted and carries on from there. The result is identical (only the lawn's colors can differ, by 1 of 255), and Blood isn't used again during that visit.

Rule 4 only works because both versions produce the same bytes for every shape. [`test.js`](test.js) checks that with random buildings, forced stops, too little memory, and a module that lies about its results. `CASES=1000 node --test` runs a thousand random buildings instead of forty (in PowerShell: `$env:CASES=1000; node --test`).

## What we learned

- **Short functions help. A better loop helps more.** Chrome starts with baseline code and only switches to the optimized version with the next call. In our first version of the wet asphalt, one function call per row instead of one long loop brought it from 207 to 169 ms. Then we handled two pixels at a time and looked up the noise once per cell instead of once per pixel. Now it takes 22 ms.
- **Build where you sort.** The stands are built in Blood's memory from the start, and calls only pass offsets. There is no big copy before the sorting.
- **Don't read big images back.** The lawn used to be put together on a canvas, and JavaScript read its 3.8 million pixels back, twice. Now Blood gets a small grass texture and a small shadow mask, and mirrors and enlarges them itself. That saves about 150 ms of CPU time on the laptop, and every browser paints the same lawn.
- **Take sines and cosines from JavaScript.** Blood's own could differ in the last bit, and then the two versions would no longer match.
- **Measure every browser, and measure again.** Our first Firefox test was slower with Blood, but that Firefox was a year old. Firefox 162 saves 23% in both stadiums. Safari's engine saves 36% in Hong Kong and 27% on Clover Hill.

## Build it

[`package.blood`](package.blood) pins Blood 0.0.26. On macOS and Linux, any [installed Blood](https://github.com/anomalyco/blood#get-started) offers to download that version. On Windows, run Blood's installer with `-Version 0.0.26`. You also need Clang with `wasm-ld`. Clang 19.1.5 and 19.1.7 both give the same bytes.

```sh
blood test              # the tests inside main.blood
node tools/build.js     # compiles it, adds the limits and compares the result with stadium.wasm
```

[`stadium.wasm`](stadium.wasm) is the file the game serves. This is its SHA-256:

```
aac3a7a2a22a373f1c10eee81d1c2d3a4b414a6322343c56efd770ca6bccdd12
```

[`builder.js`](builder.js) and [`by-hand.js`](by-hand.js) are adapted from the game's own TypeScript.

## License

The code is [MIT](LICENSE). What comes from others is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The film and the pictures show the game and are not under the MIT license. The figures and logos in them belong to their owners.

Touch Grass is made by [PNL](https://pnl.meme).
