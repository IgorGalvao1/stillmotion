precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform vec2 viewport;
uniform vec2 center;
uniform vec2 size;
varying vec2 photoUv;

void main() {
  photoUv = uv;
  vec2 local = position.xy * size;
  vec2 pixel = center + vec2(local.x, -local.y);
  vec2 clip = pixel / viewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
