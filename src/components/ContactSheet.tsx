import { photographs } from '../data/photos'
import sizes from '../data/image-sizes.json'

export function ContactSheet({ active, onOpen }: { active: boolean; onOpen(index: number, rect: DOMRect): void }) {
  return <section aria-label="Photograph index" className={'contact-sheet mode-panel ' + (active ? 'is-shown' : '')} inert={!active}>
    <div className="sheet-grid">
      {photographs.map((photo, i) => {
        const longEdge = Math.max(photo.width, photo.height)
        const thumbWidth = Math.round(photo.width * Math.min(1, sizes.thumbnailEdge / longEdge))
        const canvasWidth = Math.round(photo.width * Math.min(1, sizes.canvasEdge / longEdge))
        const srcSet = canvasWidth > thumbWidth ? `${photo.thumbnailSrc} ${thumbWidth}w, ${photo.src} ${canvasWidth}w` : undefined
        return <button key={photo.id} className="sheet-photo" onClick={e => onOpen(i, e.currentTarget.querySelector('img')!.getBoundingClientRect())} aria-label={`Open photograph ${i + 1}. ${photo.alt}`}>
          <img src={photo.thumbnailSrc} srcSet={srcSet} sizes="auto, (max-width: 359px) 100vw, (max-width: 760px) 50vw, 33vw"
            alt={photo.alt} loading="lazy" decoding="async" width={photo.width} height={photo.height} data-photo={i} />
        </button>
      })}
    </div>
    {!photographs.length && <p>The archive is awaiting its first photographs.</p>}
  </section>
}
