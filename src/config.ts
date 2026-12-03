export const galleryConfig = {
  dragSensitivity: 1,
  friction: 5.6,
  wheelResponse: 14,
  maxVelocity: 2400,
  clickThreshold: 6,
  distortion: 0.28,
  distortionSpeed: 850,
  parallax: 0.035,
  hoverZoom: 0.027,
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
