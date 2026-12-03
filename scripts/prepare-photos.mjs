import { createHash, randomUUID } from 'node:crypto'
import { access, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('..', import.meta.url))
const sourceDirectory = path.join(root, 'Galeria site prints')
const outputDirectory = path.join(root, 'public/photos')
const dataDirectory = path.join(root, 'src/data')
const extensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif'])
const { thumbnailEdge, canvasEdge } = JSON.parse(await readFile(path.join(dataDirectory, 'image-sizes.json'), 'utf8'))
const variants = [
  { key: 'thumbnailSrc', suffix: 'thumb', edge: thumbnailEdge, quality: 80 },
  { key: 'src', suffix: 'canvas', edge: canvasEdge, quality: 87 },
  { key: 'highResSrc', suffix: 'detail', quality: 93 },
]
const recipe = JSON.stringify({ variants, engine: sharp.versions.sharp, version: 1 })

async function discover(directory) {
  const entries = await readdir(directory, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  const files = []
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...await discover(absolute))
    if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
      files.push(path.relative(sourceDirectory, absolute).split(path.sep).join('/'))
    }
  }
  return files.sort()
}

async function saveDerivative(source, file, variant) {
  const destination = path.join(outputDirectory, file)
  try {
    await access(destination)
    return
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  // Independent processes can prepare the same archive during a dev server/build overlap.
  const temporary = destination + '.' + randomUUID() + '.tmp'
  try {
    let image = sharp(source).rotate().toColourspace('srgb')
    if (variant.edge) {
      image = image.resize({ width: variant.edge, height: variant.edge, fit: 'inside', withoutEnlargement: true })
    }
    await image.webp({ quality: variant.quality, effort: 5 }).toFile(temporary)
    await rename(temporary, destination)
  } finally {
    await rm(temporary, { force: true })
  }
}

const editorial = JSON.parse(await readFile(path.join(dataDirectory, 'catalogue.json'), 'utf8'))
const available = new Set(await discover(sourceDirectory))
const ordered = [
  ...editorial.filter(entry => available.delete(entry.file)),
  ...[...available].map(file => ({ file })),
]
await mkdir(outputDirectory, { recursive: true })
const manifest = []
for (const { file, ...entry } of ordered) {
  const source = await readFile(path.join(sourceDirectory, file))
  const info = await sharp(source).metadata()
  const rotateDimensions = info.orientation >= 5 && info.orientation <= 8
  const id = 'sm-' + createHash('sha256').update(file).digest('hex').slice(0, 16)
  const revision = createHash('sha256').update(recipe).update(source).digest('hex').slice(0, 12)
  const title = entry.title || path.parse(file).name.replace(/[_-]+/g, ' ').trim() || 'Untitled'
  const photograph = {
    id,
    title,
    alt: entry.alt || title,
    ...entry,
    width: rotateDimensions ? info.height : info.width,
    height: rotateDimensions ? info.width : info.height,
  }
  for (const variant of variants) {
    const filename = `${id}-${revision}-${variant.suffix}.webp`
    await saveDerivative(source, filename, variant)
    photograph[variant.key] = 'photos/' + filename
  }
  manifest.push(photograph)
}
const manifestPath = path.join(dataDirectory, 'manifest.generated.json')
const json = JSON.stringify(manifest, null, 2) + '\n'
const previous = await readFile(manifestPath, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return null
})
if (json !== previous) {
  const temporary = manifestPath + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, json)
    await rename(temporary, manifestPath)
  } finally {
    await rm(temporary, { force: true })
  }
}
console.log(manifest.length
  ? `Prepared ${manifest.length} photographs and their display sizes.`
  : 'The archive is empty. Add photographs inside "Galeria site prints" and run preparation again.')
