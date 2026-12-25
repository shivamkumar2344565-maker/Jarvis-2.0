/**
 * Shaders of the core. Everything that glows writes `vec4(colour * light, light)` and is simply added up in a buffer;
 * the last pass turns that into light on a dark page or ink on a light one, so no other shader has to know the look.
 */
const NOISE = /* glsl */ `
// simplex noise 3D (Ashima Arts / Stefan Gustavson, MIT)
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 tis(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec3 ns = 0.142857142857 * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = tis(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float hash(float n) { return fract(sin(n * 91.345) * 47453.545); }
`

const INKS = /* glsl */ `
uniform vec3 uMain;
uniform vec3 uSecond;
uniform vec3 uHot;
uniform vec3 uOk;
`

/** Particles: every one sits at \`position\` and is on its way to \`aTo\`. */
export const DUST_VERT = /* glsl */ `
${NOISE}
attribute vec3 aTo;
attribute vec2 aInkA;
attribute vec2 aInkB;
attribute float aRand;
uniform float uMorph, uTime, uSize, uLevel, uHigh, uWake, uOrb, uGlitch, uThink, uAlert, uGreen;
uniform vec3 uPoseA;   // turn, tip, lift
uniform vec3 uPoseB;
${INKS}
varying vec3 vInk;
varying float vLight;

vec3 pose(vec3 p, vec3 q) {
  float c = cos(q.x), s = sin(q.x);
  p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
  c = cos(q.y); s = sin(q.y);
  p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
  p.y += q.z;
  return p;
}
vec3 inkOf(float i) {
  vec3 main = mix(mix(uMain, uHot, uAlert), uOk, uGreen);
  return i < 0.5 ? main : i < 1.5 ? mix(uSecond, uOk, uGreen) : i < 2.5 ? uHot : uOk;
}
void main() {
  float k = clamp(uMorph * 1.45 - aRand * 0.45, 0.0, 1.0);
  k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
  float fly = 4.0 * k * (1.0 - k);
  vec3 p = mix(pose(position, uPoseA), pose(aTo, uPoseB), k);

  // in flight they do not cut straight across: they swirl round the axis and spread
  float turn = fly * (0.5 + aRand) * 0.95;
  float c = cos(turn), s = sin(turn);
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
  p *= 1.0 + fly * (aRand - 0.35) * 0.55;

  // the resting shape is alive: it swells with the voice, bristles with its sharp sounds, winds up while thinking
  float n = snoise(p * 1.35 + vec3(0.0, uTime * 0.35, uTime * 0.2));
  float f = snoise(p * 4.2 - vec3(uTime * 1.3, 0.0, 0.0));
  p *= 1.0 + uOrb * (0.03 * n + uLevel * (0.05 + 0.2 * max(n, 0.0)) + uHigh * 0.1 * max(f, 0.0) - uThink * (0.16 - 0.1 * f));
  p *= mix(0.62, 1.0, mix(1.0, uWake, uOrb));

  // interference: thin slices slip sideways
  float slice = floor(p.y * 13.0 + uTime * 9.0);
  float slip = step(0.8, hash(slice + floor(uTime * 14.0)));
  p.x += uGlitch * slip * (hash(slice * 1.7) - 0.5) * 0.75;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 ink = mix(aInkA, aInkB, step(0.5, k));
  vInk = inkOf(ink.x);
  float near = smoothstep(-11.4, -9.3, mv.z);
  float twinkle = 0.86 + 0.14 * sin(uTime * (2.0 + aRand * 5.0) + aRand * 40.0);
  vLight = ink.y * (0.07 + 0.93 * near) * twinkle * (1.0 + uLevel * 0.55) * (1.0 + fly * 0.5) * mix(1.0, mix(0.45, 1.0, uWake), uOrb);
  gl_PointSize = uSize * (0.72 + 0.6 * aRand + fly * 0.35) * (10.2 / -mv.z);
}
`
export const DUST_FRAG = /* glsl */ `
varying vec3 vInk;
varying float vLight;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  float a = (1.0 - d) * (1.0 - d) * vLight * 0.5;
  gl_FragColor = vec4(vInk * a, a);
}
`

/** A ring: \`position\` is (angle, radius, depth) of a corner, bent round the circle here so that pieces can come loose. */
export const RING_VERT = /* glsl */ `
attribute vec3 aSeg;   // angle of the piece's middle, its place in the order of repair, a random number
attribute vec3 aFace;  // along the piece, across it, how bright this side is
uniform float uRadius, uWhole, uTime, uGlitch, uJolt;
varying vec3 vFace;
varying float vLoose;
varying float vSnap;
varying float vRand;
varying float vAngle;
void main() {
  // a piece is loose while its turn has not come yet; it eases home over the last bit
  float home = smoothstep(aSeg.y - 0.07, aSeg.y, uWhole + 0.0001);
  float loose = 1.0 - home;
  vLoose = loose;
  vSnap = home * (1.0 - smoothstep(aSeg.y, aSeg.y + 0.12, uWhole));
  float shake = loose * (0.6 + 0.4 * sin(uTime * 23.0 + aSeg.z * 60.0)) * uGlitch;
  float out_ = loose * (0.05 + 0.3 * aSeg.z) + shake * 0.03 + uJolt * 0.05;
  float spin = loose * (aSeg.z - 0.5) * 1.5;
  float a = position.x - aSeg.x;
  float r = position.y * uRadius;
  // turn the piece about its own middle, then push it off the circle
  vec2 local = vec2(cos(a) * r - uRadius, sin(a) * r);
  local = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * local;
  local.x += uRadius + out_;
  float c = cos(aSeg.x), s = sin(aSeg.x);
  vec3 p = vec3(c * local.x - s * local.y, s * local.x + c * local.y, position.z + loose * (aSeg.z - 0.4) * 0.5);
  vFace = aFace;
  vRand = aSeg.z;
  vAngle = position.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`
export const RING_FRAG = /* glsl */ `
${INKS}
uniform float uAlert, uGreen, uLight, uTime, uLevel, uSweep;
varying vec3 vFace;
varying float vLoose;
varying float vSnap;
varying float vRand;
varying float vAngle;
void main() {
  // outlined like glass: the rim of a piece is bright, its body only just there
  vec2 e = min(vFace.xy, 1.0 - vFace.xy);
  vec2 w = fwidth(vFace.xy) * 1.4 + 0.0001;
  float rim = max(1.0 - smoothstep(0.0, max(w.x, 0.03), e.x), 1.0 - smoothstep(0.0, max(w.y, 0.09), e.y));
  float body = 0.16 + 0.18 * vRand + uLevel * 0.25 * step(0.5, vRand);
  // light that runs round the ring
  float run = pow(max(0.5 + 0.5 * cos(vAngle - uSweep), 0.0), 14.0);
  float light = (body + rim * 0.75 + run * 0.7) * vFace.z * uLight;
  vec3 ink = mix(uMain, uOk, uGreen);
  float hot = vLoose;
  ink = mix(ink, uHot, hot);
  light *= mix(1.0, 0.75 + 0.55 * sin(uTime * 17.0 + vRand * 50.0), vLoose * 0.6);
  light += vSnap * 1.6 * vFace.z;
  ink = mix(ink, uOk, vSnap * 0.8);
  gl_FragColor = vec4(ink * light, light);
}
`

/** The dial round the rings: fixed ticks, and in front of them the voice, one bar per tick. */
export const DIAL_VERT = /* glsl */ `
${NOISE}
attribute vec3 aBar;   // angle, corner (0 inside, 1 outside), side (-1 / 1)
attribute float aKind; // 0 a tick, 1 a long tick, 2 a bar of the voice
uniform float uTime, uLevel, uHigh, uOpen, uListen;
varying float vLight;
varying float vVoice;
void main() {
  float a = aBar.x;
  float len, r, wide;
  if (aKind < 1.5) {
    len = aKind < 0.5 ? 0.028 : 0.07;
    r = 2.19;
    wide = 0.0035;
    vLight = (aKind < 0.5 ? 0.3 : 0.75) * uOpen;
    vVoice = 0.0;
  } else {
    // low sounds at the bottom, sharp ones at the top, the same on both sides
    float up = 0.5 - 0.5 * cos(a + 1.5708);
    float band = mix(uLevel, uHigh, smoothstep(0.35, 1.0, up));
    float n = 0.5 + 0.5 * snoise(vec3(cos(a) * cos(a) * 9.0, up * 11.0, uTime * 5.5));
    len = 0.008 + band * (0.05 + 0.3 * n * n);
    r = 2.21;
    wide = 0.008;
    vLight = (0.18 + 1.1 * band) * uOpen;
    vVoice = 1.0;
  }
  r *= mix(0.55, 1.0, uOpen);
  float R = r + aBar.y * len;
  vec2 d = vec2(cos(a), sin(a));
  vec2 p = d * R + vec2(-d.y, d.x) * aBar.z * wide;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}
`
export const DIAL_FRAG = /* glsl */ `
${INKS}
uniform float uListen, uAlert, uGreen;
varying float vLight;
varying float vVoice;
void main() {
  vec3 ink = mix(mix(uMain, uHot, uAlert * 0.8), uOk, uGreen);
  ink = mix(ink, uSecond, vVoice * uListen);
  gl_FragColor = vec4(ink * vLight, vLight);
}
`

/** The heart: a small sun seen through glass. */
export const HEART_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vP;
void main() {
  vN = normalize(normalMatrix * normal);
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
export const HEART_FRAG = /* glsl */ `
${NOISE}
${INKS}
uniform float uTime, uLevel, uHigh, uLight, uAlert, uGreen, uThink, uListen;
varying vec3 vN;
varying vec3 vP;
void main() {
  float face = clamp(vN.z, 0.0, 1.0);
  vec3 p = vP * 2.1;
  float t = uTime * 0.5;
  vec3 q = p + 0.7 * vec3(snoise(p + t), snoise(p.yzx - t * 0.8), snoise(p.zxy + t * 0.6));
  // ridges of noise read as threads of plasma
  float threads = pow(max(1.0 - abs(snoise(q * 1.2 + vec3(0.0, 0.0, t))), 0.0), 5.0);
  float fine = pow(max(1.0 - abs(snoise(q * 2.7 - t)), 0.0), 7.0);
  float core = pow(face, 3.2);
  float rim = pow(1.0 - face, 2.4);
  float light = core * (0.75 + 1.5 * uLevel) + threads * (0.35 + 0.8 * uLevel) + fine * (0.2 + 0.9 * uHigh + 0.5 * uThink) + rim * 0.55;
  light *= uLight * 0.62;
  vec3 ink = mix(mix(uMain, uHot, uAlert), uOk, uGreen);
  ink = mix(ink, uSecond, clamp(fine * 0.8 + uListen * 0.35 * threads, 0.0, 1.0));
  ink = mix(ink, vec3(1.0), clamp(core * 0.65, 0.0, 1.0));
  gl_FragColor = vec4(ink * light, light);
}
`

/** Soft light: a halo behind the core, the pool on the floor, the beam under a hologram, the wave when all is well. */
export const FLAT_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
export const HALO_FRAG = /* glsl */ `
${INKS}
uniform float uLight, uShock, uAlert, uGreen, uLevel;
varying vec2 vUv;
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float r = length(q);
  float light = exp(-r * r * 9.0) * uLight * (0.24 + 0.3 * uLevel) * smoothstep(1.0, 0.7, r);
  float ring = uShock > 0.0 && uShock < 1.0 ? exp(-pow(abs(r - uShock) * 26.0 * (1.2 - uShock * 0.6), 2.0)) * (1.0 - uShock) * 1.3 : 0.0;
  vec3 ink = mix(mix(uMain, uHot, uAlert), uOk, max(uGreen, step(0.001, ring)));
  float a = light + ring;
  gl_FragColor = vec4(ink * a, a);
}
`
export const BEAM_FRAG = /* glsl */ `
${INKS}
uniform float uLight, uTime, uLevel;
varying vec2 vUv;
void main() {
  float up = clamp(vUv.y, 0.0, 1.0); // at an edge it can land just outside 0 – 1
  float streak = 0.55 + 0.45 * sin(vUv.x * 6.2832 * 24.0) * sin(vUv.x * 6.2832 * 7.0 + uTime * 0.6);
  float a = pow(1.0 - up, 1.7) * 0.15 * streak * uLight * (1.0 + uLevel);
  gl_FragColor = vec4(uMain * a, a);
}
`

export const PASS_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`
export const BLUR_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vUv) * 0.1964825501511404;
  c += (texture2D(uMap, vUv + uStep * 1.411764705882353) + texture2D(uMap, vUv - uStep * 1.411764705882353)) * 0.2969069646728344;
  c += (texture2D(uMap, vUv + uStep * 3.294117647058823) + texture2D(uMap, vUv - uStep * 3.294117647058823)) * 0.09447039785044732;
  c += (texture2D(uMap, vUv + uStep * 5.176470588235294) + texture2D(uMap, vUv - uStep * 5.176470588235294)) * 0.010381362401148057;
  gl_FragColor = c;
}
`
export const FINISH_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uNear;
uniform sampler2D uFar;
uniform float uInk;   // 0 light on a dark page, 1 ink on a light page
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vUv);
  vec4 g = texture2D(uNear, vUv) * 0.34 + texture2D(uFar, vUv) * 0.46;
  c += g * mix(1.0, 0.28, uInk);
  vec2 e = min(vUv, 1.0 - vUv);
  c *= smoothstep(0.0, 0.07, e.x) * smoothstep(0.0, 0.05, e.y);
  // where a lot of light piles up it goes white instead of clipping to a flat colour
  float top = max(c.r, max(c.g, c.b));
  vec3 lit = mix(c.rgb, vec3(top), clamp((top - 0.85) * 0.5, 0.0, 0.8));
  vec4 glow = vec4(min(lit, 1.0), min(max(lit.r, max(lit.g, lit.b)), 1.0));
  float a = 1.0 - exp(-c.a * 1.5);
  vec4 ink = vec4(c.rgb / max(c.a, 0.0001) * a, a);
  gl_FragColor = mix(glow, ink, uInk);
}
`
