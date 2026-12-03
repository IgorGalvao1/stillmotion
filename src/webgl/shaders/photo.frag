precision highp float;
uniform sampler2D photograph;
uniform vec2 velocity;
uniform float parallax;
uniform float zoom;
uniform float opacity;
varying vec2 photoUv;
void main() {
  vec2 offset = vec2(velocity.x, -velocity.y) * parallax;
  vec2 safeScale = vec2(1.0) - 2.0 * abs(offset) - zoom;
  vec2 sampleUv = (photoUv - 0.5) * safeScale + 0.5 + offset;
  vec4 sampleColor = texture2D(photograph, sampleUv);
  gl_FragColor = vec4(sampleColor.rgb, opacity * sampleColor.a);
}
