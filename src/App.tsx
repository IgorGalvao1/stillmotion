import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { photographs } from './data/photos'
import { galleryConfig, pageIsZoomed } from './config'
import { Gallery } from './components/Gallery'
import { ModeControls, Loader } from './components/Interface'
import { Detail, type Selection } from './components/Detail'
import { ContactSheet } from './components/ContactSheet'
import type { GalleryEngine } from './webgl/GalleryEngine'

export default function App() {
  const archive = useRef<HTMLDivElement>(null)
  const engine = useRef<GalleryEngine | null>(null)
  const [mode, setMode] = useState<'canvas' | 'index'>('canvas')
  const [indexVisited, setIndexVisited] = useState(false)
  const [available, setAvailable] = useState(true)
  const [progress, setProgress] = useState(0)
  const [selection, setSelection] = useState<Selection | null>(null)
  const indexImage = (index: number) => document.querySelector<HTMLImageElement>('[data-photo="' + index + '"]')
  const previousFocus = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const updateZoom = () => archive.current?.toggleAttribute('data-zoomed', pageIsZoomed())
    updateZoom()
    viewport.addEventListener('resize', updateZoom)
    return () => viewport.removeEventListener('resize', updateZoom)
  }, [])
  function switchMode(value: 'canvas' | 'index') {
    setMode(value)
    if (value === 'index') setIndexVisited(true)
  }
  function open(index: number, rect: DOMRect, src?: string) {
    previousFocus.current = document.activeElement as HTMLElement
    const indexSource = mode === 'index' ? indexImage(index)?.currentSrc : undefined
    const source = src || indexSource || photographs[index].src
    setSelection({ index, rect, src: source })
  }
  function close() {
    setSelection(null)
    requestAnimationFrame(() => previousFocus.current?.focus({ preventScroll: true }))
  }
  function getRect(i: number) {
    if (mode === 'canvas') return engine.current?.rect(i) ?? null
    const rect = indexImage(i)?.getBoundingClientRect()
    const sheet = document.querySelector('.contact-sheet')?.getBoundingClientRect()
    return rect && sheet && rect.bottom > sheet.top + 12 && rect.top < sheet.bottom - 12 ? rect : null
  }
  function hidePhoto(i: number | null) {
    if (mode === 'canvas') engine.current?.isolate(i)
    document.querySelector('.sheet-photo.concealed')?.classList.remove('concealed')
    if (mode === 'index' && i !== null) indexImage(i)?.closest('button')?.classList.add('concealed')
  }
  return <><div className="archive" ref={archive} inert={progress < 100} style={{ '--mode-duration': galleryConfig.modeDuration + 's' } as CSSProperties}>
    <a href="#archive-index" className="skip-link" onClick={e => { e.preventDefault(); switchMode('index'); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.sheet-photo')?.focus()) }}>Browse the photograph index</a>
    <ModeControls mode={mode} available={available} setMode={switchMode} />
    <main id="archive-index">
      <Gallery engine={engine} shown={mode === 'canvas'} active={mode === 'canvas' && !selection}
        onOpen={open} onProgress={setProgress}
        onAvailability={value => { setAvailable(value); if (!value) { switchMode('index'); setProgress(100) } }} />
      {indexVisited && <ContactSheet active={mode === 'index'} onOpen={open} />}
    </main>
    {selection && <Detail selection={selection} onClose={close} getRect={getRect} hidePhoto={hidePhoto} />}
  </div><Loader value={progress} /></>
}
