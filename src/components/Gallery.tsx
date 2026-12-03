import { useLayoutEffect, useRef, type RefObject } from 'react'
import { GalleryEngine } from '../webgl/GalleryEngine'
import { photographs } from '../data/photos'

interface Props {
  engine: RefObject<GalleryEngine | null>
  active: boolean
  shown: boolean
  onOpen(index: number, rect: DOMRect, src: string): void
  onProgress(value: number): void
  onAvailability(available: boolean): void
}
export function Gallery(props: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  current.current = props
  useLayoutEffect(() => {
    const surface = canvas.current!
    const ref = current.current.engine
    let position = { x: 0, y: 0 }
    let disposed = false
    const fail = () => {
      if (disposed) return
      current.current.onAvailability(false)
      ref.current?.dispose()
      ref.current = null
    }
    const setup = () => {
      if (!photographs.length) { fail(); return }
      try {
        const settings = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' } as const
        if (!surface.getContext('webgl2', settings) && !surface.getContext('webgl', settings)) { fail(); return }
        ref.current = new GalleryEngine(stage.current!, surface, {
          open: (index, rect, src) => current.current.onOpen(index, rect, src),
          progress: value => current.current.onProgress(value),
          failed: fail,
        })
        ref.current.restore(position.x, position.y)
        ref.current.setActive(current.current.active)
        current.current.onAvailability(true)
      } catch { fail() }
    }
    const lost = (event: Event) => {
      event.preventDefault()
      if (ref.current) { position = ref.current.camera(); ref.current.dispose(); ref.current = null }
      fail()
    }
    surface.addEventListener('webglcontextlost', lost)
    surface.addEventListener('webglcontextrestored', setup)
    setup()
    return () => {
      disposed = true
      surface.removeEventListener('webglcontextlost', lost)
      surface.removeEventListener('webglcontextrestored', setup)
      ref.current?.dispose()
      ref.current = null
    }
  }, [])
  useLayoutEffect(() => { props.engine.current?.setActive(props.active) }, [props.active, props.engine])
  return <div className={'gallery-stage mode-panel ' + (props.shown ? 'is-shown' : '')} ref={stage}
    tabIndex={props.active ? 0 : -1} inert={!props.active} role="region" aria-label="Photography canvas"
    aria-describedby="canvas-keys">
    <p id="canvas-keys" className="sr-only">Drag or use the arrow keys to explore. Press Enter on a centered photograph to open it. Use Index to browse every photograph by keyboard.</p>
    <canvas aria-hidden="true" ref={canvas} />
  </div>
}
