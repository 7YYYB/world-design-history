import * as THREE from 'three';
import { createSilkWeaveMaps, createStudioEnv } from './procedural-textures.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-5, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function buildCylinderBetween(pA, pB, rTop, rBot, segs = 10) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const geom = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  geom.applyQuaternion(quat);
  geom.translate(mid.x, mid.y, mid.z);
  return geom;
}

// ============================================================================
// ACT 1 · 演播室 360° 白描环卷 (Fused from b3a00ed2 Media Room)
// ============================================================================
export class MediaRoomAct {
  constructor(renderer, texLoader, maxAniso) {
    this.renderer = renderer;
    this.texLoader = texLoader;
    this.maxAniso = maxAniso;
    this.loadPromises = [];

    const FLOOR_Y = -1.56;
    const SCROLL_RADIUS = 5.35;
    const SCROLL_HEIGHT = 3.10;
    const SCROLL_Y = 0.54;
    const CAROUSEL_CENTER_Z = 0.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
    this.baseCam = new THREE.Vector3(0, 0.34, 9.75);
    this.baseLook = new THREE.Vector3(0, -0.10, -0.25);

    this.propNormalRT = new THREE.WebGLRenderTarget(64, 64, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });

    // 1. Glossy Dark Studio Floor with Live Rotating Mineral Reflections
    this.refPos = Array.from({ length: 8 }, () => new THREE.Vector3());
    this.refCol = Array.from({ length: 8 }, () => new THREE.Vector3());
    this.PLATE_COLORS = [
      new THREE.Vector3(0.84, 0.66, 0.39),
      new THREE.Vector3(0.78, 0.71, 0.56),
      new THREE.Vector3(0.46, 0.74, 0.62),
      new THREE.Vector3(0.84, 0.62, 0.42),
      new THREE.Vector3(0.76, 0.54, 0.46),
      new THREE.Vector3(0.44, 0.68, 0.70),
      new THREE.Vector3(0.82, 0.68, 0.44),
      new THREE.Vector3(0.56, 0.70, 0.54),
    ];

    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRefPos: { value: this.refPos },
        uRefCol: { value: this.refCol },
      },
      vertexShader: `varying vec3 vWP; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uRefPos[8]; uniform vec3 uRefCol[8]; varying vec3 vWP;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float noise2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
        float csh(vec2 p,vec2 c,vec2 r,float s){ vec2 q=(p-c)/r; return 1.0-s*exp(-dot(q,q)*1.9); }
        void main(){
          vec2 xz=vWP.xz;
          float sheen=0.78+0.22*noise2(xz*1.15)+0.08*noise2(xz*4.2+7.1);
          vec3 col=vec3(0.030,0.044,0.078);
          float cGlow=exp(-dot((xz-vec2(-0.95,0.25))*vec2(0.28,0.58),(xz-vec2(-0.95,0.25))*vec2(0.28,0.58)));
          float rWarm=exp(-dot((xz-vec2(1.95,0.42))*vec2(0.36,0.64),(xz-vec2(1.95,0.42))*vec2(0.36,0.64)));
          col += vec3(0.18,0.19,0.22)*cGlow*sheen*0.85 + vec3(0.30,0.19,0.09)*rWarm*sheen*0.82;
          for(int i=0;i<8;i++){
            vec3 sp=uRefPos[i];
            vec2 tgt=mix(sp.xz, vec2(sp.x*0.46,0.55), 0.44);
            vec2 d=(xz-tgt)*vec2(0.48,0.78);
            col += uRefCol[i]*exp(-dot(d,d)*1.15)*smoothstep(2.4,-1.5,sp.z)*sheen*0.36;
          }
          col *= csh(xz,vec2(0.0,-0.08),vec2(0.95,0.65),0.72)
               * csh(xz,vec2(-1.22,-0.20),vec2(0.85,0.55),0.65)
               * csh(xz,vec2(1.22,-0.18),vec2(0.85,0.55),0.65)
               * csh(xz,vec2(-2.90,1.45),vec2(0.95,0.52),0.70)
               * csh(xz,vec2(2.85,1.62),vec2(0.75,0.46),0.68);
          float vig=1.0-smoothstep(0.46,1.12,length(xz*vec2(0.115,0.18)));
          gl_FragColor=vec4(mix(vec3(0.028,0.045,0.088), col, vig), 1.0);
        }
      `,
    });
    this.floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.floorMat);
    this.floorMesh.rotation.x = -Math.PI * 0.5;
    this.floorMesh.position.set(0, FLOOR_Y, -1.5);
    this.scene.add(this.floorMesh);

    // 2. 360° Revolving Ancient Scroll Cylinder
    this.carousel = new THREE.Group();
    this.carousel.position.set(0, 0, CAROUSEL_CENTER_Z);
    this.carousel.rotation.y = 0.62 * Math.PI;
    this.scene.add(this.carousel);

    this.scrollMats = [];
    const scrollVS = `
      uniform float uTime; varying vec2 vUv; varying vec3 vWP; varying vec3 vCP; varying float vSl;
      void main(){
        vUv=uv; vec3 pos=position;
        float ang=atan(pos.x,pos.z);
        float w=sin(ang*5.0-uTime*0.52)*0.068+sin(ang*9.0+uTime*0.34)*0.026;
        vSl=5.0*0.068*cos(ang*5.0-uTime*0.52)+9.0*0.026*cos(ang*9.0+uTime*0.34);
        pos.xz+=normalize(pos.xz)*w;
        pos.y+=sin(ang*4.0+uTime*0.38)*0.022;
        vec4 wp=modelMatrix*vec4(pos,1.0); vWP=wp.xyz;
        vec4 cp=projectionMatrix*viewMatrix*wp; vCP=cp.xyw; gl_Position=cp;
      }
    `;
    const scrollFS = `
      uniform sampler2D uMap; varying vec2 vUv; varying vec3 vWP; varying vec3 vCP; varying float vSl;
      void main(){
        vec2 ndc=vCP.xy/max(0.0001,vCP.z);
        float ed=abs(ndc.x);
        float bp=0.0007+smoothstep(0.50,1.02,ed)*0.0055;
        vec3 rgb=texture2D(uMap,vUv).rgb*0.44
                +texture2D(uMap,clamp(vUv+vec2(bp,0.0),0.0,1.0)).rgb*0.16
                +texture2D(uMap,clamp(vUv-vec2(bp,0.0),0.0,1.0)).rgb*0.16
                +texture2D(uMap,clamp(vUv+vec2(0.0,bp),0.0,1.0)).rgb*0.12
                +texture2D(uMap,clamp(vUv-vec2(0.0,bp),0.0,1.0)).rgb*0.12;
        float cl=exp(-pow(ndc.x*1.05,2.0)*0.85);
        rgb*=mix(0.45,1.0,cl)+clamp(vSl*0.14,-0.05,0.08);
        float fil=exp(-pow((vUv.y-0.912)*58.0,2.0))+exp(-pow((vUv.y-0.088)*58.0,2.0));
        rgb+=vec3(0.15,0.11,0.05)*fil*cl;
        float alpha=smoothstep(0.65,-1.65,vWP.z)*(1.0-smoothstep(0.72,1.08,ed)*0.45)*mix(0.35,1.0,smoothstep(0.0,0.045,vUv.y)*smoothstep(1.0,0.955,vUv.y));
        if(alpha<0.015) discard;
        gl_FragColor=vec4(rgb,alpha);
      }
    `;

    const tileThetas = [1.5 * Math.PI, 1.0 * Math.PI, 0.5 * Math.PI, 0.0];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: null }, uTime: { value: 0 } },
        vertexShader: scrollVS,
        fragmentShader: scrollFS,
        transparent: true,
        side: THREE.DoubleSide,
      });
      this.loadPromises.push(new Promise((res) => {
        texLoader.load(`./assets/studio/ancient_scroll_${i}.webp`, (t) => {
          t.colorSpace = THREE.NoColorSpace;
          t.anisotropy = maxAniso;
          mat.uniforms.uMap.value = t;
          res();
        }, undefined, () => res());
      }));
      const geom = new THREE.CylinderGeometry(SCROLL_RADIUS, SCROLL_RADIUS, SCROLL_HEIGHT, 44, 6, true, tileThetas[i], Math.PI * 0.5);
      const uv = geom.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, 1.0 - uv.getX(k));
      const m = new THREE.Mesh(geom, mat);
      m.position.y = SCROLL_Y;
      this.carousel.add(m);
      this.scrollMats.push(mat);
    }

    // 3. Dual-Pass Normal+ID Sobel White-Line 3D Props
    this.propsGroup = new THREE.Group();
    this.scene.add(this.propsGroup);
    this.propMeshes = [];

    const normVS = `varying vec3 vVN; void main(){ vVN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
    const normFS = `uniform float uId; varying vec3 vVN; void main(){ gl_FragColor=vec4(normalize(vVN)*0.5+0.5, uId/255.0); }`;
    const sobelVS = `varying vec3 vVN; void main(){ vVN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
    const sobelFS = `
      uniform sampler2D tNormal; uniform vec2 uRes; uniform float uStep; uniform float uSoft;
      varying vec3 vVN;
      float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      float edge(vec2 uv,float r){
        vec2 t=r/uRes;
        vec4 tl=texture2D(tNormal,uv+vec2(-t.x,t.y)),tc=texture2D(tNormal,uv+vec2(0.,t.y)),tr=texture2D(tNormal,uv+vec2(t.x,t.y));
        vec4 ml=texture2D(tNormal,uv+vec2(-t.x,0.)),mr=texture2D(tNormal,uv+vec2(t.x,0.));
        vec4 bl=texture2D(tNormal,uv+vec2(-t.x,-t.y)),bc=texture2D(tNormal,uv+vec2(0.,-t.y)),br=texture2D(tNormal,uv+vec2(t.x,-t.y));
        vec4 gx=-tl-2.*ml-bl+tr+2.*mr+br; vec4 gy=-tl-2.*tc-tr+bl+2.*bc+br;
        return length(gx.rgb)+length(gy.rgb)+(abs(gx.a)+abs(gy.a))*3.0;
      }
      void main(){
        vec2 uv=gl_FragCoord.xy/uRes;
        vec2 jit=vec2(hash12(vec2(uStep*7.3,floor(gl_FragCoord.y*0.08)))-0.5, hash12(vec2(floor(gl_FragCoord.x*0.08),uStep*11.7))-0.5)*(0.75/uRes);
        float e1=edge(uv,mix(0.95,1.85,uSoft)), e2=edge(uv+jit,mix(0.55,1.25,uSoft));
        float ln=clamp(smoothstep(0.65,1.85,e1)*0.88+smoothstep(0.70,1.90,e2)*0.38,0.0,1.0)*mix(1.0,0.45,uSoft);
        float ndotl=max(0.0,dot(normalize(vVN),normalize(vec3(-0.35,0.72,0.58))));
        float hatch=step(0.55,0.5+0.5*sin((gl_FragCoord.x+gl_FragCoord.y)*0.78+uStep*3.1))*smoothstep(0.28,0.92,ndotl)*0.065;
        gl_FragColor=vec4(mix(vec3(0.036,0.048,0.082)+vec3(hatch), vec3(0.96,0.93,0.85), ln), 1.0);
      }
    `;

    const addProp = (parent, geom, id, soft = 0) => {
      const nMat = new THREE.ShaderMaterial({ uniforms: { uId: { value: id } }, vertexShader: normVS, fragmentShader: normFS });
      const sMat = new THREE.ShaderMaterial({
        uniforms: { tNormal: { value: this.propNormalRT.texture }, uRes: { value: new THREE.Vector2(64, 64) }, uStep: { value: 0 }, uSoft: { value: soft } },
        vertexShader: sobelVS,
        fragmentShader: sobelFS,
      });
      const m = new THREE.Mesh(geom, sMat);
      m.userData.nMat = nMat;
      m.userData.sMat = sMat;
      parent.add(m);
      this.propMeshes.push(m);
      return m;
    };

    // Table + Wei-Jin Ear-Cup + Standing Jade Bi
    const tbl = new THREE.Group();
    tbl.position.set(0, 0, -0.10);
    this.propsGroup.add(tbl);
    addProp(tbl, new THREE.CylinderGeometry(0.92, 0.90, 0.065, 36), 10).position.y = -0.6125;
    addProp(tbl, new THREE.CylinderGeometry(0.105, 0.14, 0.88, 18), 11).position.y = -1.1025;
    addProp(tbl, new THREE.CylinderGeometry(0.32, 0.52, 0.075, 28), 12).position.y = FLOOR_Y + 0.0375;
    addProp(tbl, new THREE.CylinderGeometry(0.055, 0.036, 0.125, 14), 13).position.set(-0.34, -0.5175, 0.14);
    const jade = addProp(tbl, new THREE.TorusGeometry(0.068, 0.022, 10, 22), 15);
    jade.position.set(0.32, -0.485, 0.08);
    jade.rotation.y = -0.35;

    // Boom pole & mic
    addProp(this.propsGroup, buildCylinderBetween(new THREE.Vector3(-4.55, 0.88, 1.45), new THREE.Vector3(0.75, 2.38, 0.12), 0.018, 0.024, 8), 20);
    addProp(this.propsGroup, buildCylinderBetween(new THREE.Vector3(-0.18, 2.11, 0.34), new THREE.Vector3(-0.08, 1.54, 0.16), 0.012, 0.012, 8), 21);
    addProp(this.propsGroup, buildCylinderBetween(new THREE.Vector3(-0.15, 1.56, 0.16), new THREE.Vector3(-0.02, 1.24, 0.06), 0.048, 0.042, 12), 22);

    // Foreground Tripod + Cinema Camera
    const fgCam = new THREE.Group();
    fgCam.position.set(0.72, 0, 2.15);
    this.propsGroup.add(fgCam);
    [new THREE.Vector3(-0.32, FLOOR_Y, 0.22), new THREE.Vector3(0.42, FLOOR_Y, 0.16), new THREE.Vector3(-0.04, FLOOR_Y, -0.40)].forEach((f, idx) => {
      addProp(fgCam, buildCylinderBetween(new THREE.Vector3(0, -0.54, 0), f, 0.02, 0.014, 8), 30 + idx);
    });
    const camH = new THREE.Group();
    camH.position.set(0, -0.44, 0);
    camH.rotation.y = -0.62;
    fgCam.add(camH);
    addProp(camH, new THREE.BoxGeometry(0.22, 0.19, 0.34), 35).position.set(0, 0.05, 0);
    const lens = addProp(camH, new THREE.CylinderGeometry(0.065, 0.06, 0.18, 14), 37);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, 0.04, 0.24);

    // 4. 7fps Line-Boiling Wei-Jin Cast
    this.charsGroup = new THREE.Group();
    this.scene.add(this.charsGroup);
    this.charMats = [];
    const charVS = `
      uniform float uTime, uSeed; varying vec2 vUv;
      void main(){
        vUv=uv; vec3 p=position;
        float pin=smoothstep(0.04,0.88,uv.y);
        p.y+=sin(uTime*1.45+uSeed)*0.011*pin;
        p.x+=sin(uTime*0.85+uSeed*1.3)*0.014*pin;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }
    `;
    const charFS = `
      uniform sampler2D uMap; uniform float uStep, uSeed; varying vec2 vUv;
      void main(){
        vec2 boil=vec2(sin(uStep*19.7+vUv.y*16.0+uSeed), cos(uStep*23.1+vUv.x*13.0+uSeed*1.7))*0.0009;
        vec4 tx=texture2D(uMap, clamp(vUv+boil,0.0,1.0));
        if(tx.a<0.44) discard;
        vec4 ts=texture2D(uMap, clamp(vUv-boil*0.65,0.0,1.0));
        float line=max(tx.r, ts.r*0.65);
        float hatch=step(0.50,0.5+0.5*sin((gl_FragCoord.x+gl_FragCoord.y)*0.84+uStep*3.4))*(tx.g*0.095+tx.b*0.055);
        gl_FragColor=vec4(mix(vec3(0.030,0.044,0.078)+vec3(hatch), vec3(0.96,0.93,0.85), smoothstep(0.11,0.82,line)), 1.0);
      }
    `;

    this.loadPromises.push(
      fetch('./assets/studio/char_meta.json')
        .then((r) => r.json())
        .then((meta) => Promise.all([
          { key: 'cameraman', x: -2.42, z: 1.45, h: 2.62, seed: 1.1 },
          { key: 'luoshen', x: -1.12, z: -0.22, h: 2.08, seed: 2.7 },
          { key: 'caozhi', x: 1.12, z: -0.18, h: 2.12, seed: 4.3 },
          { key: 'producer', x: 2.48, z: 1.62, h: 2.70, seed: 6.1 },
        ].map((cfg) => new Promise((res) => {
          const info = meta[cfg.key];
          if (!info) return res();
          const fn = info.file.replace(/^assets\//, '');
          texLoader.load(`./assets/studio/${fn}`, (tex) => {
            tex.colorSpace = THREE.NoColorSpace;
            tex.anisotropy = maxAniso;
            const mat = new THREE.ShaderMaterial({
              uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uStep: { value: 0 }, uSeed: { value: cfg.seed } },
              vertexShader: charVS,
              fragmentShader: charFS,
              side: THREE.DoubleSide,
            });
            const m = new THREE.Mesh(new THREE.PlaneGeometry(cfg.h * info.aspect, cfg.h, 6, 10), mat);
            m.position.set(cfg.x, FLOOR_Y + cfg.h * 0.5, cfg.z);
            this.charsGroup.add(m);
            this.charMats.push(mat);
            res();
          }, undefined, () => res());
        }))))
        .catch(() => {})
    );
  }

  resize(w, h, dpr) {
    const rtW = Math.max(2, Math.floor(w * dpr));
    const rtH = Math.max(2, Math.floor(h * dpr));
    this.propNormalRT.setSize(rtW, rtH);
    for (const m of this.propMeshes) m.userData.sMat.uniforms.uRes.value.set(rtW, rtH);
    this.camera.aspect = w / Math.max(1, h);
    this.baseCam.z = 9.75 + Math.max(0, 1.56 - this.camera.aspect) * 3.8;
    this.camera.updateProjectionMatrix();
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    const stepTime = Math.floor(elapsed * 7.0) / 7.0;
    this.carousel.rotation.y -= dt * (0.095 + localP * 0.16);
    for (let i = 0; i < 8; i++) {
      const th = (0.125 + i * 0.25) * Math.PI + this.carousel.rotation.y;
      this.refPos[i].set(Math.sin(th) * 5.35, 0.5, 0.18 + Math.cos(th) * 5.35);
      this.refCol[i].copy(this.PLATE_COLORS[i]);
    }

    // Silky dolly forward straight toward the glowing heart of the ancient scroll as localP increases!
    const push = smoothstep(0.18, 1.0, localP);
    this.camera.position.set(
      this.baseCam.x + ptr.x * 0.65 * (1 - push * 0.5) + Math.sin(elapsed * 0.38) * 0.08,
      lerp(this.baseCam.y, 0.45, push) - ptr.y * 0.24,
      lerp(this.baseCam.z, 2.35, push)
    );
    this.camera.lookAt(
      this.baseLook.x + ptr.x * 0.14,
      lerp(this.baseLook.y, 0.42, push),
      lerp(this.baseLook.z, -5.2, push)
    );

    this.floorMat.uniforms.uTime.value = elapsed;
    for (const sm of this.scrollMats) sm.uniforms.uTime.value = elapsed;
    for (const m of this.propMeshes) m.userData.sMat.uniforms.uStep.value = stepTime;
    for (const cm of this.charMats) {
      cm.uniforms.uTime.value = elapsed;
      cm.uniforms.uStep.value = stepTime;
    }

    // Pass 1: Normal+ID buffer for Sobel props
    this.floorMesh.visible = false;
    this.carousel.visible = false;
    this.charsGroup.visible = false;
    for (const m of this.propMeshes) m.material = m.userData.nMat;
    renderer.setRenderTarget(this.propNormalRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);

    // Pass 2: Full studio to targetRT
    this.floorMesh.visible = true;
    this.carousel.visible = true;
    this.charsGroup.visible = true;
    for (const m of this.propMeshes) m.material = m.userData.sMat;
    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x070e1e, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 2 · 烟水星尘 · 精致微粒游丝漩涡回廊 (26,000 Ultra-Fine Mineral Dust Vortex!)
// ============================================================================
export class SpottedTunnelAct {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 160);

    this.tunnelGroup = new THREE.Group();
    this.scene.add(this.tunnelGroup);

    // Deterministic RNG for museum-grade balanced distribution
    let seed = 42026;
    const rng = () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Six-Dynasties Mineral Pigment & Raw-Silk Dust Palette (Zero harsh neon RGB!)
    const palette = [
      new THREE.Color('#F6EFE0'), // warm raw silk ivory
      new THREE.Color('#E4BE6A'), // burnished antique gold dust
      new THREE.Color('#6FC4B8'), // misty celadon / malachite
      new THREE.Color('#5085C8'), // deep river azurite
      new THREE.Color('#D4825A'), // whisper cinnabar-amber ember
    ];
    const weights = [0.40, 0.34, 0.16, 0.08, 0.02];

    const pickColor = () => {
      const r = rng();
      let acc = 0;
      for (let k = 0; k < weights.length; k++) {
        acc += weights[k];
        if (r <= acc) return palette[k];
      }
      return palette[0];
    };

    const LENGTH = 78.0;

    // 1. LAYER A: 28,000 Ultra-Fine Mineral-Pigment Particles Braided into 9 Luminous Spiral Vortex Streams
    const SHELL_COUNT = 28000;
    const pos = new Float32Array(SHELL_COUNT * 3);
    const col = new Float32Array(SHELL_COUNT * 3);
    const aMeta = new Float32Array(SHELL_COUNT * 4); // [angle, radius, size, phase]
    const ARMS = 9;

    for (let i = 0; i < SHELL_COUNT; i++) {
      const u = rng(); // 0 (front) -> 1 (deep horizon)
      const z = 4.0 - u * LENGTH;
      const arm = i % ARMS;

      // 90% concentrated tightly along 9 braided logarithmic spiral vortex rivers + 10% ambient starlight mist
      const isStream = rng() < 0.90;
      const spiralBase = (arm / ARMS) * Math.PI * 2 + u * Math.PI * 8.4;
      // Tight Gaussian centerline clustering so the 9 swirling particle currents read unmistakably!
      const gauss = (rng() + rng() + rng() - 1.5) / 1.5; // [-1, 1] peaked at 0
      const spread = isStream ? gauss * 0.17 : (rng() - 0.5) * Math.PI * 2;
      const ang = spiralBase + spread;

      // Multi-layered concentric vortex funnel shells filling the viewport with delicate spiral depth
      const layerOffset = (arm % 3) * 0.52;
      const radialSpread = isStream ? (rng() - 0.5) * 0.30 : rng() * 2.8;
      const baseR = isStream
        ? (1.65 + layerOffset + radialSpread)
        : (1.25 + radialSpread);
      const funnelTaper = 1.0 - u * 0.14;
      const rad = baseR * funnelTaper * (1.0 + 0.10 * Math.sin(u * Math.PI * 6.0 + arm));

      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = Math.sin(ang) * rad;
      pos[i * 3 + 2] = z;

      const c = pickColor();
      const bright = isStream ? (0.90 + rng() * 0.35) : (0.52 + rng() * 0.38);
      col[i * 3] = c.r * bright;
      col[i * 3 + 1] = c.g * bright;
      col[i * 3 + 2] = c.b * bright;

      // Razor-fine dust grain sizing (micro mineral powder + rare star pinpoint)
      aMeta[i * 4] = ang;
      aMeta[i * 4 + 1] = rad;
      aMeta[i * 4 + 2] = isStream ? (0.82 + Math.pow(rng(), 2.8) * 1.65) : (0.65 + rng() * 0.90);
      aMeta[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shellGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    shellGeo.setAttribute('aMeta', new THREE.BufferAttribute(aMeta, 4));

    this.particleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uCamZ: { value: 3.0 },
        uLocalP: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute vec4 aMeta; // angle, radius, size, phase
        uniform float uTime, uPixelRatio, uCamZ, uLocalP;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float z = position.z;
          // Silky continuous vortex rotation + gentle fluid wave shear along Z
          float swirlSpeed = 0.24 + (aMeta.z * 0.025);
          float wave = sin(z * 0.16 - uTime * 0.95 + aMeta.w * 0.5) * 0.18;
          float ang = aMeta.x + uTime * swirlSpeed + wave;
          float r = aMeta.y + cos(z * 0.22 + uTime * 0.72 + aMeta.w) * 0.11;

          float spineX = sin(-z * 0.095) * 0.82;
          float spineY = cos(-z * 0.082) * 0.52;

          vec3 p = vec3(
            spineX + cos(ang) * r,
            spineY + sin(ang) * r,
            z
          );

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = max(0.4, -mv.z);

          // Ultra-fine dust scale tightly capped so foreground stays silky fine (never chunky polka dots!)
          float twinkle = 0.78 + 0.22 * sin(uTime * 2.2 + aMeta.w * 3.5);
          float ptSize = aMeta.z * (29.0 / dist) * uPixelRatio * twinkle;
          gl_PointSize = clamp(ptSize, 1.15, 5.2 * uPixelRatio);

          // Luminous spiral ribbon visibility while keeping center smooth and non-clipping
          float nearFade = smoothstep(1.0, 4.4, dist);
          float farFade = 1.0 - smoothstep(26.0, 62.0, dist);
          float depthAtten = mix(0.95, 0.55, smoothstep(12.0, 42.0, dist));
          vAlpha = nearFade * farFade * depthAtten * (0.72 + 0.28 * twinkle);
          vColor = aColor;

          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          // Crisp silk-powder pinpoint + delicate glowing mist aura
          float core = exp(-r2 * 18.0);
          float halo = exp(-r2 * 7.2) * 0.42;
          float alpha = (core + halo) * vAlpha;
          if (alpha < 0.006) discard;
          vec3 col = vColor * (0.95 + core * 0.55);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.tunnelGroup.add(new THREE.Points(shellGeo, this.particleMat));

    // 2. LAYER B: 6,000 Ultra-Fine Drifting Silk & Gold Dust Motes Streaming Along the Vortex Core
    const DUST_COUNT = 6000;
    const dPos = new Float32Array(DUST_COUNT * 3);
    const dCol = new Float32Array(DUST_COUNT * 3);
    const dSeed = new Float32Array(DUST_COUNT * 3); // [phase, size, speed]
    for (let i = 0; i < DUST_COUNT; i++) {
      const u = rng();
      const ang = (i % 6) * (Math.PI / 3) + u * Math.PI * 5.0 + (rng() - 0.5) * 0.85;
      const rad = 0.42 + Math.pow(rng(), 0.78) * 1.95;
      dPos[i * 3] = Math.cos(ang) * rad;
      dPos[i * 3 + 1] = Math.sin(ang) * rad;
      dPos[i * 3 + 2] = 4.0 - u * LENGTH;

      const c = i % 3 === 0 ? palette[1] : (i % 3 === 1 ? palette[0] : palette[2]);
      dCol[i * 3] = c.r;
      dCol[i * 3 + 1] = c.g;
      dCol[i * 3 + 2] = c.b;

      dSeed[i * 3] = rng() * Math.PI * 2;
      dSeed[i * 3 + 1] = 0.52 + Math.pow(rng(), 2.2) * 0.95;
      dSeed[i * 3 + 2] = 0.9 + rng() * 1.6;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dCol, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 3));

    this.dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec3 aColor, aSeed;
        uniform float uTime, uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          // Gentle continuous spiral drift toward viewer
          float zRaw = position.z + mod(uTime * aSeed.z * 1.35, 78.0);
          float z = zRaw > 4.0 ? zRaw - 78.0 : zRaw;
          float spineX = sin(-z * 0.095) * 0.82;
          float spineY = cos(-z * 0.082) * 0.52;
          float rot = uTime * 0.30 + z * 0.04;
          float cs = cos(rot), sn = sin(rot);
          vec2 xy = vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs);
          float ph = aSeed.x + uTime * 0.65;
          vec3 p = vec3(
            spineX + xy.x + cos(ph) * 0.10,
            spineY + xy.y + sin(ph * 1.1) * 0.10,
            z
          );
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = max(0.4, -mv.z);
          gl_PointSize = clamp(aSeed.y * (19.0 / dist) * uPixelRatio, 0.75, 3.8 * uPixelRatio);
          vAlpha = smoothstep(1.2, 4.2, dist) * (1.0 - smoothstep(18.0, 50.0, dist)) * (0.24 + 0.24 * sin(uTime * 2.8 + aSeed.x * 5.0));
          vColor = aColor;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          float g = exp(-r2 * 22.0);
          gl_FragColor = vec4(vColor * 1.08, g * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.tunnelGroup.add(new THREE.Points(dustGeo, this.dustMat));

    // 3. LAYER C: 18 Whisper-Fine Translucent Helical Silk Filaments Weaving Along the Particle Currents
    this.filamentMats = [];
    const FILAMENTS = 18;
    for (let f = 0; f < FILAMENTS; f++) {
      const pts = [];
      const baseAng = (f / FILAMENTS) * Math.PI * 2;
      const rad = 1.85 + (f % 3) * 0.44;
      const twist = (f % 2 === 0 ? 1 : -1) * (3.2 + (f % 3) * 0.55);
      const segs = 128;
      const uArr = new Float32Array(segs + 1);
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const z = 4.0 - u * LENGTH;
        const ang = baseAng + u * Math.PI * twist;
        const r = rad * (1.0 - u * 0.16) * (1.0 + 0.08 * Math.sin(u * Math.PI * 5.0 + f));
        pts.push(new THREE.Vector3(
          Math.sin(-z * 0.095) * 0.82 + Math.cos(ang) * r,
          Math.cos(-z * 0.082) * 0.52 + Math.sin(ang) * r,
          z
        ));
        uArr[s] = u;
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      lineGeo.setAttribute('aU', new THREE.BufferAttribute(uArr, 1));
      const isGold = f % 3 !== 2;
      const fMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: f * 0.85 },
          uCol: { value: new THREE.Color(isGold ? '#E4BE6A' : '#6FC4B8') },
        },
        vertexShader: `
          attribute float aU;
          varying float vU;
          varying float vDist;
          void main() {
            vU = aU;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vDist = max(0.5, -mv.z);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uTime, uPhase;
          uniform vec3 uCol;
          varying float vU, vDist;
          void main() {
            float pulse = pow(0.5 + 0.5 * sin(vU * 26.0 - uTime * 2.1 + uPhase), 5.0);
            float fade = smoothstep(2.0, 6.5, vDist) * (1.0 - smoothstep(26.0, 58.0, vDist));
            float alpha = (0.07 + pulse * 0.30) * fade;
            if (alpha < 0.006) discard;
            gl_FragColor = vec4(uCol * (0.92 + pulse * 0.60), alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.tunnelGroup.add(new THREE.Line(lineGeo, fMat));
      this.filamentMats.push(fMat);
    }

    // 4. LAYER D: Silky Volumetric Vortex Eye Halo at Horizon (Smooth Concentric Ring, Zero Blown-Out White Blob!)
    this.portalMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uExpand: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime, uExpand;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          float ang = atan(c.y, c.x);

          // Delicate swirling silk-mist ring around a deep serene vortex eye
          float swirl = 0.5 + 0.5 * sin(ang * 3.0 - d * 10.0 + uTime * 1.2);
          float ringR = mix(0.28, 0.52, uExpand);
          float haloRing = exp(-pow((d - ringR) * 5.2, 2.0)) * (0.34 + 0.16 * swirl);
          float outerMist = exp(-d * d * 4.5) * 0.20;
          // Warm silk core only opens gently in final approach into Act 3's warm scroll
          float warmCore = smoothstep(0.32 + uExpand * 0.35, 0.0, d) * (0.08 + uExpand * 0.62);

          vec3 celadon = vec3(0.34, 0.68, 0.66);
          vec3 antiqueGold = vec3(0.89, 0.72, 0.38);
          vec3 rawSilk = vec3(0.95, 0.90, 0.80);

          vec3 col = celadon * outerMist + mix(celadon, antiqueGold, 0.58 + 0.32 * swirl) * haloRing + rawSilk * warmCore;
          float alpha = clamp(outerMist + haloRing + warmCore, 0.0, 0.88);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.endPortal = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), this.portalMat);
    this.endPortal.position.set(Math.sin(74 * 0.095) * 0.82, Math.cos(74 * 0.082) * 0.52, -74.0);
    this.tunnelGroup.add(this.endPortal);
  }

  resize(w, h, dpr = 1) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    const pr = Math.min(dpr, 2);
    this.particleMat.uniforms.uPixelRatio.value = pr;
    this.dustMat.uniforms.uPixelRatio.value = pr;
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    // Brisk exhilarating glide through the 34k micro-particle silk vortex
    const travelZ = lerp(3.8, -64.0, localP);
    const curveX = Math.sin(-travelZ * 0.095) * 0.82;
    const curveY = Math.cos(-travelZ * 0.082) * 0.52;

    this.camera.position.set(curveX + ptr.x * 0.55, curveY - ptr.y * 0.38, travelZ);
    this.camera.lookAt(
      Math.sin(-(travelZ - 9.0) * 0.095) * 0.82 + ptr.x * 0.20,
      Math.cos(-(travelZ - 9.0) * 0.082) * 0.52 - ptr.y * 0.14,
      travelZ - 13.0
    );
    this.camera.rotation.z = Math.sin(localP * Math.PI * 1.6 + elapsed * 0.25) * 0.14 + ptr.x * 0.05;

    this.particleMat.uniforms.uTime.value = elapsed;
    this.particleMat.uniforms.uCamZ.value = travelZ;
    this.particleMat.uniforms.uLocalP.value = localP;
    this.dustMat.uniforms.uTime.value = elapsed;
    for (const fm of this.filamentMats) fm.uniforms.uTime.value = elapsed;

    const expand = smoothstep(0.72, 1.0, localP);
    this.portalMat.uniforms.uTime.value = elapsed;
    this.portalMat.uniforms.uExpand.value = expand;
    this.endPortal.scale.setScalar(1.0 + expand * 2.1);

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x060d1f, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 3 · 十二幕 2.5D 景深分层长卷 (Fused from eca1fc80 / luoshen-scroll v3!)
// ============================================================================
const SCROLL_ACTS = [
  { id: 's01', x: 82.5, y: 0.0, camZ: 11.9, midZ: 0.15, fg: false, driftX: -1.1, driftY: 0.18, flutter: 0.35, tint: [0.77, 0.64, 0.43] },
  { id: 's02', x: 67.5, y: 0.0, camZ: 11.6, midZ: -0.15, fg: true, fgZ: 2.55, driftX: -0.45, driftY: 0.0, flutter: 0.30, tint: [0.77, 0.63, 0.41] },
  { id: 's03', x: 52.5, y: 0.25, camZ: 12.4, midZ: 0.20, fg: true, fgZ: 2.50, driftX: -1.4, driftY: 0.50, flutter: 0.90, tint: [0.74, 0.61, 0.39] },
  { id: 's04', x: 37.5, y: 0.15, camZ: 10.95, midZ: 0.65, fg: false, driftX: -0.95, driftY: 0.28, flutter: 0.85, tint: [0.85, 0.76, 0.57] },
  { id: 's05', x: 22.5, y: 0.0, camZ: 12.3, midZ: 0.35, fg: false, driftX: -1.35, driftY: 0.38, flutter: 1.00, tint: [0.84, 0.81, 0.74] },
  { id: 's06', x: 7.5, y: -0.1, camZ: 11.9, midZ: 0.50, fg: false, driftX: -1.35, driftY: 0.18, flutter: 0.55, tint: [0.84, 0.80, 0.72] },
  { id: 's07', x: -7.5, y: -0.1, camZ: 11.65, midZ: -0.15, fg: true, fgZ: 2.40, driftX: -0.55, driftY: 0.18, flutter: 0.65, tint: [0.85, 0.80, 0.69] },
  { id: 's08', x: -22.5, y: 0.35, camZ: 12.4, midZ: -0.25, fg: true, fgZ: 2.55, driftX: -1.1, driftY: 0.88, flutter: 0.95, tint: [0.83, 0.78, 0.68] },
  { id: 's09', x: -37.5, y: 0.55, camZ: 12.15, midZ: 0.45, fg: false, driftX: -1.45, driftY: 0.72, flutter: 0.90, tint: [0.80, 0.75, 0.65] },
  { id: 's10', x: -52.5, y: 0.45, camZ: 12.8, midZ: 0.40, fg: false, driftX: -1.75, driftY: 0.42, flutter: 0.80, tint: [0.88, 0.85, 0.80] },
  { id: 's11', x: -67.5, y: -0.1, camZ: 11.75, midZ: 0.85, fg: false, driftX: -1.9, driftY: 0.32, flutter: 0.25, tint: [0.82, 0.73, 0.54] },
  { id: 's12', x: -82.5, y: 0.0, camZ: 12.4, midZ: 0.35, fg: false, driftX: 1.55, driftY: 0.06, flutter: 0.45, tint: [0.83, 0.73, 0.46] },
];

const SCROLL_DIVIDERS = [
  { url: '../luoshen-scroll/art/fg1_blossom_trees.webp', x: 74.6, y: 0.65, z: 3.15, w: 11.2, h: 6.3, op: 0.88, screen: false },
  { url: '../luoshen-scroll/art/fg3_silk_mist.webp', x: 44.8, y: 0.20, z: 2.95, w: 14.5, h: 8.15, op: 0.50, screen: true },
  { url: '../luoshen-scroll/art/fg2_bluebirds.webp', x: 14.5, y: 1.05, z: 3.25, w: 11.8, h: 6.65, op: 0.92, screen: false },
  { url: '../luoshen-scroll/art/fg4_curled_waves.webp', x: -0.2, y: -1.85, z: 3.10, w: 14.8, h: 8.3, op: 0.80, screen: false },
  { url: '../luoshen-scroll/art/fg3_silk_mist.webp', x: -15.0, y: 0.35, z: 3.00, w: 14.5, h: 8.15, op: 0.52, screen: true },
  { url: '../luoshen-scroll/art/fg5_auspicious_clouds.webp', x: -45.2, y: 0.65, z: 3.30, w: 15.8, h: 8.9, op: 0.86, screen: false },
  { url: '../luoshen-scroll/art/fg6_moonlit_crags_right.webp', x: -60.2, y: -0.05, z: 3.45, w: 6.6, h: 8.4, op: 0.92, screen: false, partDir: 1 },
  { url: '../luoshen-scroll/art/fg6_moonlit_crags_left.webp', x: -74.6, y: -0.05, z: 3.45, w: 6.4, h: 8.4, op: 0.90, screen: false, partDir: -1 },
];

export class LayeredScrollAct {
  constructor(texLoader, maxAniso) {
    this.texLoader = texLoader;
    this.maxAniso = maxAniso;
    this.loadPromises = [];
    this.loaded = false;
    this.easeStop = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 120);
    this.camera.position.set(82.5, 0.05, 12.2);

    // Continuous antique silk substrate
    this.backdropMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Vector3(0.79, 0.69, 0.52) } },
      vertexShader: `varying vec3 vWP; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uTint; varying vec3 vWP;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){
          float pat=n(vWP.xy*0.16+vec2(0.0,uTime*0.004));
          float weave=(sin(vWP.x*130.0)*0.5+sin(vWP.y*150.0)*0.5)*0.014;
          gl_FragColor=vec4(clamp(uTint*(0.94+0.12*pat)+weave,0.0,1.0), 1.0);
        }
      `,
      depthWrite: false,
    });
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(260, 44), this.backdropMat);
    bgPlane.position.set(0, 0, -8.5);
    this.scene.add(bgPlane);

    this.actRigs = [];
    this.divRigs = [];
    this.curTint = new THREE.Vector3(0.77, 0.64, 0.43);

    const bgVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
    const bgFS = `
      uniform sampler2D uMap; uniform float uTime, uSeed; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 uv=vUv;
        uv.x+=sin(vUv.x*18.0+uTime*0.65+uSeed)*0.0012*smoothstep(0.32,0.03,vUv.y);
        uv.x+=cos(vUv.y*10.0-uTime*0.35+uSeed)*0.0010*smoothstep(0.75,0.98,vUv.y);
        vec4 tx=texture2D(uMap, clamp(uv,0.002,0.998));
        float wob=(n(vec2(vUv.y*4.5+uSeed,vUv.x*2.0))-0.5)*0.07;
        float a=smoothstep(0.015,0.235,vUv.x+wob)*smoothstep(0.015,0.235,(1.0-vUv.x)-wob)*smoothstep(0.0,0.03,vUv.y)*smoothstep(0.0,0.03,1.0-vUv.y);
        gl_FragColor=vec4(tx.rgb, a);
      }
    `;
    const figFS = `
      uniform sampler2D uMap; uniform float uTime, uFlutter, uSeed; varying vec2 vUv;
      void main(){
        vec2 uv=vUv;
        float e=smoothstep(0.18,0.88,distance(vUv,vec2(0.52,0.58)));
        uv+=vec2(sin(vUv.y*11.0-uTime*1.15+uSeed)*0.0018, cos(vUv.x*9.0+uTime*0.95+uSeed)*0.0012)*uFlutter*e;
        vec4 tx=texture2D(uMap, clamp(uv,0.001,0.999));
        if(tx.a<0.01) discard;
        gl_FragColor=tx;
      }
    `;

    // Lazy-load textures smoothly in background so startup is instantaneous!
    this.bgVS = bgVS;
    this.bgFS = bgFS;
    this.figFS = figFS;
    this._buildMeshes();
  }

  _loadTex(url, trackPromise = false) {
    let resolveFn;
    if (trackPromise) {
      this.loadPromises.push(new Promise((res) => { resolveFn = res; }));
    }
    const t = this.texLoader.load(
      url,
      () => { if (resolveFn) resolveFn(); },
      undefined,
      () => { if (resolveFn) resolveFn(); }
    );
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.maxAniso;
    return t;
  }

  _buildMeshes() {
    SCROLL_ACTS.forEach((a, idx) => {
      const track = idx < 3; // Preload opening scenes cleanly; rest load immediately in parallel
      const bgMat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: this._loadTex(`../luoshen-scroll/art/v3/${a.id}_bg.webp`, track) }, uTime: { value: 0 }, uSeed: { value: idx * 3.17 } },
        vertexShader: this.bgVS,
        fragmentShader: this.bgFS,
        transparent: true,
        depthWrite: false,
      });
      const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(20.8, 11.7), bgMat);
      bgMesh.position.set(a.x, a.y, -4.0);
      bgMesh.renderOrder = 2 + idx * 3;
      this.scene.add(bgMesh);

      const midMat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: this._loadTex(`../luoshen-scroll/art/v3/${a.id}_mid.webp`) }, uTime: { value: 0 }, uFlutter: { value: a.flutter }, uSeed: { value: idx * 5.2 } },
        vertexShader: this.bgVS,
        fragmentShader: this.figFS,
        transparent: true,
        depthWrite: false,
      });
      const midMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.3, 8.044), midMat);
      midMesh.position.set(a.x, a.y, a.midZ);
      midMesh.renderOrder = 3 + idx * 3;
      this.scene.add(midMesh);

      let fgMesh = null;
      if (a.fg) {
        const fgMat = new THREE.ShaderMaterial({
          uniforms: { uMap: { value: this._loadTex(`../luoshen-scroll/art/v3/${a.id}_fg.webp`) }, uTime: { value: 0 }, uFlutter: { value: a.flutter * 0.45 }, uSeed: { value: idx * 7.1 } },
          vertexShader: this.bgVS,
          fragmentShader: this.figFS,
          transparent: true,
          depthWrite: false,
        });
        fgMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 6.3), fgMat);
        fgMesh.position.set(a.x, a.y, a.fgZ || 2.5);
        fgMesh.renderOrder = 4 + idx * 3;
        this.scene.add(fgMesh);
      }

      this.actRigs.push({ spec: a, bgMat, midMesh, midMat, fgMesh });
    });

    // Subtle rotating archaic sun flames on Act 3 Scene 1 (s01) so Fig 1 arrival is alive!
    const flameTex = this._loadTex('../luoshen-scroll/art/v4/s01_sun_flames.webp', true);
    this.s01Flames = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    this.s01Flames.position.set(82.5, 2.38, -2.9);
    this.s01Flames.renderOrder = 10;
    this.scene.add(this.s01Flames);

    SCROLL_DIVIDERS.forEach((d, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        map: this._loadTex(d.url),
        transparent: true,
        opacity: d.op,
        depthWrite: false,
        blending: d.screen ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), mat);
      m.position.set(d.x, d.y, d.z);
      m.renderOrder = 50 + idx;
      this.scene.add(m);
      this.divRigs.push({ spec: d, mesh: m });
    });
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    // Gentle continuous movement during Act 2->3 ink-bloom arrival (NEVER frozen still, fixes Fig 1!),
    // seamless transition into steady uniform scroll across all 12 acts, and gentle drift into Act 4!
    let camX, fIdx;
    if (localP < 0.095) {
      const k = clamp(localP / 0.095, 0, 1);
      camX = lerp(85.8, 82.5, k); // Slow graceful arrival drift right through the ink-bloom reveal!
      fIdx = 0;
    } else if (localP > 0.895) {
      const k = clamp((localP - 0.895) / 0.105, 0, 1);
      camX = lerp(-82.5, -85.4, k); // Gentle continuous carry into Scroll->Ring curl!
      fIdx = SCROLL_ACTS.length - 1;
    } else {
      const uScroll = clamp((localP - 0.095) / 0.800, 0, 1);
      fIdx = uScroll * (SCROLL_ACTS.length - 1);
      if (this.easeStop) {
        // Optional gentle scenic breath when user enables ease-stop in Speed Controller
        const i0Tmp = Math.floor(fIdx);
        const fr = fIdx - i0Tmp;
        const sm = lerp(fr, fr * fr * (3 - 2 * fr), 0.62);
        const uEased = (i0Tmp + sm) / (SCROLL_ACTS.length - 1);
        camX = lerp(82.5, -82.5, uEased);
      } else {
        camX = lerp(82.5, -82.5, uScroll); // Strict constant uniform velocity!
      }
    }

    const i0 = Math.floor(fIdx);
    const i1 = Math.min(SCROLL_ACTS.length - 1, i0 + 1);
    const fr = fIdx - i0;
    const s = this.easeStop ? lerp(fr, fr * fr * (3 - 2 * fr), 0.62) : fr;

    const a0 = SCROLL_ACTS[i0];
    const a1 = SCROLL_ACTS[i1];
    // Expose exact continuous camera scene index (0..11) for calligraphy verse synchronization
    this.activeSceneFloat = clamp((82.5 - camX) / 165.0, 0, 1) * (SCROLL_ACTS.length - 1);
    const camY = lerp(a0.y, a1.y, s);
    const camZ = lerp(a0.camZ, a1.camZ, s) + Math.max(0, 1.65 - this.camera.aspect) * 2.1;

    if (this.s01Flames) {
      this.s01Flames.visible = Math.abs(camX - 82.5) < 22;
      this.s01Flames.rotation.z = elapsed * 0.16;
    }

    this.curTint.set(
      lerp(a0.tint[0], a1.tint[0], s),
      lerp(a0.tint[1], a1.tint[1], s),
      lerp(a0.tint[2], a1.tint[2], s)
    );
    this.backdropMat.uniforms.uTime.value = elapsed;
    this.backdropMat.uniforms.uTint.value.copy(this.curTint);

    this.camera.position.set(camX + ptr.x * 0.45, camY - ptr.y * 0.25, camZ);
    this.camera.lookAt(camX + ptr.x * 0.14, camY - ptr.y * 0.08, 0);

    for (const r of this.actRigs) {
      const distX = camX - r.spec.x;
      const visible = Math.abs(distX) < 30;
      r.midMesh.visible = visible;
      if (r.fgMesh) r.fgMesh.visible = visible;
      if (!visible) continue;
      r.bgMat.uniforms.uTime.value = elapsed;
      r.midMat.uniforms.uTime.value = elapsed;
      const localNorm = clamp(distX / 15.0, -1, 1);
      r.midMesh.position.x = r.spec.x + localNorm * r.spec.driftX * 0.45;
      r.midMesh.position.y = r.spec.y + Math.sin(elapsed * 0.8 + r.spec.x) * 0.055 + (1 - Math.abs(localNorm)) * r.spec.driftY * 0.25;
      r.midMesh.position.z = r.spec.midZ + (1 - Math.abs(localNorm)) * 0.35;
    }

    for (const d of this.divRigs) {
      const dist = Math.abs(camX - d.spec.x);
      d.mesh.visible = dist < 26;
      if (!d.mesh.visible) continue;
      let ox = Math.sin(elapsed * 0.42 + d.spec.x) * 0.22;
      if (d.spec.partDir) {
        const nearMoon = smoothstep(0.78, 0.92, localP);
        ox += d.spec.partDir * nearMoon * 2.2;
      }
      d.mesh.position.x = d.spec.x + ox;
      d.mesh.position.y = d.spec.y + Math.cos(elapsed * 0.36 + d.spec.x) * 0.08;
    }

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0xc8ae82, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}

// ============================================================================
// ACT 4 · 洛神四环 · 3D 互扣画卷 (Fused from 2c231248 luoshen-rings-3d!)
// ============================================================================
const RING_SPECS = [
  { id: 'antique-top', pos: [0.0236, 1.1787, 0.0976], axis: [0.2952, 0.7727, -0.5619], radius: 1.0, height: 0.37, thickness: 0.014, spinSpeed: 0.26, initialAngle: 0.35, style: 'antique-cool', rimColor: '#9b8662', tex: './assets/rings/scroll_ring1_antique.webp', mp: { r: 0.72, m: 0.04, env: 0.45 } },
  { id: 'cobalt-mid', pos: [0.037, 0.2938, -0.2295], axis: [0.7096, 0.2757, 0.6484], radius: 1.0, height: 0.37, thickness: 0.014, spinSpeed: -0.30, initialAngle: 2.15, style: 'cobalt-line', rimColor: '#2558d4', tex: './assets/rings/scroll_ring2_cobalt.webp', mp: { r: 0.62, m: 0.06, env: 0.55 } },
  { id: 'ochre-left', pos: [-0.2511, -0.6757, 0.2192], axis: [-0.3257, 0.5516, 0.7679], radius: 1.0, height: 0.37, thickness: 0.014, spinSpeed: 0.24, initialAngle: 4.10, style: 'antique-warm', rimColor: '#c2934c', tex: './assets/rings/scroll_ring3_ochre.webp', mp: { r: 0.70, m: 0.05, env: 0.48 } },
  { id: 'gold-right', pos: [0.5793, -0.7037, -0.1481], axis: [-0.5495, 0.7148, -0.4326], radius: 1.03, height: 0.37, thickness: 0.014, spinSpeed: -0.22, initialAngle: 1.15, style: 'gold-leaf', rimColor: '#e2b352', tex: './assets/rings/scroll_ring4_gold.webp', mp: { r: 0.34, m: 0.34, env: 1.10 } },
];

export class FourRingsAct {
  constructor(renderer, maxAniso) {
    this.maxAniso = maxAniso;
    this.loadPromises = [];
    this.scene = new THREE.Scene();
    this.scene.environment = createStudioEnv(renderer);

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
    this.camera.position.set(0.06, 0.0, 8.2);

    this.scene.add(new THREE.HemisphereLight(0xfff6e5, 0x10284f, 1.1));
    const key = new THREE.DirectionalLight(0xfff8ed, 1.4);
    key.position.set(4.5, 5.2, 6.2);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xb8d4ff, 0.78);
    fill.position.set(-5.0, 1.5, 4.8);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffe19c, 1.15);
    rim.position.set(-1.5, 3.0, -5.5);
    this.scene.add(rim);

    // Graphic Background Concentric Golden Circles & Spotted Sky Backdrop (Homage to Sleep Well Coffee Cans!)
    this.bgRings = new THREE.Group();
    this.bgRings.position.set(0, 0, -3.5);
    this.scene.add(this.bgRings);
    [2.1, 3.1, 4.15, 5.2].forEach((rad, i) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(rad - 0.012, rad + 0.012, 96),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe2b352 : 0xf4ebd7, transparent: true, opacity: 0.24 - i * 0.03, side: THREE.DoubleSide })
      );
      this.bgRings.add(m);
    });

    this.sculpture = new THREE.Group();
    this.scene.add(this.sculpture);
    this.entries = [];
    this.boosts = [0, 0, 0, 0];
    this.raycaster = new THREE.Raycaster();
    this.pickMeshes = [];

    const silkMaps = createSilkWeaveMaps(maxAniso);

    RING_SPECS.forEach((spec, idx) => {
      this.loadPromises.push(new Promise((res) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const repeatX = Math.max(1, Math.round(((2 * Math.PI * spec.radius) / spec.height) / (img.naturalWidth / img.naturalHeight)));
          const mkTex = (mir) => {
            const t = new THREE.Texture(img);
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.ClampToEdgeWrapping;
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = maxAniso;
            if (mir) { t.repeat.set(-repeatX, 1); t.offset.set(repeatX, 0); }
            else t.repeat.set(repeatX, 1);
            t.needsUpdate = true;
            return t;
          };
          const pivot = new THREE.Group();
          pivot.position.set(...spec.pos);
          pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...spec.axis).normalize());
          const spin = new THREE.Group();
          spin.rotation.y = spec.initialAngle;
          pivot.add(spin);

          const rO = spec.radius + spec.thickness * 0.5;
          const rI = spec.radius - spec.thickness * 0.5;
          const isGold = spec.style === 'gold-leaf';
          const oMat = new THREE.MeshStandardMaterial({
            map: mkTex(false),
            roughnessMap: isGold ? silkMaps.roughnessMap : null,
            bumpMap: isGold ? silkMaps.bumpMap : null,
            bumpScale: isGold ? 0.0028 : 0,
            roughness: spec.mp.r,
            metalness: spec.mp.m,
            envMapIntensity: spec.mp.env,
            side: THREE.FrontSide,
          });
          const iMat = new THREE.MeshStandardMaterial({
            map: mkTex(true),
            color: new THREE.Color(0.86, 0.86, 0.86),
            roughness: Math.min(0.95, spec.mp.r + 0.08),
            metalness: spec.mp.m * 0.75,
            envMapIntensity: spec.mp.env * 0.65,
            side: THREE.BackSide,
          });
          const rimMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(spec.rimColor),
            roughness: Math.max(0.32, spec.mp.r - 0.12),
            metalness: spec.mp.m,
            side: THREE.DoubleSide,
          });
          const outerMesh = new THREE.Mesh(new THREE.CylinderGeometry(rO, rO, spec.height, 144, 1, true), oMat);
          outerMesh.userData.ringIndex = idx;
          this.pickMeshes.push(outerMesh);
          spin.add(outerMesh, new THREE.Mesh(new THREE.CylinderGeometry(rI, rI, spec.height, 144, 1, true), iMat));

          const topRim = new THREE.Mesh(new THREE.RingGeometry(rI, rO, 144), rimMat);
          topRim.position.y = spec.height * 0.5;
          topRim.rotation.x = -Math.PI * 0.5;
          const botRim = new THREE.Mesh(new THREE.RingGeometry(rI, rO, 144), rimMat);
          botRim.position.y = -spec.height * 0.5;
          botRim.rotation.x = Math.PI * 0.5;
          spin.add(topRim, botRim);

          this.sculpture.add(pivot);
          this.entries.push({ spec, pivot, spin, idx });
          res();
        };
        img.onerror = () => res();
        img.src = spec.tex;
      }));
    });
  }

  onPointerHover(ndcX, ndcY) {
    if (!this.pickMeshes.length) return false;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, -ndcY), this.camera);
    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.ringIndex;
      if (this.boosts[idx] < 0.4) this.boosts[idx] = 1.0;
      return true;
    }
    return false;
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer, targetRT, dt, elapsed, localP, ptr) {
    // Centered sculptural ring entrance & exit so Scroll->Ring and Ring->Pixel morphs align seamlessly!
    const enter = smoothstep(0.0, 0.24, localP);
    const exit = smoothstep(0.76, 1.0, localP);

    this.camera.position.set(
      0.06 + ptr.x * 0.45,
      -0.04 - ptr.y * 0.28,
      lerp(8.2, 5.4, exit) + Math.max(0, 1.45 - this.camera.aspect) * 2.4
    );
    this.camera.lookAt(0.06, -0.04, 0);

    // Stay centered vertically so the curling handscroll connects directly into the circular silk rings
    this.sculpture.position.y = Math.sin(elapsed * 0.7) * 0.055;
    this.sculpture.scale.setScalar(lerp(0.84, 1.02, enter) * lerp(1.0, 1.18, exit));
    this.sculpture.rotation.y = localP * Math.PI * 1.9 + Math.sin(elapsed * 0.4) * 0.12 + ptr.x * 0.25;
    this.sculpture.rotation.x = Math.sin(elapsed * 0.35) * 0.08 - ptr.y * 0.16;

    this.bgRings.rotation.z = elapsed * 0.08;

    // Sculptural sequential zoom-in & zoom-out wave across all 4 rings during Act 4's ~8s window!
    const ringPeaks = [0.16, 0.39, 0.62, 0.84];
    for (const e of this.entries) {
      this.boosts[e.idx] = Math.max(0, this.boosts[e.idx] - dt * 1.15);
      const b = this.boosts[e.idx];
      const dPeak = (localP - ringPeaks[e.idx]) / 0.145;
      const zoomWave = Math.exp(-dPeak * dPeak);
      const breathe = Math.sin(elapsed * 2.1 + e.idx * 1.57) * 0.045;

      // Clearly visible smooth scale swell (0.86 -> 1.34 -> 0.86) + subtle sculptural forward pop & spin flourish
      const sc = 0.86 + zoomWave * 0.48 + breathe + Math.sin(b * Math.PI) * 0.14;
      e.pivot.scale.setScalar(sc);
      e.pivot.position.set(
        e.spec.pos[0] * (1.0 + zoomWave * 0.10),
        e.spec.pos[1] * (1.0 + zoomWave * 0.10),
        e.spec.pos[2] + zoomWave * 0.65
      );
      e.spin.rotation.y += dt * e.spec.spinSpeed * (1.0 + zoomWave * 1.45 + b * 6.5);
    }

    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(0x0b2147, 1);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}
