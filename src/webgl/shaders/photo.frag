precision highp float;
uniform sampler2D photograph;
uniform float opacity;
varying vec2 photoUv;
#ifndef PLAIN_PHOTO
uniform vec2 size;
uniform vec2 direction;
uniform float strength;
uniform float rgbShift;
uniform float motionBlur;
uniform vec2 lensCenter;
uniform float lensAmount;
uniform float lensZoom;
uniform float lensRadius;
varying float leading;

vec3 magnify(vec3 color, vec2 sampleUv) {
  vec2 offset = (photoUv - lensCenter) * size;
  float distancePx = length(offset);
  float radius = min(112.0, min(size.x, size.y) * lensRadius);
  float radial = distancePx / radius;
  if (radial >= 1.045) return color;

  // Bend the image more strongly in the rim, then bring the sampling back to the original UV.
  float bevel = smoothstep(0.55, 0.89, radial);
  float edgeBlend = 1.0 - smoothstep(0.84, 1.045, radial);
  float zoom = mix(1.0, lensZoom, lensAmount);
  float refraction = (1.0 - 1.0 / zoom) * (1.0 + 0.68 * bevel) * edgeBlend;
  vec2 lensUv = sampleUv - (offset / size) * refraction;
  vec3 glass = texture2D(photograph, lensUv).rgb;
  float rim = lensAmount * bevel * edgeBlend;
  if (rim > 0.0) {
    // Blur tangentially and split the colors radially near the glass edge.
    vec2 axis = offset / distancePx;
    vec2 room = min(lensUv, 1.0 - lensUv) * size;
    float edgeRoom = max(0.0, min(room.x, room.y));
    vec2 blur = (vec2(-axis.y, axis.x) / size) * min(edgeRoom, 4.8 * rim);
    vec2 split = (axis / size) * min(edgeRoom, 3.6 * rim);
    vec3 soft = 0.5 * (texture2D(photograph, lensUv + blur).rgb + texture2D(photograph, lensUv - blur).rgb);
    vec3 dispersion = vec3(texture2D(photograph, lensUv + split).r, glass.g, texture2D(photograph, lensUv - split).b);
    glass = mix(glass, mix(soft, dispersion, 0.52), rim);
  }

  return glass;
}

vec4 sampleEffects() {
  if (strength == 0.0 && lensAmount == 0.0) {
    return texture2D(photograph, photoUv);
  }

  vec2 centeredUv = photoUv - 0.5;
  vec2 textureDirection = direction * (min(size.x, size.y) / size);
  float colorSpread = smoothstep(0.64, 1.0, strength) * rgbShift;
  float blurLength = smoothstep(0.26, 0.92, strength) * motionBlur;

  vec2 padding = abs(textureDirection) * max(colorSpread, blurLength);
  vec2 sampleUv = photoUv - centeredUv * (2.0 * padding);
  vec4 base = texture2D(photograph, sampleUv);
  vec3 lensDelta = vec3(0.0);
  if (lensAmount > 0.0) lensDelta = magnify(base.rgb, sampleUv) - base.rgb;
  if (colorSpread > 0.0) {
    vec2 split = textureDirection * (colorSpread * mix(0.45, 1.0, leading));
    base.r = texture2D(photograph, sampleUv + split).r;
    base.b = texture2D(photograph, sampleUv - split).b;
  }

  float drag = blurLength * smoothstep(0.42, 0.94, leading);
  if (drag > 0.0) {
    // Sample from behind the current UV to pull the texture forward.
    vec2 offset = textureDirection * drag;
    vec3 nearColor = texture2D(photograph, sampleUv - offset * 0.5).rgb;
    vec3 farColor = texture2D(photograph, sampleUv - offset).rgb;
    base.rgb = base.rgb * 0.55 + nearColor * 0.30 + farColor * 0.15;
  }

  return vec4(clamp(base.rgb + lensDelta, 0.0, 1.0), base.a);
}
#endif

void main() {
#ifdef PLAIN_PHOTO
  vec4 color = texture2D(photograph, photoUv);
#else
  vec4 color = sampleEffects();
#endif
  gl_FragColor = vec4(color.rgb, color.a * opacity);
}
