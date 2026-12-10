import * as THREE from 'three';
import { createSpottedGraphicTexture, createSoftGlowTexture } from './procedural-textures.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-5, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ============================================================================
// ACT 5 · FULLSCREEN GPU DOTSCAPE MATRIX (Fused from d6abdb9b luoshen-scroll!)
// 100% GLSL 60fps: 4 continuous eras (Dawn -> Gold -> Dusk Storm -> Moonlit Night)
// Authentic circular dot mask (inner .36 / outer .64 / gap .42) + glowing bloom!
// ============================================================================
export class DotscapeAct {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uRes: { value: new THREE.Vector2(1280, 720) },
        uPointer: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        uniform float uTime, uScroll;
        uniform vec2 uRes, uPointer;
        varying vec2 vUv;

        float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453123); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vn1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(h1(i), h1(i+1.0), f); }
        float vn2(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
        }
        float fbm(vec2 p){
          float s=0.0, a=0.5;
          for(int i=0;i<4;i++){ s+=a*vn2(p); p=p*2.03+vec2(13.1,7.7); a*=0.5; }
          return s;
        }
        float ridge(float x, float seed){
          float n=0.0, a=0.55, f=0.011;
          for(int k=0;k<4;k++){
            float v=1.0-abs(2.0*vn1(x*f+seed+float(k)*17.3)-1.0);
            n+=a*v*v; a*=0.5; f*=2.12;
          }
          return n;
        }

        // Continuous 4-Era Luoshenfu Palette: Dawn Mist -> Golden Afternoon -> Dusk Storm -> Moonlit Night
        void samplePalette(float u, out vec3 topC, out vec3 midC, out vec3 horC, out vec3 watC, out vec3 deepC, out vec3 mfC, out vec3 mnC, out vec3 sunC, out float starK, out float waveK) {
          float s1 = smoothstep(0.02, 0.34, u);
          float s2 = smoothstep(0.34, 0.66, u);
          float s3 = smoothstep(0.66, 0.96, u);

          vec3 t0=vec3(0.08,0.19,0.21), t1=vec3(0.22,0.24,0.35), t2=vec3(0.10,0.04,0.16), t3=vec3(0.02,0.04,0.11);
          vec3 m0=vec3(0.28,0.45,0.43), m1=vec3(0.62,0.50,0.38), m2=vec3(0.45,0.13,0.24), m3=vec3(0.05,0.10,0.21);
          vec3 h0=vec3(0.88,0.82,0.60), h1=vec3(1.00,0.79,0.47), h2=vec3(1.00,0.43,0.24), h3=vec3(0.16,0.26,0.42);
          vec3 w0=vec3(0.17,0.41,0.39), w1=vec3(0.32,0.43,0.34), w2=vec3(0.28,0.11,0.18), w3=vec3(0.06,0.14,0.26);
          vec3 d0=vec3(0.04,0.15,0.16), d1=vec3(0.10,0.17,0.14), d2=vec3(0.06,0.02,0.08), d3=vec3(0.01,0.03,0.09);
          vec3 f0=vec3(0.40,0.60,0.56), f1=vec3(0.58,0.54,0.41), f2=vec3(0.36,0.15,0.26), f3=vec3(0.10,0.17,0.30);
          vec3 n0=vec3(0.14,0.38,0.28), n1=vec3(0.24,0.38,0.22), n2=vec3(0.14,0.05,0.12), n3=vec3(0.04,0.08,0.16);
          vec3 c0=vec3(1.00,0.91,0.68), c1=vec3(1.00,0.82,0.50), c2=vec3(1.00,0.42,0.20), c3=vec3(0.92,0.96,1.00);

          topC = mix(mix(mix(t0,t1,s1),t2,s2),t3,s3);
          midC = mix(mix(mix(m0,m1,s1),m2,s2),m3,s3);
          horC = mix(mix(mix(h0,h1,s1),h2,s2),h3,s3);
          watC = mix(mix(mix(w0,w1,s1),w2,s2),w3,s3);
          deepC = mix(mix(mix(d0,d1,s1),d2,s2),d3,s3);
          mfC = mix(mix(mix(f0,f1,s1),f2,s2),f3,s3);
          mnC = mix(mix(mix(n0,n1,s1),n2,s2),n3,s3);
          sunC = mix(mix(mix(c0,c1,s1),c2,s2),c3,s3);
          starK = smoothstep(0.68, 0.90, u);
          waveK = 0.45 + 0.65 * sin(clamp((u - 0.35) / 0.45, 0.0, 1.0) * 3.14159);
        }

        vec3 evalCell(vec2 gPos, float gw, float gh, float hor) {
          float camX = uScroll * 1100.0 + uPointer.x * 16.0;
          float wx = camX + gPos.x;
          float u = clamp(wx / (1100.0 + gw), 0.0, 1.0);

          vec3 topC, midC, horC, watC, deepC, mfC, mnC, sunC;
          float starK, waveK;
          samplePalette(u, topC, midC, horC, watC, deepC, mfC, mnC, sunC, starK, waveK);

          float y = gh - gPos.y; // y=0 at top, hor around 62% down
          float lf = camX * 0.36 + gPos.x;
          float ln = camX * 0.64 + gPos.x;
          float lc = camX * 0.85 + gPos.x;

          float farTop = hor - (9.0 + 44.0 * ridge(lf, 11.0));
          float nearTop = hor - (3.0 + 22.0 * ridge(ln, 73.0));

          // All 4 Era Celestial Bodies evaluated continuously (zero vertical halo seam!)
          vec3 sC0 = vec3(1.00, 0.91, 0.68);
          vec3 sC1 = vec3(1.00, 0.82, 0.50);
          vec3 sC2 = vec3(1.00, 0.42, 0.20);
          vec3 sC3 = vec3(0.92, 0.96, 1.00);

          vec3 col;
          if (y < hor) {
            float fy = y / hor;
            col = (fy < 0.55) ? mix(topC, midC, fy / 0.55) : mix(midC, horC, (fy - 0.55) / 0.45);

            // Stars in Night Era
            if (starK > 0.02) {
              float st = h2(floor(vec2(wx, y)));
              if (st > 0.986) {
                float tw = 0.5 + 0.5 * sin(uTime * (2.5 + st * 9.0) + st * 60.0);
                col += vec3(0.92, 0.96, 1.0) * starK * tw * 1.1;
              }
            }

            // Clouds
            float cl = smoothstep(0.46, 0.78, fbm(vec2(lc * 0.018 + uTime * 0.08, y * 0.055)));
            col = mix(col, mix(midC * 1.35, horC * 1.08, fy), cl * 0.48);

            // Continuous Sun / Moon Discs & Soft Halos across all 4 chapters
            float d0 = length(vec2(wx - 220.0, y - 46.0));
            float d1 = length(vec2(wx - 560.0, y - 34.0));
            float d2 = length(vec2(wx - 880.0, y - (hor - 4.0)));
            float d3 = length(vec2(wx - 1150.0, y - 32.0));
            col += sC0 * (exp(-d0*d0/2400.0)*0.55 + smoothstep(9.0, 7.5, d0)*1.1);
            col += sC1 * (exp(-d1*d1/2800.0)*0.62 + smoothstep(9.5, 8.0, d1)*1.15);
            col += sC2 * (exp(-d2*d2/3600.0)*0.82 + smoothstep(14.0, 12.0, d2)*1.25);
            col += sC3 * (exp(-d3*d3/2400.0)*0.55 + smoothstep(10.5, 9.0, d3)*1.15);

            // Era 3 Dramatic Six-Dragon Undulating Ribbon Silhouette in the Dusk Sky!
            if (wx > 700.0 && wx < 980.0) {
              for (int d = 0; d < 3; d++) {
                float df = float(d);
                float dx = (wx - (760.0 + df * 36.0)) / 95.0;
                if (dx > -0.2 && dx < 1.1) {
                  float dy = y - (44.0 + df * 9.0 + sin(dx * 7.5 - uTime * 3.2 + df * 1.4) * 5.2);
                  float dragon = exp(-(dy * dy) / 6.5) * smoothstep(-0.2, 0.1, dx) * (1.0 - smoothstep(0.85, 1.1, dx));
                  col = mix(col, vec3(1.0, 0.84, 0.44) * 1.15, dragon * 0.82);
                }
              }
            }

            // Distant & Near Mountains with mineral celadon ridges
            if (y > nearTop) {
              float texM = vn2(vec2(ln * 0.35, y * 0.5));
              col = mix(mnC * (0.72 + 0.42 * texM), horC, smoothstep(nearTop, hor, y) * 0.32);
            } else if (y > farTop) {
              float texF = vn2(vec2(lf * 0.28, y * 0.45));
              col = mix(mfC * (0.82 + 0.30 * texF), horC, smoothstep(farTop, hor, y) * 0.50);
            }

            // Mountain Mist Band
            float mistBand = exp(-pow((y - (hor - 9.0)) / 14.0, 2.0));
            float mistN = fbm(vec2(lc * 0.025 + uTime * 0.12, y * 0.08));
            col = mix(col, horC * 1.05, mistBand * mistN * 0.44);
          } else {
            // Water Surface + Mountain Reflection + Gu Kaizhi Stylized Sine Ripples
            float dy = (y - hor) / max(1.0, gh - hor);
            col = mix(horC * 0.72, mix(watC, deepC, dy), smoothstep(0.0, 0.35, dy));

            float ry = 2.0 * hor - y + sin(wx * 0.15 + uTime * 1.2) * 1.4;
            if (ry > nearTop) col = mix(col, mnC * 0.72, (1.0 - dy) * 0.42);
            else if (ry > farTop) col = mix(col, mfC * 0.72, (1.0 - dy) * 0.25);

            float uWave = sqrt(y - hor + 1.0) * 5.2;
            float wVal = sin(6.28318 * uWave + sin(wx * 0.09 + uTime * 0.85 * waveK + uWave * 1.7) * 2.1 * waveK);
            float crest = smoothstep(0.80, 0.98, wVal);
            col += sunC * crest * (0.16 + 0.28 * dy);

            // Continuous Sun / Moon Water Shimmer Columns
            float cw = 8.0 + dy * 18.0;
            float crBoost = 0.26 + 0.65 * crest;
            col += sC0 * exp(-pow((wx - 220.0)/cw, 2.0)) * crBoost * 0.82;
            col += sC1 * exp(-pow((wx - 560.0)/cw, 2.0)) * crBoost * 0.88;
            col += sC2 * exp(-pow((wx - 880.0)/(cw*1.3), 2.0)) * crBoost * 0.95;
            col += sC3 * exp(-pow((wx - 1150.0)/cw, 2.0)) * crBoost * 0.85;

            // Era 2 Floating Glowing Jade Pendant & Golden Silk Stream over Water
            if (wx > 430.0 && wx < 670.0) {
              float dJade = length(vec2(wx - 550.0, y - (hor + 16.0 + sin(uTime * 1.6) * 2.5)));
              float ring = smoothstep(2.2, 0.4, abs(dJade - 4.2));
              col += vec3(0.55, 0.96, 0.86) * (ring * 1.15 + exp(-(dJade * dJade) / 140.0) * 0.45);
            }

            // Era 4 Moonlit Lone Boat + Warm Glowing Lantern Reflection!
            if (wx > 1030.0 && wx < 1220.0) {
              float bx = wx - 1120.0;
              float by = y - (hor + 18.0 + sin(uTime * 1.2) * 1.2);
              float hull = smoothstep(1.2, 0.0, abs(by - 0.012 * bx * bx)) * smoothstep(24.0, 18.0, abs(bx));
              col = mix(col, vec3(0.06, 0.07, 0.11), hull * 0.95);
              float dLan = length(vec2(bx + 12.0, by + 5.0));
              col += vec3(1.0, 0.74, 0.30) * (exp(-(dLan * dLan) / 28.0) * 1.35 + exp(-(bx + 12.0)*(bx + 12.0)/30.0) * smoothstep(0.0, 26.0, by) * 0.35);
            }
          }

          // Floating Firefly / Blossom / Ember Motes
          vec2 mCell = floor(vec2(wx * 0.06 + uTime * 0.25, y * 0.06 - uTime * 0.12));
          float mRnd = h2(mCell);
          if (mRnd > 0.965) {
            vec2 mf = fract(vec2(wx * 0.06 + uTime * 0.25, y * 0.06 - uTime * 0.12)) - 0.5;
            float mGlow = exp(-dot(mf, mf) * 24.0) * (0.5 + 0.5 * sin(uTime * 3.5 + mRnd * 40.0));
            col += sunC * mGlow * 1.3;
          }

          // Sparkle grains
          float sp = h2(floor(vec2(wx, y)) + floor(uTime * 6.0) * 0.13);
          if (sp > 0.9965) col += vec3(0.45);

          return clamp(col, 0.0, 1.5);
        }

        void main() {
          float pitch = max(4.0, floor(uRes.y / 148.0));
          float gw = uRes.x / pitch;
          float gh = uRes.y / pitch;
          vec2 pix = gl_FragCoord.xy;
          vec2 cellIdx = floor(pix / pitch);
          vec2 cellLocal = fract(pix / pitch) - 0.5;

          vec3 base = evalCell(cellIdx + 0.5, gw, gh, gh * 0.62);

          // Authentic Dotscape Circular Dot Mask (inner 0.36 / outer 0.64 / gap 0.42)
          float d = length(cellLocal);
          float k = clamp((0.64 - d) / (0.64 - 0.36), 0.0, 1.0);
          float dotMask = 0.42 + (1.0 - 0.42) * k * k * (3.0 - 2.0 * k);

          // Soft Luminous Bloom Extraction from Neighboring Bright Cells
          vec3 bloom = max(base - 0.58, 0.0);
          bloom += max(evalCell(cellIdx + vec2(1.5, 0.5), gw, gh, gh * 0.62) - 0.62, 0.0) * 0.45;
          bloom += max(evalCell(cellIdx + vec2(-0.5, 0.5), gw, gh, gh * 0.62) - 0.62, 0.0) * 0.45;
          bloom += max(evalCell(cellIdx + vec2(0.5, 1.5), gw, gh, gh * 0.62) - 0.62, 0.0) * 0.45;
          bloom += max(evalCell(cellIdx + vec2(0.5, -0.5), gw, gh, gh * 0.62) - 0.62, 0.0) * 0.45;

          vec3 finalCol = base * dotMask + bloom * 0.38;
          // Top/Bottom subtle antique scroll mounting border
          float vEdge = smoothstep(0.0, 0.025, vUv.y) * smoothstep(1.0, 0.975, vUv.y);
          finalCol *= mix(0.25, 1.0, vEdge);

          gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }

  resize(w, h, dpr) {
    this.mat.uniforms.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    this.mat.uniforms.uTime.value = elapsed;
    this.mat.uniforms.uScroll.value = clamp(localP, 0, 1);
    this.mat.uniforms.uPointer.value.copy(ptr);

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x060b16, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 6 · 月洞光锥与游丝暗阁 (Sleep-Well Spotted Portal + Jagged Light Cone
//          + 24 Crescent Dark Spheres + 56 Real OpenCV Gossamer Silk Contours!)
// ============================================================================
export class PortalSanctuaryAct {
  constructor(texLoader, maxAniso) {
    this.texLoader = texLoader;
    this.loadPromises = [];
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 80);
    this.camera.position.set(0, 0.1, 9.2);

    // 1. Spotted Cobalt-and-Indigo Curved Chamber Wall (Homage to Sleep Well Lamp Wall!)
    const wallTex = createSpottedGraphicTexture({
      bg: '#091836',
      spotA: '#133C7A',
      spotB: '#1A4EA0',
      speckle: '#F4EBD7',
      density: 110,
      seed: 601,
    });
    wallTex.repeat.set(4, 2);
    const wallMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 11.5, 13, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide })
    );
    wallMesh.position.set(0, 0, 1.5);
    this.scene.add(wallMesh);

    // Glowing Warm-Silk Moon Portal Recessed Behind Luoshen (Homage to Sleep Well Woman Portal!)
    this.moonPortal = new THREE.Mesh(
      new THREE.CircleGeometry(3.25, 64),
      new THREE.MeshBasicMaterial({ color: 0xf4ebd7 })
    );
    this.moonPortal.position.set(0, 0.25, -4.6);
    this.scene.add(this.moonPortal);

    const portalRim = new THREE.Mesh(
      new THREE.RingGeometry(3.22, 3.36, 64),
      new THREE.MeshBasicMaterial({ color: 0xe2b352, side: THREE.DoubleSide })
    );
    portalRim.position.set(0, 0.25, -4.52);
    this.scene.add(portalRim);

    // 2. 24 Floating Obsidian Spheres Rimmed with Warm-Silk Crescents (Signature Sleep Well Lamp Detail!)
    this.orbsGroup = new THREE.Group();
    this.scene.add(this.orbsGroup);
    this.orbs = [];
    const orbGeo = new THREE.SphereGeometry(0.36, 20, 16);
    const orbMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `
        varying vec3 vN, vV;
        void main(){
          vec3 N = normalize(vN);
          vec3 L = normalize(vec3(0.45, 0.75, 0.45));
          float fres = 1.0 - max(0.0, dot(N, normalize(vV)));
          float crescent = step(0.54, fres) * step(0.15, dot(N, L));
          vec3 darkCol = vec3(0.035, 0.055, 0.11);
          vec3 silkRim = vec3(0.96, 0.92, 0.84);
          vec3 goldRim = vec3(0.89, 0.70, 0.32);
          vec3 col = mix(darkCol, mix(silkRim, goldRim, smoothstep(0.75, 0.95, fres)), crescent);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const rad = 4.25 + (i % 4) * 1.15;
      const m = new THREE.Mesh(orbGeo, orbMat);
      let bx = Math.cos(ang) * rad * 1.28;
      const by = Math.sin(ang) * (2.6 + (i % 3) * 0.72);
      // Keep central halo zone clear of floating spheres
      if (Math.abs(bx) < 2.55) bx = (bx >= 0 ? 1 : -1) * (2.65 + (i % 3) * 0.45);
      const basePos = new THREE.Vector3(bx, by, -4.1 + (i % 4) * 0.65);
      m.position.copy(basePos);
      m.scale.setScalar(0.55 + (i % 5) * 0.25);
      this.orbsGroup.add(m);
      this.orbs.push({ mesh: m, base: basePos, phase: i * 0.8 });
    }

    // 3. Flat-Shaded Jagged-Edged Golden Light Cone Pouring from Above (Sleep Well Lamp Shader!)
    this.coneMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 1.0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime, uIntensity;
        varying vec2 vUv;
        void main(){
          float y = 1.0 - vUv.y; // 0 at top, 1 at bottom
          float halfW = mix(0.08, 0.46, y);
          float jag = sin(vUv.y * 58.0 + uTime * 1.4) * 0.012 + cos(vUv.y * 94.0 - uTime * 1.1) * 0.007;
          float dx = abs(vUv.x - 0.5);
          float inside = 1.0 - step(halfW + jag, dx);
          float botCut = 1.0 - smoothstep(0.86, 1.0, y);
          vec3 coneCol = mix(vec3(0.95, 0.84, 0.46), vec3(0.98, 0.91, 0.62), y);
          float alpha = inside * botCut * (0.28 + 0.14 * (1.0 - y)) * uIntensity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(coneCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lightCone = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 9.6), this.coneMat);
    this.lightCone.position.set(0, 0.35, -1.6);
    this.scene.add(this.lightCone);

    // 4. Floating Ethereal Luoshen (Static GPU Texture) + 56 Real OpenCV Gossamer Paths as 1 Pure-GPU Anti-Aliased Ribbon Mesh!
    // ZERO per-frame Canvas2D shadowBlur, ZERO CPU->GPU texture uploads -> Locked 60/120fps silky silk drawing!
    this.luoshenGroup = new THREE.Group();
    this.luoshenGroup.position.set(0, -0.25, -0.4);
    this.scene.add(this.luoshenGroup);

    const luoshenTex = texLoader.load('./assets/sanctuary/mid_luoshen_direct.webp');
    luoshenTex.colorSpace = THREE.SRGBColorSpace;
    luoshenTex.anisotropy = maxAniso;
    this.luoshenMat = new THREE.MeshBasicMaterial({
      map: luoshenTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    const PLANE_W = 3.85;
    const PLANE_H = 5.15;
    this.luoshenPlane = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_W, PLANE_H), this.luoshenMat);
    this.luoshenGroup.add(this.luoshenPlane);

    this.silkRibbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSilkK: { value: 0 },
      },
      vertexShader: `
        attribute float aU;
        attribute float aAcross;
        attribute float aPathId;
        attribute vec2 aNormPos;
        varying float vU;
        varying float vAcross;
        varying float vPathId;
        varying vec2 vNormPos;
        void main() {
          vU = aU;
          vAcross = aAcross;
          vPathId = aPathId;
          vNormPos = aNormPos;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uSilkK;
        varying float vU, vAcross, vPathId;
        varying vec2 vNormPos;

        void main() {
          // Gently keep glowing contour lines off Luoshen's serene face/eyes oval
          vec2 faceD = (vNormPos - vec2(0.486, 0.165)) / vec2(0.068, 0.064);
          float faceKeepClear = smoothstep(0.72, 1.32, length(faceD));
          if (faceKeepClear < 0.02) discard;

          // Smooth progressive scroll drawing along each of the 56 Gu Kaizhi silk contours
          float stagger = mod(vPathId, 9.0) * 0.028;
          float drawLimit = clamp(uSilkK * 1.44 - stagger, 0.12, 1.04);
          float reveal = 1.0 - smoothstep(drawLimit - 0.06, drawLimit, vU);
          if (reveal < 0.01) discard;

          // Traveling luminous silk filament pulse (春蚕吐丝)
          float spd = 0.24 + mod(vPathId, 5.0) * 0.036;
          float head = mod(uTime * spd + vPathId * 0.17, 1.38) - 0.16;
          float distToHead = head - vU;
          float trail = smoothstep(0.36, 0.0, distToHead) * smoothstep(-0.04, 0.02, distToHead);
          float pulse = sin(clamp(1.0 - distToHead / 0.36, 0.0, 1.0) * 3.14159) * step(0.0, distToHead) * step(distToHead, 0.36);

          // Anti-aliased silky cross-section: fine antique-gold core + warm gossamer halo
          float absA = abs(vAcross);
          float core = exp(-(absA * absA) * 16.0);
          float aura = exp(-(absA * absA) * 3.6) * 0.50;

          vec3 baseGold = vec3(0.90, 0.70, 0.32);
          vec3 hotCore = vec3(1.00, 0.95, 0.78);
          vec3 col = mix(baseGold, hotCore, clamp(core * 0.58 + pulse * 0.72, 0.0, 1.0));

          float intensity = (0.30 + 0.80 * pulse) * core + (0.16 + 0.48 * trail) * aura;
          float endFade = smoothstep(0.0, 0.04, vU) * smoothstep(1.0, 0.96, vU);
          float alpha = clamp(intensity * reveal * endFade * faceKeepClear, 0.0, 1.0);
          if (alpha < 0.01) discard;

          gl_FragColor = vec4(col * (0.94 + pulse * 0.42), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.loadPromises.push(
      fetch('./assets/sanctuary/luoshen_silk_paths.json')
        .then((r) => r.json())
        .then((d) => {
          const paths = d.paths || [];
          const ribbonMesh = this._buildGPUSilkRibbons(paths, PLANE_W, PLANE_H);
          if (ribbonMesh) {
            ribbonMesh.position.z = 0.03;
            this.luoshenGroup.add(ribbonMesh);
          }
        })
        .catch(() => {})
    );

    // 5. Suspended Floating Jade Bi Pendant + 3-Frame Wild Geese
    this.jadeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({ map: texLoader.load('./assets/sanctuary/relic_jade.webp'), transparent: true, depthWrite: false })
    );
    this.jadeMesh.position.set(-2.35, -0.3, 0.6);
    this.scene.add(this.jadeMesh);

    this.birdTexs = [
      texLoader.load('./assets/sanctuary/bird_f1.webp'),
      texLoader.load('./assets/sanctuary/bird_f2.webp'),
      texLoader.load('./assets/sanctuary/bird_f3.webp'),
    ];
    this.birds = [];
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.birdTexs[i % 3], transparent: true, depthWrite: false, opacity: 0.92 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.65), mat);
      this.scene.add(m);
      this.birds.push({ mesh: m, mat, bx: -4.2 + i * 2.1, by: 1.55 + (i % 3) * 0.65, bz: -2.6 + (i % 2) * 1.4, phase: i * 1.3 });
    }
  }

  _buildGPUSilkRibbons(paths, planeW, planeH) {
    const positions = [];
    const uList = [];
    const acrossList = [];
    const pathIdList = [];
    const normPosList = [];
    const indices = [];
    const halfWidth = 0.0175;
    let vertOffset = 0;

    for (let pIdx = 0; pIdx < paths.length; pIdx++) {
      const pts = paths[pIdx];
      const n = pts.length;
      if (n < 4) continue;

      // Convert normalized [0..1] image coords to Luoshen local plane space
      const worldPts = pts.map(([nx, ny]) => [
        (nx - 0.5) * planeW,
        (0.5 - ny) * planeH,
      ]);

      let lastTx = 1;
      let lastTy = 0;
      for (let i = 0; i < n; i++) {
        const [x, y] = worldPts[i];
        const [origNx, origNy] = pts[i];
        const prev = worldPts[Math.max(0, i - 1)];
        const next = worldPts[Math.min(n - 1, i + 1)];
        let tx = next[0] - prev[0];
        let ty = next[1] - prev[1];
        const len = Math.hypot(tx, ty);
        if (len < 1e-4) {
          tx = lastTx;
          ty = lastTy;
        } else {
          tx /= len;
          ty /= len;
          lastTx = tx;
          lastTy = ty;
        }
        // Normal perpendicular to curve
        const nx = -ty;
        const ny = tx;
        const u = i / (n - 1);

        positions.push(x - nx * halfWidth, y - ny * halfWidth, 0);
        positions.push(x + nx * halfWidth, y + ny * halfWidth, 0);
        uList.push(u, u);
        acrossList.push(-1.0, 1.0);
        pathIdList.push(pIdx, pIdx);
        normPosList.push(origNx, origNy, origNx, origNy);

        if (i < n - 1) {
          const a = vertOffset + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
      }
      vertOffset += n * 2;
    }

    if (indices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aU', new THREE.Float32BufferAttribute(uList, 1));
    geo.setAttribute('aAcross', new THREE.Float32BufferAttribute(acrossList, 1));
    geo.setAttribute('aPathId', new THREE.Float32BufferAttribute(pathIdList, 1));
    geo.setAttribute('aNormPos', new THREE.Float32BufferAttribute(normPosList, 2));
    geo.setIndex(indices);
    return new THREE.Mesh(geo, this.silkRibbonMat);
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    const silkK = smoothstep(0.05, 0.68, localP);
    this.luoshenMat.opacity = 0.94 - silkK * 0.24;
    this.silkRibbonMat.uniforms.uTime.value = elapsed;
    this.silkRibbonMat.uniforms.uSilkK.value = silkK;

    this.coneMat.uniforms.uTime.value = elapsed;
    this.coneMat.uniforms.uIntensity.value = 0.72 + Math.sin(localP * Math.PI) * 0.45;

    this.camera.position.set(
      ptr.x * 0.85 + Math.sin(localP * Math.PI) * 0.4,
      0.15 - ptr.y * 0.45,
      lerp(9.6, 6.8, localP) + Math.max(0, 1.45 - this.camera.aspect) * 2.2
    );
    this.camera.lookAt(0, 0.05, -1.2);

    this.luoshenGroup.position.y = -0.22 + Math.sin(elapsed * 1.1) * 0.14;
    this.jadeMesh.position.y = -0.2 + Math.sin(elapsed * 1.45 + 1.2) * 0.22;
    this.jadeMesh.rotation.z = Math.sin(elapsed * 0.65) * 0.14;

    for (const o of this.orbs) {
      o.mesh.position.y = o.base.y + Math.sin(elapsed * 0.85 + o.phase) * 0.22;
      o.mesh.position.x = o.base.x + Math.cos(elapsed * 0.6 + o.phase) * 0.12;
    }

    // Slow-motion gliding wild geese across the moonlit portal
    for (const b of this.birds) {
      const f = Math.floor((elapsed * 2.4 + b.phase) % 3);
      b.mat.map = this.birdTexs[f];
      const xLoop = (((b.bx - elapsed * 0.55 - localP * 3.0 + 7) % 14) + 14) % 14 - 7;
      b.mesh.position.set(xLoop, b.by + Math.sin(elapsed * 1.4 + b.phase) * 0.16, b.bz);
    }

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x091836, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 7 · 星河游丝长廊 (Sleep-Well Ch.07 3D Golden Tube + 6 Floating Silk Plates!)
// ============================================================================
export class StarrySilkLineAct {
  constructor(texLoader, maxAniso) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 140);
    this.camera.position.set(0, 0, 11.5);

    this.world = new THREE.Group();
    this.scene.add(this.world);

    // 1. Continuous 3D Golden Gossamer Curve (Fragment Discard Progressive Draw!)
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      pts.push(new THREE.Vector3(
        -5 + t * 56,
        Math.sin(t * Math.PI * 5.0) * 2.1 + Math.cos(t * Math.PI * 2.2) * 0.7,
        Math.cos(t * Math.PI * 4.2) * 1.8 - 1.2
      ));
    }
    this.curve = new THREE.CatmullRomCurve3(pts);
    this.tubeMat = new THREE.ShaderMaterial({
      uniforms: { uProgress: { value: 0.05 }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uProgress, uTime; varying vec2 vUv;
        void main(){
          if (vUv.x > uProgress) discard;
          float tip = smoothstep(uProgress - 0.04, uProgress, vUv.x);
          float pulse = 0.80 + 0.20 * sin(vUv.x * 52.0 - uTime * 3.4);
          vec3 col = mix(vec3(0.89, 0.70, 0.32), vec3(1.0, 0.96, 0.80), tip);
          gl_FragColor = vec4(col * (1.0 + tip * 0.85) * pulse, 0.96);
        }
      `,
      transparent: true,
    });
    this.world.add(new THREE.Mesh(new THREE.TubeGeometry(this.curve, 360, 0.052, 8, false), this.tubeMat));

    // Glowing comet orb tracking the drawing tip
    const glowTex = createSoftGlowTexture('rgba(255,250,225,1)', 'rgba(226,179,82,0.55)');
    this.tipSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tipSprite.scale.set(1.4, 1.4, 1);
    this.world.add(this.tipSprite);

    // 2. 6 Floating Curved Silk Painting Panels Positioned Along the Golden Line!
    this.plates = [];
    const plateVS = `
      uniform float uTime, uSeed; varying vec2 vUv;
      void main(){
        vUv=uv; vec3 p=position;
        p.z += sin(p.x * 1.1 + uTime * 1.35 + uSeed) * 0.14 + cos(p.y * 1.2 - uTime * 0.9 + uSeed) * 0.08;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }
    `;
    const plateFS = `
      uniform sampler2D uMap; uniform float uAlpha; varying vec2 vUv;
      void main(){
        vec3 rgb = texture2D(uMap, vUv).rgb;
        // Delicate antique gold border hairline inside edge
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float rim = smoothstep(0.022, 0.012, edge);
        rgb = mix(rgb, vec3(0.89, 0.70, 0.32), rim * 0.85);
        gl_FragColor = vec4(rgb, uAlpha);
      }
    `;

    for (let i = 0; i < 6; i++) {
      const t = 0.09 + (i / 5) * 0.82;
      const anchor = this.curve.getPointAt(t);
      const tex = texLoader.load(`./assets/plates/plate_0${i + 1}.webp`);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;

      const mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uSeed: { value: i * 1.9 }, uAlpha: { value: 1.0 } },
        vertexShader: plateVS,
        fragmentShader: plateFS,
        transparent: true,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.75, 18, 12), mat);
      const ySign = i % 2 === 0 ? 1 : -1;
      const basePos = new THREE.Vector3(anchor.x, anchor.y * 0.45 + ySign * 0.95, anchor.z + 1.2);
      mesh.position.copy(basePos);
      this.world.add(mesh);
      this.plates.push({ mesh, mat, basePos, t, phase: i * 1.3 });
    }

    // 3. Starry Indigo Cosmos Motes
    const starCount = 460;
    const sp = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      sp[i * 3] = -14 + Math.random() * 78;
      sp[i * 3 + 1] = (Math.random() - 0.5) * 16;
      sp[i * 3 + 2] = -8 + Math.random() * 10;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.world.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xf4ebd7, size: 0.085, transparent: true, opacity: 0.72 })));
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    const drawP = clamp(0.04 + localP * 0.96, 0.04, 1.0);
    this.tubeMat.uniforms.uProgress.value = drawP;
    this.tubeMat.uniforms.uTime.value = elapsed;

    const tipPt = this.curve.getPointAt(drawP);
    this.tipSprite.position.copy(tipPt);

    // Camera smoothly tracks along the golden line with graceful parallax
    const camX = lerp(-2.0, 48.0, localP);
    const camY = Math.sin(localP * Math.PI * 3.0) * 0.65 - ptr.y * 0.55;
    this.camera.position.set(camX + ptr.x * 0.75, camY, 10.2 + Math.max(0, 1.5 - this.camera.aspect) * 3.0);
    this.camera.lookAt(camX + 0.8, camY * 0.45, 0);

    for (const pl of this.plates) {
      pl.mat.uniforms.uTime.value = elapsed;
      const appear = smoothstep(pl.t - 0.14, pl.t - 0.02, drawP);
      pl.mat.uniforms.uAlpha.value = appear;
      pl.mesh.position.y = pl.basePos.y + Math.sin(elapsed * 0.9 + pl.phase) * 0.14 - (1 - appear) * 0.9;
      pl.mesh.rotation.y = clamp((camX - pl.basePos.x) * 0.045, -0.35, 0.35) + ptr.x * 0.12;
      pl.mesh.rotation.x = -ptr.y * 0.08;
    }

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x060e20, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 8 · 紫檀木轴 · 物理卷轴收合 (Warm Raw Silk Paper + Physical Rosewood Roller!)
// ============================================================================
export class RollerFinaleAct {
  constructor(texLoader) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const artTex = texLoader.load('./assets/sanctuary/bg_scroll_trilogy.webp');
    artTex.colorSpace = THREE.SRGBColorSpace;

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tArt: { value: artTex },
        uPhase: { value: 0.15 },
        uTime: { value: 0 },
        uAspect: { value: 16 / 9 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        uniform sampler2D tArt;
        uniform float uPhase, uTime, uAspect;
        varying vec2 vUv;

        void main() {
          // Warm Raw Silk Art-Book Backdrop (#F4EBD7) with subtle cobalt hairline framing
          vec3 paper = vec3(0.957, 0.922, 0.843);
          float px = abs(vUv.x - 0.5);
          float py = abs(vUv.y - 0.5);

          // Centered horizontal scroll window (x: 0.10..0.90, y: 0.22..0.78)
          vec2 boxMin = vec2(0.09, 0.21);
          vec2 boxMax = vec2(0.91, 0.79);

          if (vUv.x < boxMin.x || vUv.x > boxMax.x || vUv.y < boxMin.y || vUv.y > boxMax.y) {
            // Subtle architectural cobalt frame outside scroll
            float border = smoothstep(0.004, 0.0, abs(max(px - 0.435, py - 0.315)));
            vec3 outCol = mix(paper, vec3(0.07, 0.26, 0.54), border * 0.25);
            gl_FragColor = vec4(outCol, 1.0);
            return;
          }

          vec2 uv = (vUv - boxMin) / (boxMax - boxMin);
          float p = clamp(uPhase, 0.04, 0.92);
          float radius = mix(0.038, 0.064, p);
          float axisX = mix(0.07, 0.34, p);
          float leftEdge = axisX - radius;
          float foldX = axisX + radius;
          float mountMargin = 0.085;
          bool inKnob = (uv.y < mountMargin || uv.y > 1.0 - mountMargin);
          vec3 col;

          if (uv.x > foldX) {
            float d = uv.x - foldX;
            vec2 suv = vec2(clamp(uv.x * 0.92 + 0.04, 0.001, 0.999), clamp((uv.y - mountMargin) / (1.0 - 2.0 * mountMargin), 0.001, 0.999));
            col = texture2D(tArt, suv).rgb;
            if (inKnob) {
              col = vec3(0.84, 0.77, 0.62) + sin(uv.x * 240.0 + uv.y * 160.0) * 0.015;
            }
            col *= 1.0 - exp(-d * 18.0) * 0.44;
          } else if (uv.x >= leftEdge) {
            float dx = clamp((uv.x - axisX) / max(0.0001, radius), -1.0, 1.0);
            float nz = sqrt(max(0.0, 1.0 - dx * dx));
            float theta = asin(dx);
            float light = clamp(dot(normalize(vec3(dx, 0.08, nz)), normalize(vec3(0.42, 0.16, 0.89))), 0.0, 1.0);
            float spec = pow(clamp(dot(normalize(vec3(dx, 0.0, nz)), normalize(vec3(0.32, 0.12, 0.94))), 0.0, 1.0), 14.0);
            if (inKnob) {
              vec3 rosewood = vec3(0.34, 0.14, 0.09) + sin(uv.y * 220.0 + dx * 6.0) * 0.03;
              float tip = smoothstep(mountMargin * 0.48, mountMargin * 0.12, min(uv.y, 1.0 - uv.y));
              vec3 jadeCap = vec3(0.86, 0.83, 0.72);
              col = mix(rosewood, jadeCap, tip * 0.88) * (0.44 + 0.78 * light) + vec3(0.28, 0.23, 0.18) * spec;
            } else {
              float arc = (1.570796 - theta) * radius;
              vec2 wuv = vec2(clamp((foldX + arc * 0.72) * 0.92 + 0.04, 0.001, 0.999), clamp((uv.y - mountMargin) / (1.0 - 2.0 * mountMargin), 0.001, 0.999));
              vec3 painted = texture2D(tArt, wuv).rgb;
              float backBlend = smoothstep(0.22, -0.58, dx);
              vec3 silkBack = vec3(0.88, 0.81, 0.66) + sin(theta * 5.0 + p * 28.0) * 0.022;
              vec3 surf = mix(painted, silkBack, backBlend * 0.88);
              col = surf * (0.42 + 0.72 * light) + vec3(0.18, 0.15, 0.11) * spec;
            }
          } else {
            // Revealed deep indigo silk mat beneath the rolling scroll (vivid high-contrast reveal!)
            float distLeft = leftEdge - uv.x;
            float grain = sin(uv.x * 180.0 + sin(uv.y * 12.0) * 1.4) * 0.008;
            vec3 matCol = vec3(0.047, 0.102, 0.200) + grain;
            matCol *= 1.0 - exp(-distLeft * 20.0) * 0.55;
            col = matCol;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }

  resize(w, h) {
    this.mat.uniforms.uAspect.value = w / Math.max(1, h);
  }

  render(renderer, targetRT, dt, elapsed, localP) {
    this.mat.uniforms.uPhase.value = smoothstep(0.06, 0.96, localP);
    this.mat.uniforms.uTime.value = elapsed;

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0xf4ebd7, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}
