import sharp from 'sharp'
import { copyFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = path.join(root, 'public')
const source = path.join(publicDir, 'plate.svg')

await mkdir(publicDir, { recursive: true })

const plate = await sharp(source).png().toBuffer()

await sharp(plate).resize(512, 512).png().toFile(path.join(publicDir, 'pwa-512x512.png'))
await sharp(plate).resize(192, 192).png().toFile(path.join(publicDir, 'pwa-192x192.png'))
await sharp(plate).resize(180, 180).png().toFile(path.join(publicDir, 'apple-touch-icon.png'))

// Maskable: deja margen de seguridad alrededor del disco.
const maskable = await sharp(plate).resize(380, 380).png().toBuffer()
await sharp({
  create: {
    width: 512,
    height: 512,
    channels: 4,
    background: '#14342B',
  },
})
  .composite([{ input: maskable, gravity: 'center' }])
  .png()
  .toFile(path.join(publicDir, 'pwa-maskable-512x512.png'))

await copyFile(source, path.join(publicDir, 'favicon.svg'))

console.log('Iconos PWA generados en public/.')
