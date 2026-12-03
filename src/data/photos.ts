import manifest from './manifest.generated.json'

export interface Photograph {
  id: string
  src: string
  thumbnailSrc: string
  highResSrc: string
  width: number
  height: number
  title: string
  alt: string
  description?: string
  collection?: string
  subject?: string
  location?: string
  metadata?: Record<string, string>
}

const entries: Photograph[] = manifest

export const photographs: Photograph[] = entries.map(photo => ({
  ...photo,
  src: import.meta.env.BASE_URL + photo.src,
  thumbnailSrc: import.meta.env.BASE_URL + photo.thumbnailSrc,
  highResSrc: import.meta.env.BASE_URL + photo.highResSrc,
}))
