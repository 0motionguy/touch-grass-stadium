// Compiles main.blood, adds the limits and compares the result with stadium.wasm:  node tools/build.js [out.wasm]
// Needs Blood 0.0.26 and Clang with wasm-ld. If they are not on your PATH, set BLOOD, BLOOD_CC and BLOOD_WASM_LD. With [out.wasm] it also saves the result,
// and a difference is not an error.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'stadium-')), raw = join(dir, 'raw.wasm'), made = join(dir, 'stadium.wasm')
const print = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
try {
  execFileSync(process.env.BLOOD ?? 'blood', ['build', 'grass', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--lto', 'thin', '--opt', '2', '-o', raw], { cwd: root, stdio: 'inherit' })
  execFileSync(process.execPath, [join(root, 'tools/harden-wasm.mjs'), raw, made], { stdio: 'inherit' })
  const same = print(made) === print(join(root, 'stadium.wasm'))
  console.log(`${print(made)}\n${same ? 'Identical to stadium.wasm.' : 'NOT identical to stadium.wasm: another version of Blood or Clang, or main.blood was changed.'}`)
  if (process.argv[2]) copyFileSync(made, process.argv[2])
  else if (!same) process.exitCode = 1
} finally {
  rmSync(dir, { recursive: true, force: true })
}
