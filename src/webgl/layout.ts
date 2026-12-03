import type { Photograph } from '../data/photos'
import { galleryConfig } from '../config'

export interface Frame { x: number; y: number; w: number; h: number }
export interface Slot extends Frame { index: number }
type Cell = readonly [x: number, y: number, width: number, maxHeight: number]

// The pattern repeats with different photographs fitted to the cells at their original proportions.
const desktop: Cell[] = [
  [12, -12, 560, 420], [-526, 218, 368, 256], [528, -221, 385, 255],
  [-505, -189, 350, 240], [549, 210, 373, 242], [51, -386, 330, 214],
  [-72, 402, 348, 230], [-886, 12, 328, 225],
]
const mobile: Cell[] = [
  [0, -12, 318, 256], [-159, 260, 256, 181], [179, -254, 256, 177],
  [-185, -280, 252, 168], [204, 251, 252, 173], [8, -495, 252, 170],
  [7, 452, 262, 175], [416, -43, 252, 189],
]

export function createLayout(photos: Photograph[], width: number, height: number) {
  const compact = width <= 900 && height > width * 0.85
  const pattern = compact ? mobile : desktop
  const cellWidth = (compact ? 872 : 1880) * galleryConfig.spacing
  const cellHeight = (compact ? 1135 : 1120) * galleryConfig.spacing
  const groups = Math.max(1, Math.ceil(photos.length / pattern.length))
  const columns = Math.max(2, Math.ceil(Math.sqrt(groups)))
  const rows = Math.max(2, Math.ceil(groups / columns))
  const scale = compact ? Math.max(0.85, width / (width < 520 ? 390 : 605), height / 960)
    : Math.max(0.7, width / 1440, height / 880)
  const periodX = cellWidth * columns
  const periodY = cellHeight * rows
  const slots: Slot[] = []
  for (let group = 0; group < columns * rows; group++) {
    pattern.forEach(([x, y, w, h], i) => {
      const index = (group * pattern.length + i) % photos.length
      const photo = photos[index]
      if (!photo) return
      const imageWidth = Math.min(w, h * photo.width / photo.height) * galleryConfig.imageScale
      slots.push({
        index, x: (group % columns) * cellWidth + x * galleryConfig.spacing,
        y: Math.floor(group / columns) * cellHeight + y * galleryConfig.spacing,
        w: imageWidth, h: imageWidth * photo.height / photo.width,
      })
    })
  }
  return { slots, periodX, periodY, scale, compact }
}

export function wrap(value: number, period: number) {
  return value - Math.floor(value / period + 0.5) * period
}
