import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const base = fileURLToPath(new URL('./', import.meta.url))
const tracking = join(base, 'renderer/public/tracking')
const icons = join(base, 'build-assets')
const models = [
  ['pose.task', 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'],
  ['objects.tflite', 'object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite', '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb'],
]

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
await mkdir(tracking, { recursive: true })
await mkdir(icons, { recursive: true })
await Promise.all(models.map(async ([filename, asset, checksum]) => {
  const target = join(tracking, filename)
  const cached = await readFile(target).catch(() => null)
  if (cached && sha256(cached) === checksum) return
  const response = await fetch('https://storage.googleapis.com/mediapipe-models/' + asset, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error('Could not download ' + filename + ' (HTTP ' + response.status + ')')
  const bytes = Buffer.from(await response.arrayBuffer())
  if (sha256(bytes) !== checksum) throw new Error('Checksum mismatch for ' + filename)
  await writeFile(target, bytes)
}))
await cp(new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url), join(tracking, 'wasm'), { recursive: true })
const icon = await sharp(fileURLToPath(new URL('../public/deskling.svg', import.meta.url))).resize(256, 256).png().toBuffer()
await writeFile(join(icons, 'icon.png'), icon)
const directory = Buffer.alloc(22)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(1, 4)
directory.writeUInt16LE(1, 10)
directory.writeUInt16LE(32, 12)
directory.writeUInt32LE(icon.length, 14)
directory.writeUInt32LE(directory.length, 18)
await writeFile(join(icons, 'icon.ico'), Buffer.concat([directory, icon]))
