precision highp float;
uniform sampler2D photograph;
uniform float opacity;
uniform vec2 size;
uniform vec2 ghostHead;
uniform vec2 ghostTail;
uniform float ghostAmount;
uniform float ghostThreshold;
uniform float ghostChromaThreshold;
uniform vec2 lensCenter;
uniform float lensAmount;
uniform float lensZoom;
uniform float lensRadius;
varying vec2 photoUv;

vec3 magnify(vec3 color) {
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
  vec2 lensUv = photoUv - (offset / size) * refraction;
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

vec4 samplePigment(vec2 uv) {
  vec4 source = texture2D(photograph, uv);
  float brightness = dot(source.rgb, vec3(0.2126, 0.7152, 0.0722));
  float chroma = max(max(source.r, source.g), source.b) - min(min(source.r, source.g), source.b);
  float highlightMask = smoothstep(0.0, 0.18, brightness - ghostThreshold);
  float colorMask = smoothstep(0.0, 0.18, chroma - ghostChromaThreshold);
  vec2 edge = min(uv, 1.0 - uv) * size;
  float border = clamp(min(edge.x, edge.y), 0.0, 1.0);
  float mask = max(highlightMask, colorMask) * source.a * border;
  return vec4(source.rgb * mask, mask);
}

vec3 smearPaint(vec3 base) {
  float flow = sin(dot(photoUv, vec2(23.0, 31.0)));
  float reach = 0.88 + 0.08 * flow + 0.04 * sin(dot(photoUv, vec2(-47.0, 36.0)));
  vec2 head = ghostHead / size;
  vec2 tail = ghostTail / size;
  // Looking up toward the top of the image deposits the tip lower down.
  tail.y += length(ghostTail) * (0.10 + 0.07 * flow) / size.y;

  const int pigmentSamples = 16;
  vec4 pigment = vec4(0.0);
  for (int i = 0; i < pigmentSamples; i++) {
    float t = (float(i) + 0.5) / float(pigmentSamples);
    vec2 offset = mix(head, tail, t) * (t * reach);
    pigment += samplePigment(photoUv + offset) * (1.0 - 0.70 * t);
  }

  vec3 paint = pigment.rgb / max(pigment.a, 0.0001);
  float coverage = smoothstep(0.0, 0.33, pigment.a / float(pigmentSamples));
  return mix(base, paint, 0.88 * ghostAmount * coverage);
}

void main() {
  vec4 color = texture2D(photograph, photoUv);
  if (lensAmount > 0.0) color.rgb = magnify(color.rgb);
  if (ghostAmount > 0.0) color.rgb = smearPaint(color.rgb);
  gl_FragColor = vec4(color.rgb, color.a * opacity);
}
