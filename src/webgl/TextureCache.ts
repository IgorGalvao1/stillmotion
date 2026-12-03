import { Texture, type OGLRenderingContext } from 'ogl'
import { galleryConfig } from '../config'

interface Entry { texture: Texture; bytes: number; lastUsed: number }

export class TextureCache {
  private entries = new Map<string, Entry>()
  private images = new Map<string, HTMLImageElement>()
  private decoded = new Map<string, HTMLImageElement>()
  private disposed = false
  private total = 0

  constructor(private gl: OGLRenderingContext, private wake: () => void, private failure: () => void) {}

  update(urls: string[], budget: number, time: number) {
    const wanted = new Set(urls)
    for (const url of this.decoded.keys()) if (!wanted.has(url)) this.decoded.delete(url)
    let uploads = 0
    for (const url of wanted) {
      const cached = this.entries.get(url)
      if (cached) { cached.lastUsed = time; continue }
      const image = this.decoded.get(url)
      if (image && uploads < galleryConfig.uploadsPerFrame) {
        const bytes = image.naturalWidth * image.naturalHeight * 4
        this.trim(wanted, budget - bytes)
        const texture = new Texture(this.gl, { image, generateMipmaps: false, minFilter: this.gl.LINEAR })
        texture.update()
        // GL owns the pixels now. Release the decoded source retained by OGL.
        texture.image = undefined
        texture.store.image = undefined
        this.entries.set(url, { texture, bytes, lastUsed: time })
        this.total += bytes
        this.decoded.delete(url)
        uploads++
      } else if (!image && !this.images.has(url) && this.images.size + this.decoded.size < galleryConfig.maxImageLoads) {
        this.load(url)
      }
    }
    this.trim(wanted, budget)
    return this.decoded.size > 0 || uploads > 0
  }

  private trim(wanted: Set<string>, budget: number) {
    if (this.total <= budget) return
    const unused = [...this.entries]
      .filter(([url]) => !wanted.has(url))
      .sort((a, b) => a[1].lastUsed - b[1].lastUsed)
    for (const [url, entry] of unused) {
      this.gl.deleteTexture(entry.texture.texture)
      this.entries.delete(url)
      this.total -= entry.bytes
      if (this.total <= budget) break
    }
  }

  get(url: string) { return this.entries.get(url)?.texture }

  private load(url: string) {
    const image = new Image()
    this.images.set(url, image)
    image.decoding = 'async'
    image.src = url
    image.decode().then(() => {
      if (this.disposed) return
      this.images.delete(url)
      this.decoded.set(url, image)
      this.wake()
    }).catch(() => {
      if (!this.disposed) this.failure()
    })
  }

  dispose() {
    this.disposed = true
    for (const { texture } of this.entries.values()) this.gl.deleteTexture(texture.texture)
    this.entries.clear()
    this.decoded.clear()
    this.images.clear()
  }
}
