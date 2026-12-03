precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform vec2 viewport;
uniform vec2 center;
uniform vec2 size;
uniform vec2 velocity;
uniform float bend;
varying vec2 photoUv;
void main() {
  photoUv = uv;
  vec2 local = vec2(position.x, -position.y) * size;
  vec2 axis = vec2(uv.x, 1.0 - uv.y) * 2.0 - 1.0;
  vec2 bow = 1.0 - axis.yx * axis.yx;
  // The trailing edge bends more than the leading edge, stretching the image along the gesture.
  vec2 lag = 0.68 - 0.32 * axis * sign(velocity);
  vec2 pixel = center + local - bow * lag * velocity * min(size.x, size.y) * bend;
  vec2 clip = pixel / viewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
