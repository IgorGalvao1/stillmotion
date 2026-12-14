precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform vec2 viewport;
uniform vec2 center;
uniform vec2 size;
varying vec2 photoUv;
#ifndef PLAIN_PHOTO
uniform vec2 direction;
uniform float strength;
uniform float stretch;
varying float leading;
#endif
void main() {
  photoUv = uv;
  vec2 local = position.xy * size;
#ifndef PLAIN_PHOTO
  leading = 0.5;
  if (strength > 0.0) {
    vec2 halfSize = size * 0.5;
    vec2 perpendicular = vec2(-direction.y, direction.x);
    float along = dot(local, direction) / dot(halfSize, abs(direction));
    float across = dot(local, perpendicular) / dot(halfSize, abs(perpendicular));
    leading = clamp(0.5 + 0.5 * along, 0.0, 1.0);
    float taper = 1.0 - 0.30 * across * across;
    float pull = leading * leading * leading * taper;
    local += direction * (pull * stretch * strength * min(size.x, size.y));
  }
#endif
  vec2 pixel = center + vec2(local.x, -local.y);
  vec2 clip = pixel / viewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
