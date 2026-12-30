# Use it in your own page

Copy `builder.js`, `by-hand.js` and `stadium.wasm`. This adds a bench and a goal to a three.js scene:

```js
import * as THREE from 'three'
import { Builder, Craft } from './builder.js'

// undefined if Blood can't run here. Then JavaScript does the work.
const builder = await Builder.load(fetch('stadium.wasm'))

// solid: all faces point outwards, so that three.js can hide the back ones.
const stand = new Craft({ builder, solid: true })
// color, center, size, bevel
stand.box(0xb98050, [0, 0.4, 0], [6, 0.1, 0.5], 0.02)
// color, path, radius
stand.tube(0xffffff, [[-2, 0, 2], [-2, 2, 2], [2, 2, 2], [2, 0, 2]], 0.06)
const { positions, indices } = stand.blocks()
stand.free()

const geometry = new THREE.BufferGeometry()
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
geometry.setIndex(new THREE.BufferAttribute(indices, 1))
scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ flatShading: true })))
```

[`demo.html`](../demo.html) is a complete page with colors, shadows and neon. `blocks()` returns:

| Name | Contents |
|---|---|
| `positions` | 3 floats per vertex |
| `indices` | 3 per triangle, 16 or 32 bits wide |
| `colors` | red, green, blue and a material number, 4 bytes per vertex |
| `uvs` | 2 floats per vertex |
| `normals` | 3 floats per vertex, smooth. `undefined` unless you called `soften()` first |
| `extra` | 4 floats per vertex for your own shader, for example how a part moves |
| `clusters` | 8 numbers each: where the cluster begins and ends in `indices`, then the lowest and the highest point of its bounding box |
| `moving` | `true` if the first cluster always has to be drawn, because it holds everything that moves and everything very large |

`Craft` has more shapes than these two. They are documented in [`builder.js`](../builder.js).
