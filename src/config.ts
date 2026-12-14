export const galleryConfig = {
  dragSensitivity: 1,
  friction: 5.6,
  wheelResponse: 14,
  maxVelocity: 2400,
  clickThreshold: 6,
  ghostThreshold: 0.38,
  ghostChromaThreshold: 0.23,
  ghostLength: 60,
  ghostSpeed: 900,
  ghostResponse: 40,
  ghostFadeDuration: 0.25,
  lensZoom: 1.3,
  lensRadius: 0.31,
  imageScale: 1,
  spacing: 1,
  dprLimit: 2,
  mobileDprLimit: 1.65,
  textureBudgetMB: 72,
  mobileTextureBudgetMB: 40,
  maxImageLoads: 3,
  uploadsPerFrame: 1,
  detailDuration: 0.58,
  modeDuration: 0.32,
  imageReveal: 0.35,
} as const

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const pageIsZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01
