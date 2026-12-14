import { Renderer, Plane, Mesh, Program, Vec2 } from 'ogl'
import { photographs } from '../data/photos'
import sizes from '../data/image-sizes.json'
import { galleryConfig as config } from '../config'
import { CanvasInput } from './CanvasInput'
import { TextureCache } from './TextureCache'
import { createLayout, wrap, type Frame } from './layout'
import vertex from './shaders/photo.vert?raw'
import fragment from './shaders/photo.frag?raw'

interface Callbacks {
  open(index: number, origin: DOMRect, src: string): void
  progress(value: number): void
  failed(): void
}
interface Visible extends Frame { slot: number; index: number; url: string; inView: boolean; distance: number }
interface HoverState { amount: number; position: Vec2 }

export class GalleryEngine {
  private renderer: Renderer
  private geometry: Plane
  private program: Program
  private mesh: Mesh
  private textures: TextureCache
  private input: CanvasInput
  private layout!: ReturnType<typeof createLayout>
  private visible: Visible[] = []
  private appearances = new Map<number, number>()
  private hover = new Map<number, HoverState>()
  private essential: string[] = []
  private progress = -1
  private lastCamera = new Vec2()
  private ghostHead = new Vec2()
  private ghostTail = new Vec2()
  private ghostPeak = 0
  private ghostPeakAt = 0
  private frame = 0
  private lastTime = 0
  private active = true
  private disposed = false
  private hiddenIndex: number | null = null
  private observer: ResizeObserver
  private listener = new AbortController()
  private motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private hoverMedia = window.matchMedia('(any-hover: hover) and (any-pointer: fine)')
  private readonly touchDevice = window.matchMedia('(pointer: coarse)').matches

  constructor(private stage: HTMLElement, canvas: HTMLCanvasElement, private cb: Callbacks) {
    this.renderer = new Renderer({ canvas, alpha: true, premultipliedAlpha: false, antialias: false,
      depth: false, stencil: false, powerPreference: 'low-power' })
    const gl = this.renderer.gl
    if (!gl) throw new Error('WebGL unavailable')
    this.geometry = new Plane(gl)
    this.program = new Program(gl, { vertex, fragment,
      transparent: true, depthTest: false, depthWrite: false, cullFace: false,
      uniforms: { photograph: { value: null }, viewport: { value: new Vec2() }, size: { value: new Vec2() },
        center: { value: new Vec2() }, ghostHead: { value: this.ghostHead }, ghostTail: { value: this.ghostTail },
        ghostAmount: { value: 0 }, ghostThreshold: { value: config.ghostThreshold },
        ghostChromaThreshold: { value: config.ghostChromaThreshold },
        opacity: { value: 1 }, lensAmount: { value: 0 }, lensCenter: { value: new Vec2(0.5, 0.5) },
        lensZoom: { value: config.lensZoom }, lensRadius: { value: config.lensRadius } } })
    if (!gl.getProgramParameter(this.program.program, gl.LINK_STATUS)) {
      this.geometry.remove()
      this.removeProgram()
      throw new Error('Photo shader unavailable')
    }
    this.mesh = new Mesh(gl, { geometry: this.geometry, program: this.program })
    gl.clearColor(0, 0, 0, 0)
    this.textures = new TextureCache(gl, this.wake, cb.failed)
    this.input = new CanvasInput(stage, { wake: this.wake,
      choose: (x, y) => {
        const frame = this.find(x, y)
        if (frame && this.textures.get(frame.url)) {
          this.input.stop()
          this.resetGhost()
          this.cb.open(frame.index, this.screenRect(frame), frame.url)
        }
      } })
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(stage)
    document.addEventListener('visibilitychange', this.visibility, { signal: this.listener.signal })
    this.motion.addEventListener('change', this.wake, { signal: this.listener.signal })
    this.hoverMedia.addEventListener('change', this.wake, { signal: this.listener.signal })
    this.resize()
  }

  private resize = () => {
    const w = this.stage.clientWidth, h = this.stage.clientHeight
    if (!w || !h || this.disposed) return
    const previous = this.layout
    this.layout = createLayout(photographs, w, h)
    if (previous && previous.compact !== this.layout.compact) {
      // Keep the nearest photograph under the same part of the viewport after rotation.
      const anchor = [...this.visible].sort((a, b) => a.distance - b.distance)[0]
      if (anchor) {
        const slot = this.layout.slots[anchor.slot]
        const old = previous.slots[anchor.slot]
        this.input.x = slot.x - wrap(old.x - this.input.x, previous.periodX) * this.layout.periodX / previous.periodX
        this.input.y = slot.y - wrap(old.y - this.input.y, previous.periodY) * this.layout.periodY / previous.periodY
      }
    }
    this.input.scale = this.layout.scale
    this.resetGhost()
    this.renderer.dpr = Math.min(devicePixelRatio || 1, this.touchDevice || this.layout.compact ? config.mobileDprLimit : config.dprLimit)
    this.renderer.setSize(w, h)
    this.program.uniforms.viewport.value.set(w, h)
    this.project()
    this.wake()
  }

  private project() {
    const { width, height, dpr } = this.renderer
    const { scale, periodX, periodY } = this.layout
    this.visible.length = 0
    this.layout.slots.forEach((slot, i) => {
      const x = wrap(slot.x - this.input.x, periodX) * scale + width / 2
      const y = wrap(slot.y - this.input.y, periodY) * scale + height / 2
      const w = slot.w * scale, h = slot.h * scale
      const dx = Math.abs(x - width / 2) - (width + w) / 2
      const dy = Math.abs(y - height / 2) - (height + h) / 2
      const inView = dx <= 0 && dy <= 0
      if (!inView && (dx > 95 || dy > 95)) return
      const photo = photographs[slot.index]
      const url = Math.max(w, h) * dpr <= sizes.thumbnailEdge ? photo.thumbnailSrc : photo.src
      this.visible.push({ x, y, w, h, slot: i, index: slot.index, inView, url,
        distance: Math.hypot(x - width / 2, y - height / 2) + (inView ? 0 : 10000) })
    })
    this.visible.sort((a, b) => a.distance - b.distance)
  }

  private find(x: number, y: number) {
    return this.visible.find(f => f.inView && Math.abs(x - f.x) <= f.w / 2 && Math.abs(y - f.y) <= f.h / 2)
  }

  private updateHover(ease: number, moving: boolean) {
    if (this.motion.matches || !this.hoverMedia.matches) {
      this.hover.clear()
      return false
    }

    const pointer = this.active && !moving && !this.input.dragging ? this.input.pointer : null
    const frame = pointer && this.find(pointer.x, pointer.y)
    let animating = false
    if (frame && pointer) {
      const x = 0.5 + (pointer.x - frame.x) / frame.w
      const y = 0.5 - (pointer.y - frame.y) / frame.h
      const current = this.hover.get(frame.slot)
      if (!current) {
        this.hover.set(frame.slot, { amount: 0, position: new Vec2(x, y) })
      } else {
        const dx = x - current.position.x
        const dy = y - current.position.y
        if (Math.abs(dx) + Math.abs(dy) > 0.001) {
          current.position.x += dx * ease
          current.position.y += dy * ease
          animating = true
        }
      }
    }

    for (const [slot, current] of this.hover) {
      const target = slot === frame?.slot ? 1 : 0
      current.amount += (target - current.amount) * ease
      if (Math.abs(target - current.amount) > 0.001) animating = true
      else if (target === 0) this.hover.delete(slot)
      else current.amount = target
    }
    return animating
  }

  private screenRect(f: Frame) {
    const rect = this.stage.getBoundingClientRect()
    return new DOMRect(rect.left + f.x - f.w / 2, rect.top + f.y - f.h / 2, f.w, f.h)
  }
  rect(index: number) {
    const value = this.visible.find(f => f.index === index && f.inView)
    return value ? this.screenRect(value) : null
  }
  isolate(index: number | null) {
    this.hiddenIndex = index
    if (this.layout && !this.disposed && !document.hidden) this.paint(performance.now(), 1 / 60)
  }
  camera() { return { x: this.input.x, y: this.input.y } }
  restore(x: number, y: number) {
    this.input.stop()
    this.input.x = x
    this.input.y = y
    this.resetGhost()
    this.project()
    this.wake()
  }
  setActive(active: boolean) {
    this.active = this.input.enabled = active
    this.input.stop()
    this.resetGhost()
    this.hover.clear()
    if (active) this.wake()
    else { cancelAnimationFrame(this.frame); this.frame = 0 }
  }
  private visibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      this.input.stop()
      this.resetGhost()
    }
    else this.wake()
  }
  private wake = () => {
    if (!this.frame && this.active && !document.hidden && !this.disposed) {
      this.lastTime = performance.now()
      this.frame = requestAnimationFrame(this.tick)
    }
  }
  private tick = (now: number) => {
    const dt = Math.min(0.06, Math.max(0.001, (now - this.lastTime) / 1000))
    this.lastTime = now
    this.frame = 0
    if (!this.active || this.disposed || document.hidden) return
    if (this.paint(now, dt)) this.frame = requestAnimationFrame(this.tick)
  }
  private resetGhost() {
    this.lastCamera.set(this.input.x, this.input.y)
    this.ghostHead.set(0, 0)
    this.ghostTail.set(0, 0)
    this.ghostPeak = 0
    this.program.uniforms.ghostAmount.value = 0
  }
  private updateGhost(now: number, dt: number, quiet: boolean) {
    const { ghostAmount } = this.program.uniforms
    if (quiet) {
      this.resetGhost()
      return false
    }

    // Camera displacement gives the on-screen motion. Texture coordinates point up.
    const dx = (this.lastCamera.x - this.input.x) * this.layout.scale
    const dy = (this.input.y - this.lastCamera.y) * this.layout.scale
    this.lastCamera.set(this.input.x, this.input.y)
    const travel = Math.hypot(dx, dy)
    const fullTravel = Math.max(config.ghostSpeed * dt, travel)
    const target = travel / fullTravel
    const ease = 1 - Math.exp(-config.ghostResponse * dt)
    // Ease increases in opacity and let the fade below handle decreases.
    const current = Math.min(target, ghostAmount.value + (target - ghostAmount.value) * ease)
    const elapsed = Math.max(0, now - this.ghostPeakAt) / 1000
    const fading = this.ghostPeak * Math.max(0, 1 - elapsed / config.ghostFadeDuration)
    if (current > fading) {
      this.ghostPeak = current
      this.ghostPeakAt = now
    }
    const amount = Math.max(current, fading)
    if (amount === 0) {
      this.resetGhost()
      return false
    }

    ghostAmount.value = amount
    if (travel > 0) {
      const scale = config.ghostLength / fullTravel
      this.ghostHead.x += (dx * scale - this.ghostHead.x) * ease
      this.ghostHead.y += (dy * scale - this.ghostHead.y) * ease
      // The far end keeps turning after the near end follows a change of direction.
      this.ghostTail.smoothLerp(this.ghostHead, config.ghostResponse / 2, dt)
    }
    return true
  }
  private paint(now: number, dt: number) {
    const quiet = this.motion.matches
    const [, , moving] = this.input.step(dt)
    const ease = quiet || this.touchDevice ? 1 : 1 - Math.exp(-20 * dt)
    const uniforms = this.program.uniforms
    const trailing = this.updateGhost(now, dt, quiet)
    let animating = moving || trailing
    this.project()
    if (!this.touchDevice && this.updateHover(ease, moving)) animating = true
    const urls = this.visible.map(f => f.url)
    if (!this.essential.length) this.essential = [...new Set(urls)].slice(0, 3)
    const pending = this.progress < 100 ? this.essential : urls
    const streaming = this.textures.update(pending,
      (this.touchDevice || this.layout.compact ? config.mobileTextureBudgetMB : config.textureBudgetMB) * 1024 ** 2, now)
    if (this.progress < 100) {
      const value = Math.round(100 * this.essential.filter(url => this.textures.get(url)).length / Math.max(1, this.essential.length))
      if (value !== this.progress) { this.progress = value; this.cb.progress(value); animating = true }
    }
    const { gl } = this.renderer
    this.renderer.setViewport(gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const f of this.visible) {
      if (!f.inView || f.index === this.hiddenIndex) continue
      const texture = this.textures.get(f.url)
      if (!texture) continue
      const start = this.appearances.get(f.index) ?? now
      this.appearances.set(f.index, start)
      const opacity = quiet ? 1 : Math.min(1, (now - start) / (config.imageReveal * 1000))
      const hover = this.hover.get(f.slot)
      if (opacity < 1) animating = true
      uniforms.photograph.value = texture
      uniforms.size.value.set(f.w, f.h)
      uniforms.center.value.set(f.x, f.y)
      uniforms.opacity.value = opacity
      uniforms.lensAmount.value = hover?.amount ?? 0
      if (hover) uniforms.lensCenter.value = hover.position
      this.mesh.draw()
    }
    return animating || streaming
  }
  private removeProgram() {
    const gl = this.renderer.gl
    gl.deleteShader(this.program.vertexShader)
    gl.deleteShader(this.program.fragmentShader)
    this.program.remove()
  }
  dispose() {
    this.disposed = true
    this.listener.abort()
    this.observer.disconnect()
    cancelAnimationFrame(this.frame)
    this.input.dispose()
    this.textures.dispose()
    this.geometry.remove()
    this.removeProgram()
  }
}
