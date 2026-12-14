import { galleryConfig as config, pageIsZoomed, reducedMotion } from '../config'

type Point = { x: number; y: number }
interface InputCallbacks {
  wake(): void
  choose(x: number, y: number): void
}
const limit = (speed: number) => Math.max(-config.maxVelocity, Math.min(config.maxVelocity, speed))

export class CanvasInput {
  x = 0
  y = 0
  vx = 0
  vy = 0
  pointer: Point | null = null
  dragging = false
  enabled = true
  scale = 1
  private down: Point | null = null
  private last: Point = { x: 0, y: 0 }
  private at = 0
  private id: number | null = null
  private wheelX = 0
  private wheelY = 0
  private events = new AbortController()
  constructor(private el: HTMLElement, private callbacks: InputCallbacks) {
    const opts = { signal: this.events.signal }
    el.addEventListener('pointerdown', this.press, opts)
    el.addEventListener('pointermove', this.move, opts)
    el.addEventListener('pointerup', this.release, opts)
    el.addEventListener('pointercancel', this.cancel, opts)
    el.addEventListener('lostpointercapture', this.cancel, opts)
    el.addEventListener('pointerleave', () => {
      this.pointer = null
      this.callbacks.wake()
    }, opts)
    el.addEventListener('wheel', this.wheel, { ...opts, passive: false })
    el.addEventListener('keydown', this.key, opts)
  }
  private local(e: PointerEvent) {
    const box = this.el.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  private press = (e: PointerEvent) => {
    if (!this.enabled || e.button !== 0) return
    if (!e.isPrimary) {
      if (e.pointerType === 'touch') this.stop()
      return
    }
    if (this.id !== null) return
    this.stop()
    this.el.focus({ preventScroll: true })
    this.id = e.pointerId
    this.down = this.last = this.local(e)
    this.at = e.timeStamp
    this.el.setPointerCapture(e.pointerId)
    this.callbacks.wake()
  }
  private move = (e: PointerEvent) => {
    if (!this.enabled || !e.isPrimary || (this.id !== null && e.pointerId !== this.id)) return
    if (e.pointerType === 'touch' && pageIsZoomed()) return
    const p = this.local(e)
    this.pointer = e.pointerType === 'touch' ? null : p
    if (this.down) {
      if (!this.dragging && Math.hypot(p.x - this.down.x, p.y - this.down.y) >= config.clickThreshold) {
        this.dragging = true
        this.el.dataset.dragging = 'true'
      }
      if (this.dragging) {
        const dt = Math.max(0.004, (e.timeStamp - this.at) / 1000)
        const dx = (p.x - this.last.x) * config.dragSensitivity
        const dy = (p.y - this.last.y) * config.dragSensitivity
        const gain = 1 - Math.exp(-28 * dt)
        this.vx += (limit(dx / dt) - this.vx) * gain
        this.vy += (limit(dy / dt) - this.vy) * gain
        this.x -= dx / this.scale
        this.y -= dy / this.scale
        this.at = e.timeStamp
        this.last = p
      }
    }
    this.callbacks.wake()
  }
  private release = (e: PointerEvent) => {
    if (e.pointerId !== this.id || !this.down) return
    const point = this.local(e)
    const click = !this.dragging && Math.hypot(point.x - this.down.x, point.y - this.down.y) < config.clickThreshold
    const decay = reducedMotion() ? 0 : Math.exp(-20 * Math.max(0, e.timeStamp - this.at - 25) / 1000)
    this.vx *= decay
    this.vy *= decay
    this.endDrag()
    if (click) this.callbacks.choose(point.x, point.y)
    this.callbacks.wake()
  }
  private endDrag() {
    const id = this.id
    this.id = null
    this.down = null
    this.dragging = false
    delete this.el.dataset.dragging
    if (id !== null && this.el.hasPointerCapture(id)) this.el.releasePointerCapture(id)
  }
  private cancel = (e: PointerEvent) => { if (this.id === e.pointerId) this.stop() }
  private wheel = (e: WheelEvent) => {
    if (!this.enabled || e.ctrlKey || this.down) return
    e.preventDefault()
    const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.el.clientHeight : 1
    this.wheelX -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * units
    this.wheelY -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * units
    this.vx = this.vy = 0
    this.callbacks.wake()
  }
  private key = (e: KeyboardEvent) => {
    if (!this.enabled) return
    const step = 150
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    }
    if (directions[e.key]) {
      e.preventDefault()
      this.wheelX += directions[e.key][0]
      this.wheelY += directions[e.key][1]
      this.callbacks.wake()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      this.callbacks.choose(this.el.clientWidth / 2, this.el.clientHeight / 2)
    }
  }
  step(dt: number): [number, number, boolean] {
    if (this.down) {
      const holdDecay = Math.exp(-18 * Math.max(0, performance.now() - this.at - 36) / 1000)
      return [this.vx * holdDecay, this.vy * holdDecay, this.dragging && holdDecay > 0.01]
    }
    const wheelGain = reducedMotion() ? 1 : 1 - Math.exp(-config.wheelResponse * dt)
    const dx = this.wheelX * wheelGain
    const dy = this.wheelY * wheelGain
    this.wheelX -= dx
    this.wheelY -= dy
    const decay = Math.exp(-config.friction * dt)
    this.x -= (dx + this.vx * (1 - decay) / config.friction) / this.scale
    this.y -= (dy + this.vy * (1 - decay) / config.friction) / this.scale
    this.vx = Math.abs(this.vx) < 0.8 ? 0 : this.vx * decay
    this.vy = Math.abs(this.vy) < 0.8 ? 0 : this.vy * decay
    return [this.vx + dx / dt, this.vy + dy / dt,
      Math.abs(this.wheelX) + Math.abs(this.wheelY) > 0.06 || this.vx !== 0 || this.vy !== 0]
  }
  stop() {
    this.vx = this.vy = this.wheelX = this.wheelY = 0
    this.pointer = null
    this.endDrag()
  }
  dispose() { this.stop(); this.events.abort() }
}
