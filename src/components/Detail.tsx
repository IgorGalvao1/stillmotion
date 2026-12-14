import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { photographs } from '../data/photos'
import { galleryConfig, pageIsZoomed, reducedMotion } from '../config'
import { Icon } from './Interface'
import { containTab } from './dialogFocus'

export interface Selection { index: number; rect: DOMRect; src: string }
interface Props {
  selection: Selection
  getRect(index: number): DOMRect | null
  hidePhoto(index: number | null): void
  onClose(): void
}
function position(rect: DOMRect) {
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
}
function fitted(index: number, dialog: HTMLDialogElement, controls: HTMLElement) {
  const photo = photographs[index]
  const styles = getComputedStyle(dialog)
  const left = parseFloat(styles.paddingLeft)
  const top = parseFloat(styles.paddingTop)
  const availableWidth = dialog.clientWidth - left - parseFloat(styles.paddingRight)
  const availableHeight = Math.max(1, controls.offsetTop - top - 16)
  const width = Math.min(availableWidth, availableHeight * photo.width / photo.height)
  const height = width * photo.height / photo.width
  return new DOMRect(left + (availableWidth - width) / 2, top + (availableHeight - height) / 2, width, height)
}
async function decoded(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export function Detail(props: Props) {
  const { selection } = props
  const [index, setIndex] = useState(selection.index)
  const indexRef = useRef(index)
  const request = useRef(0)
  const pendingIndex = useRef(index)
  const closing = useRef(false)
  const modal = useRef<HTMLDialogElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const bed = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const returnLayer = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const last = useRef<HTMLImageElement>(null)
  const touch = useRef<{ id: number; x: number; y: number } | null>(null)
  const api = useRef(props)
  api.current = props
  const duration = () => reducedMotion() ? 0 : galleryConfig.detailDuration
  const fitPhoto = (i: number) => position(fitted(i, modal.current!, controls.current!))
  const upgrade = async (i: number, revision: number) => {
    const photo = photographs[i]
    try {
      const full = await decoded(photo.highResSrc)
      if (revision === request.current && image.current && !closing.current) image.current.src = full.src
    } catch { /* The already displayed image remains available. */ }
  }
  useLayoutEffect(() => {
    const dialog = modal.current!, plane = frame.current!, background = bed.current!
    const layer = returnLayer.current!
    dialog.showModal()
    dialog.focus({ preventScroll: true })
    api.current.hidePhoto(selection.index)
    const buttons = controls.current!
    gsap.set(plane, position(selection.rect))
    gsap.fromTo(background, { opacity: 0 }, { opacity: 1, duration: duration() * 0.8 })
    gsap.to(plane, { ...fitPhoto(selection.index), duration: duration(), ease: 'power3.inOut' })
    gsap.fromTo(buttons, { opacity: 0 }, { opacity: 1, delay: duration() * 0.42, duration: duration() * 0.55 })
    void upgrade(selection.index, request.current)
    const resize = () => {
      if (!closing.current) gsap.set(plane, { ...fitPhoto(indexRef.current), overwrite: true })
    }
    window.addEventListener('resize', resize)
    return () => {
      request.current++
      window.removeEventListener('resize', resize)
      gsap.killTweensOf([plane, background, buttons, last.current, ...layer.querySelectorAll('*')])
      layer.replaceChildren()
      dialog.removeAttribute('data-closing')
      api.current.hidePhoto(null)
      dialog.close()
    }
  }, [selection])

  const select = async (direction: number) => {
    if (closing.current) return
    const i = (pendingIndex.current + direction + photographs.length) % photographs.length
    pendingIndex.current = i
    const revision = ++request.current
    const photo = photographs[i]
    let source: HTMLImageElement
    try { source = await decoded(photo.src) }
    catch {
      try { source = await decoded(photo.thumbnailSrc) }
      catch { if (revision === request.current) pendingIndex.current = indexRef.current; return }
    }
    if (revision !== request.current || !modal.current || closing.current) return
    const old = last.current!
    gsap.killTweensOf(old)
    old.src = image.current!.src
    gsap.set(old, { opacity: reducedMotion() ? 0 : 1 })
    image.current!.src = source.src
    indexRef.current = i
    setIndex(i)
    gsap.to(old, { opacity: 0, duration: duration() * 0.45, ease: 'power2.out' })
    gsap.to(frame.current, { ...fitPhoto(i), duration: duration() * 0.55, ease: 'power2.inOut', overwrite: true })
    void upgrade(i, revision)
  }
  const close = () => {
    const dialog = modal.current
    if (closing.current || !dialog) return
    closing.current = true
    request.current++
    const i = indexRef.current
    const actual = api.current.getRect(i)
    const destination = actual ?? api.current.getRect(selection.index) ?? selection.rect
    api.current.hidePhoto(actual ? i : selection.index)

    // The modal stays open to contain focus while the photo travels beneath the gallery controls.
    const outgoingFrame = frame.current!.cloneNode(true) as HTMLDivElement
    const outgoingBed = bed.current!.cloneNode(false) as HTMLDivElement
    const outgoingPrint = outgoingFrame.querySelector<HTMLImageElement>('.current-print')!
    const outgoingPrevious = outgoingFrame.querySelector<HTMLImageElement>('.previous-print')!
    returnLayer.current!.append(outgoingBed, outgoingFrame)
    dialog.setAttribute('data-closing', '')
    gsap.killTweensOf([frame.current, bed.current, last.current])

    const seconds = duration()
    if (!actual && i !== selection.index) {
      outgoingPrevious.src = outgoingPrint.src
      gsap.set(outgoingPrevious, { opacity: 1 })
      outgoingPrint.src = selection.src
    }
    gsap.to(outgoingPrevious, { opacity: 0, duration: seconds * 0.35 })
    gsap.to(controls.current, { opacity: 0, duration: seconds * 0.25, overwrite: true })
    gsap.to(outgoingBed, { opacity: 0, duration: seconds })
    gsap.to(outgoingFrame, { ...position(destination), duration: seconds, ease: 'power3.inOut', onComplete: api.current.onClose })
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); void select(e.key === 'ArrowLeft' ? -1 : 1) }
    }
    const dialog = modal.current!
    dialog.addEventListener('keydown', key)
    return () => dialog.removeEventListener('keydown', key)
  }, [])
  const photo = photographs[index]
  return <><div className="detail-return" ref={returnLayer} aria-hidden="true" /><dialog ref={modal} className="detail-dialog" onKeyDown={containTab} aria-label="Photograph viewer" onCancel={e => { e.preventDefault(); close() }}>
    <div className="detail-bed" ref={bed} />
    <span className="sr-only" aria-live="polite">Photograph {index + 1} of {photographs.length}</span>
    <div className="detail-frame" ref={frame} onPointerDown={e => {
      if (e.pointerType === 'mouse') return
      if (!e.isPrimary || pageIsZoomed()) { touch.current = null; return }
      touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onLostPointerCapture={e => {
      if (touch.current?.id === e.pointerId) touch.current = null
    }} onPointerUp={e => {
      if (touch.current?.id !== e.pointerId) return
      const dx = e.clientX - touch.current.x, dy = e.clientY - touch.current.y
      touch.current = null
      if (!pageIsZoomed() && Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.35) void select(dx < 0 ? 1 : -1)
    }}>
      <img className="current-print" ref={image} src={selection.src} alt={photo.alt} draggable={false} />
      <img className="previous-print" ref={last} alt="" draggable={false} />
    </div>
    <div className="floating-bar viewer-controls" ref={controls} role="group" aria-label="Photograph controls">
      <button onClick={() => void select(-1)} aria-label="Previous photograph"><Icon name="prev" size={20} /></button>
      <button onClick={() => void select(1)} aria-label="Next photograph"><Icon name="next" size={20} /></button>
      <button onClick={close} className="close-button">Close <Icon name="close" /></button>
    </div>
  </dialog></>
}
