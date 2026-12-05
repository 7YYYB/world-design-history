import * as THREE from 'three';
import { ROOM, HALF_W } from './room.js?v=20261206v5';
import { SPECIES_CATALOG, TEX_BANG } from './sprites.js?v=20261206v5';

// ---------------------------------------------------------------------------
// Electronic Ghost CRT Pixel Shader (Pure Monochrome, Phosphor Wave, Echoes)
// ---------------------------------------------------------------------------
function createElectronicGhostMaterial(tex, spotUniforms, seed, isTrail = false, isRare = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uTime: spotUniforms.uTime,
      uLit: { value: 0.0 },
      uGlitch: { value: 0.0 },
      uDissolve: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uFlipX: { value: 0.0 },
      uDepthFactor: { value: 0.5 },
      uSeed: { value: seed },
      uIsTrail: { value: isTrail ? 1.0 : 0.0 },
      uRare: { value: isRare ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uLit;
      uniform float uGlitch;
      uniform float uDissolve;
      uniform float uOpacity;
      uniform float uFlipX;
      uniform float uDepthFactor;
      uniform float uSeed;
      uniform float uIsTrail;
      uniform float uRare;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      vec4 sampleSprite(vec2 uv) {
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
        return texture2D(uMap, uv);
      }

      void main() {
        vec2 baseUv = vec2(mix(vUv.x, 1.0 - vUv.x, uFlipX), vUv.y);

        float row = floor(baseUv.y * 36.0);
        float tick = floor(uTime * 16.0 + uSeed * 19.0);
        float bandRand = hash(vec2(floor(row * 0.5), tick)) - 0.5;
        float rowRand  = hash(vec2(row, tick + 3.7)) - 0.5;
        float staticRand = hash(vec2(row, uSeed * 11.3));

        float ambientSlip = step(0.92, hash(vec2(floor(row * 0.25), floor(uTime * 11.0 + uSeed)))) * rowRand * 0.065;
        float activeGlitch = (bandRand * 0.20 * step(0.18, abs(bandRand)) + rowRand * 0.06) * uGlitch;

        float tearDir = staticRand < 0.5 ? -1.0 : 1.0;
        float tearShift = tearDir * (uDissolve * uDissolve) * (0.34 + abs(bandRand) * 0.9);

        float survive = step(uDissolve, staticRand * 0.90 + 0.06);
        if (survive < 0.5) discard;

        vec2 uv = vec2(baseUv.x + ambientSlip + activeGlitch + tearShift, baseUv.y);

        // Pure monochrome CRT horizontal signal-echo ghosting (zero color tint)
        float echoSplit = (0.008 + uGlitch * 0.028 + uDissolve * 0.042) * (uIsTrail > 0.5 ? 1.5 : 1.0);
        vec4 sMid = sampleSprite(uv);
        vec4 sL   = sampleSprite(vec2(uv.x - echoSplit, uv.y));
        vec4 sR   = sampleSprite(vec2(uv.x + echoSplit, uv.y));

        float maxA = max(sMid.a, max(sL.a, sR.a) * 0.65);
        if (maxA < 0.05) discard;

        float scanLine = 0.78 + 0.22 * smoothstep(0.15, 0.35, fract(baseUv.y * 72.0));
        float wavePos = fract(uTime * 0.55 + uSeed * 0.37);
        float scanWave = exp(-pow((baseUv.y - wavePos) / 0.09, 2.0)) * 0.26;
        float flicker = 0.91 + 0.09 * sin(uTime * 33.0 + uSeed * 9.0 + row * 0.35);

        float lum = sMid.r;
        float emissive = sMid.g;
        float solid = sMid.b;

        float rarePulse = uRare * (0.36 + 0.18 * sin(uTime * 8.5 + uSeed));
        float darkScale = mix(0.08, 0.17, uDepthFactor) + rarePulse;
        float eyeGlimmer = emissive * (mix(0.42, 0.70, uDepthFactor) + uRare * 0.45);

        float hotBar = step(0.82, hash(vec2(floor(row * 0.5), tick + 9.1))) * (uLit * 0.28 + uGlitch * 0.48 + uRare * 0.35);
        float bodyDark = max(lum * (darkScale + scanWave * 0.22), eyeGlimmer);
        float bodyLit  = lum * (1.12 + uRare * 0.34 + uGlitch * 0.28 + hotBar * 0.52 + scanWave * 0.35) + emissive * 0.25;
        float finalLum = mix(bodyDark, bodyLit, uLit) * scanLine * flicker;

        vec3 col = vec3(finalLum);

        float fringeL = max(0.0, sL.a - sMid.a) * (0.28 + uLit * 0.50 + uGlitch * 0.60 + uRare * 0.42);
        float fringeR = max(0.0, sR.a - sMid.a) * (0.22 + uLit * 0.42 + uGlitch * 0.50 + uRare * 0.36);
        col += vec3(0.95) * (fringeL + fringeR * 0.85) * (0.50 + 0.45 * uDepthFactor);

        if (uIsTrail > 0.5) {
          col = vec3(0.88 + uRare * 0.25) * max(lum * 0.62, 0.20) * (0.65 + uLit * 0.55 + uRare * 0.45) * scanLine;
        }

        float coreAlpha = sMid.a * mix(solid * 0.76, min(1.0, solid * 1.04), uLit);
        float fringeAlpha = max(fringeL, fringeR) * 0.80;
        float alpha = clamp(max(coreAlpha, fringeAlpha), 0.0, 1.0) * uOpacity * (1.0 - uDissolve * 0.45);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
}

// ---------------------------------------------------------------------------
// 2 Rear Depth Lanes Strictly Behind the Desk Lamp (No Foreground Spawns!)
// ---------------------------------------------------------------------------
const DEPTH_LANES = [
  { name: 'far',  xMax: 3.75, zMin: -4.10, zMax: -3.15, yMin: 0.35, yMax: 2.30, scaleMin: 0.66, scaleMax: 0.76 },
  { name: 'rear', xMax: 3.35, zMin: -1.95, zMax: -0.65, yMin: ROOM.deskY + 0.90, yMax: 1.85, scaleMin: 0.76, scaleMax: 0.86 },
];

// ---------------------------------------------------------------------------
// Multi-Species Flying Ghost Pokémon Swarm Manager (Strict 1–3 Active Cap)
// ---------------------------------------------------------------------------
export function createGengarManager(scene, camera, spotUniforms, introUniforms, callbacks) {
  const {
    onCatch,
    onVanish,
    onGameBoyEmerge,
    onRotomZap,
    gameBoyScreenPos,
  } = callbacks;

  const bodyGeo = new THREE.PlaneGeometry(0.78, 0.78);
  const bangGeo = new THREE.PlaneGeometry(0.24, 0.36);

  const gengars = [];
  const TRAIL_COUNT = 3;
  const TRAIL_ALPHAS = [0.30, 0.16, 0.07];
  let enabled = false;
  let totalSpawned = 0;

  // Strict population cap: never exceed 3 ghosts at once, mostly 1–2 so the desk stays breathable
  function rollTargetCount() {
    const r = Math.random();
    if (r < 0.30) return 1;
    if (r < 0.78) return 2;
    return 3;
  }

  let targetActiveCount = 2;
  let waveRetargetTimer = THREE.MathUtils.randFloat(6.5, 11.0);
  let spawnCooldown = 1.45;

  function pickBalancedLane() {
    const counts = DEPTH_LANES.map(() => 0);
    for (const g of gengars) {
      if ((g.phase === 'active' || g.phase === 'emerging') && g.laneIdx < counts.length) {
        counts[g.laneIdx]++;
      }
    }
    const minCount = Math.min(...counts);
    const candidates = counts.map((c, idx) => (c === minCount ? idx : -1)).filter((idx) => idx >= 0);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function pickSpecies(forceGengar) {
    if (forceGengar) return SPECIES_CATALOG[0];

    const activeIds = new Set(gengars.map((g) => g.species.id));
    const hasRotom = activeIds.has('rotom');

    const weighted = [];
    let totalWeight = 0;
    for (const sp of SPECIES_CATALOG) {
      if (sp.id === 'rotom' && (totalSpawned < 2 || hasRotom)) continue;
      const w = activeIds.has(sp.id) ? sp.weight * 0.35 : sp.weight;
      weighted.push({ sp, w });
      totalWeight += w;
    }

    let roll = Math.random() * totalWeight;
    for (const item of weighted) {
      roll -= item.w;
      if (roll <= 0) return item.sp;
    }
    return SPECIES_CATALOG[0];
  }

  function spawnOne(forceFirstGengar = false) {
    const bulbPos = spotUniforms.uBulbPos.value;
    const coneDir = spotUniforms.uConeDir.value;

    const species = pickSpecies(forceFirstGengar);
    const fromGameBoy =
      Boolean(gameBoyScreenPos) &&
      (forceFirstGengar || species.forceGameBoy || Math.random() < species.gbChance);

    const laneIdx = forceFirstGengar ? 1 : pickBalancedLane();
    const lane = DEPTH_LANES[laneIdx];

    const targetPos = new THREE.Vector3();
    for (let attempt = 0; attempt < 28; attempt++) {
      const yLow = species.flightStyle === 'balloon' ? Math.min(lane.yMax - 0.2, lane.yMin + 0.3) : lane.yMin;
      targetPos.set(
        THREE.MathUtils.randFloat(-lane.xMax, lane.xMax),
        THREE.MathUtils.randFloat(yLow, lane.yMax),
        THREE.MathUtils.randFloat(lane.zMin, lane.zMax)
      );

      if (laneIdx === 1 && Math.hypot(targetPos.x, targetPos.z - 0.12) < 1.35) continue;

      let tooClose = false;
      for (const other of gengars) {
        if (other.pos.distanceTo(targetPos) < 2.0) {
          tooClose = true;
          break;
        }
      }
      if (tooClose && attempt < 22) continue;

      const toCand = targetPos.clone().sub(bulbPos).normalize();
      if (toCand.dot(coneDir) > spotUniforms.uCosOuter.value - 0.08 && attempt < 20) continue;

      break;
    }

    totalSpawned += 1;

    const startPos = fromGameBoy ? gameBoyScreenPos.clone() : targetPos.clone();
    const seed = Math.random() * 100;
    const group = new THREE.Group();
    group.position.copy(startPos);
    scene.add(group);

    const bodyMat = createElectronicGhostMaterial(species.tex1, spotUniforms, seed, false, species.isRare);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(bodyMesh);

    const bangMat = createElectronicGhostMaterial(TEX_BANG, spotUniforms, seed + 5.1, false, species.isRare);
    bangMat.uniforms.uOpacity.value = 0;
    const bangMesh = new THREE.Mesh(bangGeo, bangMat);
    bangMesh.position.set(0, 0.54, 0.05);
    group.add(bangMesh);

    const trails = [];
    for (let t = 0; t < TRAIL_COUNT; t++) {
      const tMat = createElectronicGhostMaterial(species.tex1, spotUniforms, seed + t * 2.3, true, species.isRare);
      tMat.uniforms.uOpacity.value = 0;
      const tMesh = new THREE.Mesh(bodyGeo, tMat);
      tMesh.position.copy(startPos);
      scene.add(tMesh);
      trails.push({ mesh: tMesh, mat: tMat, baseAlpha: TRAIL_ALPHAS[t] });
    }

    const speed = THREE.MathUtils.randFloat(species.speedRange[0], species.speedRange[1]);
    const vxSign = fromGameBoy ? (targetPos.x >= startPos.x ? 1 : -1) : Math.random() < 0.5 ? -1 : 1;
    const vel = new THREE.Vector3(
      vxSign * THREE.MathUtils.randFloat(0.75, 1.0),
      THREE.MathUtils.randFloatSpread(0.35),
      THREE.MathUtils.randFloatSpread(0.24)
    )
      .normalize()
      .multiplyScalar(speed);

    const trailHistory = [];
    for (let h = 0; h < 14; h++) {
      trailHistory.push({ pos: startPos.clone(), flipX: vxSign > 0 ? 1 : 0, scale: 0.14 });
    }

    const entity = {
      group,
      bodyMesh,
      bodyMat,
      bangMesh,
      bangMat,
      trails,
      trailHistory,
      species,
      isRare: species.isRare,
      laneIdx,
      pos: startPos.clone(),
      emergeStart: startPos.clone(),
      emergeTarget: targetPos.clone(),
      emergeDuration: species.id === 'rotom' ? 0.85 : 1.05,
      vel,
      speed,
      facingRight: vxSign > 0 ? 1 : 0,
      animTimer: Math.random() * 0.5,
      animFrame: 0,
      bobPhase: Math.random() * Math.PI * 2,
      bobFreq: THREE.MathUtils.randFloat(species.bobFreq[0], species.bobFreq[1]),
      steerTimer: species.flightStyle === 'zigzag'
        ? THREE.MathUtils.randFloat(0.45, 0.95)
        : THREE.MathUtils.randFloat(1.4, 3.2),
      zapCooldown: 0.8,
      phase: fromGameBoy ? 'emerging' : 'active',
      phaseTimer: 0,
      dwellLit: 0,
      litSmooth: 0,
      glitchSmooth: fromGameBoy ? 0.85 : 0,
    };

    group.scale.set(0.01, 0.01, 1);
    gengars.push(entity);

    if (fromGameBoy && onGameBoyEmerge) {
      onGameBoyEmerge(gameBoyScreenPos);
    }
  }

  function disposeOne(g) {
    scene.remove(g.group);
    g.bodyMat.dispose();
    g.bangMat.dispose();
    for (const tr of g.trails) {
      scene.remove(tr.mesh);
      tr.mat.dispose();
    }
  }

  function setEnabled(state) {
    if (state === enabled) return;
    enabled = state;
    if (enabled) {
      totalSpawned = 0;
      targetActiveCount = 2;
      waveRetargetTimer = THREE.MathUtils.randFloat(6.5, 11.0);
      spawnCooldown = 1.45;
    } else {
      for (let i = gengars.length - 1; i >= 0; i--) {
        disposeOne(gengars[i]);
      }
      gengars.length = 0;
      totalSpawned = 0;
    }
  }

  const tmpToGengar = new THREE.Vector3();
  const lampHeadRef = new THREE.Vector3(0, 0, 0.12);

  function update(dt, elapsed) {
    if (!enabled) return;

    const bulbPos = spotUniforms.uBulbPos.value;
    const coneDir = spotUniforms.uConeDir.value;
    const lampPower = introUniforms.uLampPower.value;
    const curOuter = spotUniforms.uCosOuter.value;
    const curInner = spotUniforms.uCosInner.value;
    const curHalfRad = Math.acos(THREE.MathUtils.clamp(curOuter, -1, 1));
    const hitThreshold = Math.cos(curHalfRad * 0.92);

    waveRetargetTimer -= dt;
    if (waveRetargetTimer <= 0) {
      targetActiveCount = rollTargetCount();
      waveRetargetTimer = THREE.MathUtils.randFloat(6.0, 11.0);
    }

    const liveCount = gengars.filter((g) => g.phase === 'active' || g.phase === 'emerging').length;
    if (liveCount < targetActiveCount) {
      spawnCooldown -= dt;
      if (spawnCooldown <= 0) {
        const isFirstEver = totalSpawned === 0;
        spawnOne(isFirstEver);
        if (totalSpawned === 1) {
          spawnCooldown = THREE.MathUtils.randFloat(2.2, 3.2);
        } else if (totalSpawned === 2) {
          spawnCooldown = THREE.MathUtils.randFloat(1.7, 2.7);
        } else {
          spawnCooldown = THREE.MathUtils.randFloat(1.0, 2.4);
        }
      }
    } else {
      spawnCooldown = Math.max(spawnCooldown, 0.45);
    }

    for (let i = gengars.length - 1; i >= 0; i--) {
      const g = gengars[i];
      const sp = g.species;
      const lane = DEPTH_LANES[g.laneIdx];
      g.phaseTimer += dt;

      if (g.phase === 'emerging') {
        const t = Math.min(g.phaseTimer / g.emergeDuration, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        g.pos.lerpVectors(g.emergeStart, g.emergeTarget, ease);
        const arcLift = Math.sin(t * Math.PI) * 0.65;
        const curY = g.pos.y + arcLift;

        const depthFactor = THREE.MathUtils.clamp((g.pos.z - ROOM.backZ) / (-0.4 - ROOM.backZ), 0, 1);
        const laneT = THREE.MathUtils.clamp((g.emergeTarget.z - lane.zMin) / Math.max(lane.zMax - lane.zMin, 0.01), 0, 1);
        const targetScale = THREE.MathUtils.lerp(lane.scaleMin, lane.scaleMax, laneT) * sp.scaleBias;
        const sc = THREE.MathUtils.lerp(0.18, targetScale, ease);

        g.group.position.set(g.pos.x, curY, g.pos.z);
        g.group.scale.set(sc, sc, 1);
        g.group.quaternion.copy(camera.quaternion);
        g.bodyMesh.rotation.z = THREE.MathUtils.clamp(-(g.emergeTarget.x - g.emergeStart.x) * 0.05, -0.18, 0.18) * (1 - t * 0.5);

        g.bodyMat.uniforms.uFlipX.value = g.facingRight;
        g.bodyMat.uniforms.uDepthFactor.value = depthFactor;
        const surgeLit = Math.max(0, 1 - t * 1.45);
        g.bodyMat.uniforms.uLit.value = surgeLit;
        g.bodyMat.uniforms.uGlitch.value = THREE.MathUtils.lerp(0.95, 0.12, t);
        g.bodyMat.uniforms.uOpacity.value = Math.min(t * 3.0, 1.0);

        g.trailHistory.unshift({
          pos: g.group.position.clone(),
          flipX: g.facingRight,
          scale: sc,
        });
        if (g.trailHistory.length > 14) g.trailHistory.pop();

        for (let k = 0; k < TRAIL_COUNT; k++) {
          const tr = g.trails[k];
          const sample = g.trailHistory[Math.min((k + 1) * 3, g.trailHistory.length - 1)];
          tr.mesh.position.copy(sample.pos);
          tr.mesh.position.z -= 0.01 * (k + 1);
          tr.mesh.scale.set(sample.scale, sample.scale, 1);
          tr.mesh.quaternion.copy(camera.quaternion);
          tr.mat.uniforms.uFlipX.value = sample.flipX;
          tr.mat.uniforms.uDepthFactor.value = depthFactor;
          tr.mat.uniforms.uLit.value = surgeLit;
          tr.mat.uniforms.uOpacity.value = tr.baseAlpha * (0.45 + 0.55 * surgeLit) * Math.min(t * 2.5, 1);
        }

        if (t >= 1) {
          g.phase = 'active';
          g.phaseTimer = 1.0;
          g.litSmooth = 0;
          g.glitchSmooth = 0;
        }
      } else if (g.phase === 'active') {
        g.animTimer += dt * (4.2 + g.speed * 0.85);
        if (g.animTimer >= 1.0) {
          g.animTimer -= 1.0;
          g.animFrame = 1 - g.animFrame;
          const activeTex = g.animFrame === 0 ? sp.tex1 : sp.tex2;
          g.bodyMat.uniforms.uMap.value = activeTex;
          for (const tr of g.trails) {
            tr.mat.uniforms.uMap.value = activeTex;
          }
        }

        // Species-specific flight personality
        g.steerTimer -= dt;
        if (sp.flightStyle === 'orbit') {
          // Gastly continuously curves around eerie loops
          const turnRate = 1.45 * dt;
          const c = Math.cos(turnRate);
          const s = Math.sin(turnRate);
          const nx = g.vel.x * c - g.vel.z * s;
          const nz = g.vel.x * s + g.vel.z * c;
          g.vel.x = nx;
          g.vel.z = nz;
          g.vel.y += Math.sin(elapsed * 2.4 + g.bobPhase) * 0.45 * dt;
          g.vel.setLength(g.speed);
        } else if (sp.flightStyle === 'zigzag') {
          // Rotom snaps onto crisp electric diagonal hops
          if (g.steerTimer <= 0) {
            g.steerTimer = THREE.MathUtils.randFloat(0.45, 0.95);
            const flipHoriz = Math.random() < 0.55 ? -Math.sign(g.vel.x || 1) : Math.sign(g.vel.x || 1);
            g.vel
              .set(
                flipHoriz * THREE.MathUtils.randFloat(0.8, 1.0),
                THREE.MathUtils.randFloatSpread(0.9),
                THREE.MathUtils.randFloatSpread(0.45)
              )
              .normalize()
              .multiplyScalar(g.speed);
            g.glitchSmooth = 0.78;
          }
          g.zapCooldown -= dt;
          if (g.zapCooldown <= 0 && g.pos.distanceTo(lampHeadRef) < 2.6) {
            g.zapCooldown = 2.8;
            if (onRotomZap) onRotomZap();
          }
        } else if (g.steerTimer <= 0) {
          if (sp.flightStyle === 'swoop') {
            g.steerTimer = THREE.MathUtils.randFloat(1.5, 2.8);
            const dirSign = Math.random() < 0.30 ? -Math.sign(g.vel.x || 1) : Math.sign(g.vel.x || 1);
            const targetDir = new THREE.Vector3(
              dirSign * THREE.MathUtils.randFloat(0.85, 1.0),
              THREE.MathUtils.randFloatSpread(0.32),
              THREE.MathUtils.randFloatSpread(0.28)
            ).normalize();
            g.vel.lerp(targetDir.multiplyScalar(g.speed), 0.7);
            g.vel.setLength(g.speed);
          } else if (sp.flightStyle === 'balloon') {
            g.steerTimer = THREE.MathUtils.randFloat(2.2, 4.0);
            const targetDir = new THREE.Vector3(
              THREE.MathUtils.randFloatSpread(1.4),
              THREE.MathUtils.randFloat(-0.15, 0.35),
              THREE.MathUtils.randFloatSpread(0.35)
            ).normalize();
            g.vel.lerp(targetDir.multiplyScalar(g.speed), 0.45);
            g.vel.setLength(g.speed);
          } else {
            // glide (Gengar) & drift (Litwick)
            g.steerTimer = THREE.MathUtils.randFloat(1.4, 3.2);
            const flipHoriz = Math.random() < 0.35 ? -Math.sign(g.vel.x || 1) : Math.sign(g.vel.x || 1);
            const targetDir = new THREE.Vector3(
              flipHoriz * THREE.MathUtils.randFloat(0.72, 1.0),
              THREE.MathUtils.randFloatSpread(0.45),
              THREE.MathUtils.randFloatSpread(0.32)
            ).normalize();
            g.vel.lerp(targetDir.multiplyScalar(g.speed), 0.62);
            g.vel.setLength(g.speed);
          }
        }

        g.pos.addScaledVector(g.vel, dt);

        const maxX = lane.xMax;
        if (g.pos.x < -maxX) {
          g.pos.x = -maxX;
          g.vel.x = Math.abs(g.vel.x);
        } else if (g.pos.x > maxX) {
          g.pos.x = maxX;
          g.vel.x = -Math.abs(g.vel.x);
        }

        const yLow = sp.flightStyle === 'balloon' ? Math.min(lane.yMax - 0.2, lane.yMin + 0.3) : lane.yMin;
        if (g.pos.y < yLow) {
          g.pos.y = yLow;
          g.vel.y = Math.abs(g.vel.y);
        } else if (g.pos.y > lane.yMax) {
          g.pos.y = lane.yMax;
          g.vel.y = -Math.abs(g.vel.y);
        }

        if (g.pos.z < lane.zMin) {
          g.pos.z = lane.zMin;
          g.vel.z = Math.abs(g.vel.z);
        } else if (g.pos.z > lane.zMax) {
          g.pos.z = lane.zMax;
          g.vel.z = -Math.abs(g.vel.z);
        }

        if (g.laneIdx === 1) {
          const dx = g.pos.x;
          const dz = g.pos.z - 0.12;
          const rad = Math.hypot(dx, dz);
          if (rad < 1.25 && rad > 0.001) {
            const push = (1.25 - rad) * 5.0 * dt;
            g.pos.x += (dx / rad) * push;
            g.pos.z += (dz / rad) * push;
          }
        }

        if (g.vel.x > 0.16) {
          g.facingRight = 1;
        } else if (g.vel.x < -0.16) {
          g.facingRight = 0;
        }
        g.bodyMat.uniforms.uFlipX.value = g.facingRight;

        const depthFactor = THREE.MathUtils.clamp((g.pos.z - ROOM.backZ) / (-0.4 - ROOM.backZ), 0, 1);
        const laneT = THREE.MathUtils.clamp((g.pos.z - lane.zMin) / Math.max(lane.zMax - lane.zMin, 0.01), 0, 1);
        const depthScale = THREE.MathUtils.lerp(lane.scaleMin, lane.scaleMax, laneT) * sp.scaleBias;

        const appear = Math.min(g.phaseTimer / 0.65, 1);
        const easeOut = 1 - Math.pow(1 - appear, 3);
        const sc = depthScale * (0.4 + 0.6 * easeOut);
        g.bodyMat.uniforms.uOpacity.value = easeOut;

        const bobY = Math.sin(elapsed * g.bobFreq + g.bobPhase) * sp.bobAmp;
        const curY = g.pos.y + bobY;

        g.group.position.set(g.pos.x, curY, g.pos.z);
        g.group.scale.set(sc, sc, 1);
        g.group.quaternion.copy(camera.quaternion);
        g.bodyMesh.rotation.z = THREE.MathUtils.clamp(-g.vel.x * 0.055, -0.15, 0.15);
        g.bodyMat.uniforms.uDepthFactor.value = depthFactor;

        g.trailHistory.unshift({
          pos: g.group.position.clone(),
          flipX: g.facingRight,
          scale: sc,
        });
        if (g.trailHistory.length > 14) g.trailHistory.pop();

        tmpToGengar.copy(g.group.position).sub(bulbPos).normalize();
        const align = tmpToGengar.dot(coneDir);

        const targetLit = THREE.MathUtils.smoothstep(align, curOuter - 0.01, curInner) * lampPower;
        g.litSmooth += (targetLit - g.litSmooth) * (1 - Math.exp(-18 * dt));
        g.glitchSmooth += (targetLit * 0.45 - g.glitchSmooth) * (1 - Math.exp(-16 * dt));

        g.bodyMat.uniforms.uLit.value = g.litSmooth;
        g.bodyMat.uniforms.uGlitch.value = g.glitchSmooth;

        const speedVisibility = THREE.MathUtils.clamp((g.speed - 0.35) / 1.5, 0.28, 1.0);
        const trailReveal = (g.isRare ? 0.52 : 0.26) + (g.isRare ? 0.48 : 0.74) * g.litSmooth;
        for (let t = 0; t < TRAIL_COUNT; t++) {
          const tr = g.trails[t];
          const sample = g.trailHistory[Math.min((t + 1) * 3, g.trailHistory.length - 1)];
          tr.mesh.position.copy(sample.pos);
          tr.mesh.position.z -= 0.01 * (t + 1);
          tr.mesh.scale.set(sample.scale, sample.scale, 1);
          tr.mesh.quaternion.copy(camera.quaternion);
          tr.mat.uniforms.uFlipX.value = sample.flipX;
          tr.mat.uniforms.uDepthFactor.value = depthFactor;
          tr.mat.uniforms.uLit.value = g.litSmooth;
          tr.mat.uniforms.uOpacity.value = tr.baseAlpha * speedVisibility * trailReveal * easeOut;
        }

        if (lampPower > 0.6 && align >= hitThreshold) {
          g.dwellLit += dt;
          if (g.dwellLit >= 0.065) {
            g.phase = 'caught';
            g.phaseTimer = 0;
            g.bodyMat.uniforms.uMap.value = sp.texCaught;
            g.bodyMat.uniforms.uLit.value = 1.0;
            g.bodyMat.uniforms.uGlitch.value = 0.95;
            g.bangMat.uniforms.uLit.value = 1.0;
            g.bangMat.uniforms.uGlitch.value = 0.65;
            g.bangMat.uniforms.uOpacity.value = 1.0;
            g.bangMesh.position.set(g.facingRight ? 0.30 : -0.30, 0.50, 0.06);
            if (onCatch) onCatch({ pos: g.group.position, isRare: g.isRare, species: sp });
          }
        } else {
          g.dwellLit = Math.max(0, g.dwellLit - dt * 2.5);
        }
      } else if (g.phase === 'caught') {
        g.group.quaternion.copy(camera.quaternion);
        const t = Math.min(g.phaseTimer / 0.16, 1);
        const pop =
          t < 0.55
            ? THREE.MathUtils.lerp(0.35, 1.28, t / 0.55)
            : THREE.MathUtils.lerp(1.28, 1.0, (t - 0.55) / 0.45);

        g.bangMesh.scale.set(pop, pop, 1);
        g.bangMesh.position.y = 0.50 + Math.sin(t * Math.PI) * 0.06;
        g.bodyMesh.rotation.z = Math.sin(g.phaseTimer * 54) * 0.05;

        g.bodyMat.uniforms.uLit.value = 1.0;
        g.bodyMat.uniforms.uGlitch.value = THREE.MathUtils.lerp(1.05, 0.72, t);
        g.bangMat.uniforms.uLit.value = 1.0;
        g.bangMat.uniforms.uGlitch.value = THREE.MathUtils.lerp(0.82, 0.35, t);
        g.bangMat.uniforms.uOpacity.value = 1.0;

        for (const tr of g.trails) {
          tr.mat.uniforms.uOpacity.value *= Math.pow(0.05, dt);
        }

        if (g.phaseTimer >= 0.38) {
          g.phase = 'vanishing';
          g.phaseTimer = 0;
          if (onVanish) onVanish({ pos: g.group.position, isRare: g.isRare, species: sp });
        }
      } else if (g.phase === 'vanishing') {
        g.group.quaternion.copy(camera.quaternion);
        const t = Math.min(g.phaseTimer / 0.25, 1);

        g.bodyMat.uniforms.uDissolve.value = t;
        g.bodyMat.uniforms.uGlitch.value = 1.18;
        g.bodyMat.uniforms.uOpacity.value = 1 - t * 0.85;

        g.bangMat.uniforms.uDissolve.value = t;
        g.bangMat.uniforms.uGlitch.value = 1.0;
        g.bangMat.uniforms.uOpacity.value = 1 - t;

        for (const tr of g.trails) {
          tr.mat.uniforms.uOpacity.value = 0;
        }

        if (t >= 1) {
          disposeOne(g);
          gengars.splice(i, 1);
          if (Math.random() < 0.45) {
            targetActiveCount = rollTargetCount();
          }
          spawnCooldown = Math.min(spawnCooldown, THREE.MathUtils.randFloat(0.80, 2.05));
        }
      }
    }
  }

  function getActiveGhosts() {
    return gengars.filter((g) => g.phase === 'active' || g.phase === 'emerging');
  }

  return { update, setEnabled, getActiveGhosts, gengars };
}
