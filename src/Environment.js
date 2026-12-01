// 계절·동굴 환경, 하늘, 조명, 시간대, 파티클
import * as THREE from 'three';
import { ENV_PRESETS, DEFAULT_TRUNK_COLOR, TIME, RENDER, LIGHTING } from './config.js';

const wrapHours = (h) => ((h % 24) + 24) % 24;

export function formatClock(hours) {
  const mins = Math.floor(wrapHours(hours) * 60);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 bottomColor;
  varying vec3 vWorldPos;
  void main() {
    float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
    gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.65)), 1.0);
  }
`;

// 반짝이는 별 — 별마다 다른 속도로 깜박이고, 1보다 밝게 그려 빛 번짐이 생깁니다.
const STAR_VERTEX = /* glsl */ `
  attribute float phase;
  attribute float size;
  uniform float time;
  uniform float pixelRatio;
  varying float vTwinkle;
  void main() {
    vTwinkle = 0.6 + 0.4 * sin(time * (1.2 + phase * 2.5) + phase * 40.0);
    gl_PointSize = size * pixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  uniform float opacity;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = 1.0 - smoothstep(0.05, 0.5, d); // smoothstep은 edge0 < edge1이어야 정의됨
    gl_FragColor = vec4(vec3(1.5, 1.55, 1.8) * vTwinkle, a * opacity * vTwinkle);
  }
`;

// 가운데가 밝고 가장자리로 사라지는 원형 빛무리 텍스처
function createGlowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 분화구가 있는 달 표면
function createMoonTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d9dde6';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 22;
    ctx.fillStyle = `rgba(120, 128, 145, ${0.15 + Math.random() * 0.3})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x - 1, y - 1, r, Math.PI, Math.PI * 1.6); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 프레임마다 new Color()를 만들지 않도록 재사용하는 임시 색상
const SUNRISE_COLOR = new THREE.Color(0xff8c42);
const NOON_COLOR = new THREE.Color(0xfff5e0);
const NIGHT_HEMI = new THREE.Color(LIGHTING.NIGHT_HEMI_COLOR);
const DAY_HEMI = new THREE.Color(LIGHTING.DAY_HEMI_COLOR);
const lerp = THREE.MathUtils.lerp;
const tmp = {
  dayTop: new THREE.Color(), setTop: new THREE.Color(),
  dayBot: new THREE.Color(), setBot: new THREE.Color(),
  top: new THREE.Color(), bot: new THREE.Color(),
};

export class Environment {
  constructor({ scene, camera, resources }) {
    this.scene = scene;
    this.camera = camera;
    this.resources = resources;

    this.key = 'spring';
    this.preset = ENV_PRESETS.spring;
    this.timeHours = TIME.DEFAULT_HOURS;
    this.timeScale = TIME.DEFAULT_SCALE;
    this.particles = null;
    this.daylightFactor = 1;
    this.lanternBase = 0;
    this.aerial = false; // 메뉴 시네마틱 시점 여부
    this.fogScale = 1;

    const shared = resources.scoped('env-shared');

    this.fog = new THREE.FogExp2(0x9cb2bf, 0.014);
    scene.fog = this.fog;

    // 시간대에 따라 색이 바뀌는 그라데이션 하늘 돔
    this.skyMat = shared(new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x6ba4d9) },
        bottomColor: { value: new THREE.Color(0xd9ecd4) },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    }));
    // 하늘 돔과 별은 카메라를 따라다녀 어디서 봐도 같은 거리에 있도록 합니다.
    this.skyGroup = new THREE.Group();
    scene.add(this.skyGroup);
    this.skyGroup.add(new THREE.Mesh(shared(new THREE.SphereGeometry(260, 32, 24)), this.skyMat));
    this.#buildStars(shared);

    // 조명
    this.hemiLight = shared(new THREE.HemisphereLight(0xf4f9ff, 0x3e4d34, 0.95));
    scene.add(this.hemiLight);

    // 방향과 상관없이 모든 면을 고르게 밝히는 기본광 (그늘·밤에 벽이 새까매지지 않게)
    this.ambientLight = shared(new THREE.AmbientLight(0xc8d4ff, LIGHTING.AMBIENT_DAY));
    scene.add(this.ambientLight);

    this.sunLight = shared(new THREE.DirectionalLight(0xfff2d6, 1.9));
    const sun = this.sunLight;
    sun.castShadow = true;
    sun.shadow.mapSize.set(RENDER.SHADOW_MAP_SIZE, RENDER.SHADOW_MAP_SIZE);
    Object.assign(sun.shadow.camera, {
      near: 5, far: 260,
      left: -RENDER.SHADOW_BOUND, right: RENDER.SHADOW_BOUND,
      top: RENDER.SHADOW_BOUND, bottom: -RENDER.SHADOW_BOUND,
    });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    scene.add(sun, sun.target);
    // 그림자 범위가 플레이어를 따라가도록, 태양 위치는 '방향(sunOffset)'만 저장해 두고 매 프레임 배치합니다.
    this.sunOffset = new THREE.Vector3(0, 100, 0);

    // 태양·달은 안개 영향을 받지 않게(fog: false) 하고, 색을 1 이상으로 올려 빛 번짐이 생기게 합니다.
    const sunMat = shared(new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
    sunMat.color.multiplyScalar(4);
    this.sunDisc = new THREE.Mesh(shared(new THREE.SphereGeometry(4.2, 16, 16)), sunMat);

    const moonMat = shared(new THREE.MeshBasicMaterial({ map: shared(createMoonTexture()), fog: false }));
    moonMat.color.setScalar(1.35);
    this.moonDisc = new THREE.Mesh(shared(new THREE.SphereGeometry(3.4, 24, 24)), moonMat);

    // 태양·달 주변 빛무리
    const glowTex = shared(createGlowTexture());
    const makeHalo = (color, scale) => {
      const halo = new THREE.Sprite(shared(new THREE.SpriteMaterial({
        map: glowTex, color, fog: false, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending,
      })));
      halo.scale.setScalar(scale);
      return halo;
    };
    this.sunHalo = makeHalo(0xffd9a0, 70);
    this.moonHalo = makeHalo(0xa9c4ff, 34);
    this.sunDisc.add(this.sunHalo);
    this.moonDisc.add(this.moonHalo);
    scene.add(this.sunDisc, this.moonDisc);

    // 밤·동굴에서 시야를 확보하는 휴대 횃불
    this.lantern = shared(new THREE.PointLight(0xffc27a, 0, LIGHTING.LANTERN_DISTANCE, LIGHTING.LANTERN_DECAY));
    this.lantern.castShadow = true;
    this.lantern.shadow.mapSize.set(1024, 1024);
    this.lantern.shadow.bias = -0.001;
    scene.add(this.lantern);

    // 미로 바깥 지면
    this.groundMat = shared(new THREE.MeshStandardMaterial({ color: 0x4e7538, roughness: 0.98 }));
    const ground = new THREE.Mesh(shared(new THREE.PlaneGeometry(760, 760)), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // 계절마다 다시 만드는 장식 (나무, 동굴 구조물, 파티클)
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  get isCave() {
    return Boolean(this.preset.isCave);
  }

  // 메뉴의 공중 시점: 안개를 옅게 해 미로 전체가 보이게 하고, 그림자를 미로 중심에 맞춥니다.
  setAerial(on) {
    this.aerial = on;
    this.fogScale = on ? 0.3 : 1;
    this.updateLighting();
  }

  // 0(밤·동굴) ~ 1(한낮)
  get daylight() {
    return this.daylightFactor ?? 1;
  }

  // 횃불 세기 0~1 (사운드의 타닥거림 크기에 사용)
  get torchLevel() {
    return this.lanternBase / (this.isCave ? LIGHTING.CAVE_LANTERN : LIGHTING.LANTERN_MAX);
  }

  get clockText() {
    return formatClock(this.timeHours);
  }

  get phaseLabel() {
    if (this.isCave) return '지하 동굴';
    const h = this.timeHours;
    if (h >= 5 && h < 8) return '새벽·일출';
    if (h >= 8 && h < 12) return '오전';
    if (h >= 12 && h < 17) return '오후';
    if (h >= 17 && h < 20) return '노을·일몰';
    return '심야';
  }

  setEnvironment(key) {
    const preset = ENV_PRESETS[key];
    if (!preset) throw new Error(`알 수 없는 환경: ${key}`);

    this.key = key;
    this.preset = preset;

    this.resources.clearGroup(this.group, 'environment');
    const own = this.resources.scoped('environment');

    this.groundMat.color.setHex(preset.groundColor);
    if (preset.isCave) this.#buildCave(own);
    else this.#buildForest(own, preset);
    this.#buildParticles(own, preset);

    this.updateLighting();
    return preset;
  }

  setTimeHours(hours) {
    this.timeHours = wrapHours(hours);
    this.updateLighting();
  }

  setTimeScale(scale) {
    this.timeScale = THREE.MathUtils.clamp(Number(scale) || 0, 0, TIME.MAX_SCALE);
  }

  // 게임 시간 진행 — playing 상태에서만 호출됩니다.
  advanceTime(dt) {
    if (this.timeScale <= 0 || this.isCave) return;
    this.timeHours = wrapHours(this.timeHours + dt * this.timeScale * TIME.HOURS_PER_SECOND);
    this.updateLighting();
  }

  // 시각 효과 — 메뉴·일시정지 중에도 매 프레임 호출됩니다.
  updateEffects(dt, nowMs) {
    const cam = this.camera.position;
    const t = nowMs * 0.001;

    // 횃불: 여러 주기의 흔들림을 섞어 불꽃처럼 일렁이게
    const flicker = 1
      + 0.07 * Math.sin(t * 10.3)
      + 0.05 * Math.sin(t * 23.1 + 1.3)
      + 0.05 * (Math.random() - 0.5);
    this.lantern.intensity = this.lanternBase * flicker;
    this.lantern.position.set(
      cam.x + Math.sin(t * 7.1) * 0.03,
      cam.y + 0.15 + Math.sin(t * 9.7) * 0.03,
      cam.z,
    );

    // 그림자 범위를 플레이어 주변으로 — 4m 단위로 맞춰 그림자 가장자리가 떨리지 않게 합니다.
    // 공중 시점(메뉴)에서는 미로 중심, 그 외에는 플레이어 주변
    const fx = this.aerial ? 0 : Math.round(cam.x / 4) * 4;
    const fz = this.aerial ? 0 : Math.round(cam.z / 4) * 4;
    this.sunLight.target.position.set(fx, 0, fz);
    this.sunLight.position.set(fx, 0, fz).add(this.sunOffset);

    // 하늘·별은 카메라를 따라가고, 별은 천천히 돕니다.
    this.skyGroup.position.copy(cam);
    this.starMat.uniforms.time.value = t;

    if (!this.particles) return;
    const speedY = this.preset.particleSpeedY;
    const pos = this.particles.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + Math.sin(nowMs * 0.001 + i) * 0.012;
      let y = pos.getY(i) + speedY * dt;
      const z = pos.getZ(i) + Math.cos(nowMs * 0.0008 + i) * 0.012;
      if (y < 0.2) y = 22.0;
      if (y > 24.0) y = 1.0;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  // 시간대에 맞춰 태양·달 위치, 하늘색, 안개, 조명을 갱신합니다.
  updateLighting() {
    const preset = this.preset;
    const h = this.timeHours;

    // 6시 동쪽 지평선 → 12시 천정 → 18시 서쪽 지평선
    const sunAngle = ((h - 6) / 24) * Math.PI * 2;
    const R = RENDER.SUN_ORBIT_RADIUS;
    const sx = Math.cos(sunAngle) * R;
    const sy = Math.sin(sunAngle) * R;
    const sz = Math.sin(sunAngle * 0.5) * 35;

    this.sunDisc.position.set(sx * 1.4, sy * 1.4, sz * 1.4);
    this.moonDisc.position.set(-sx * 1.4, -sy * 1.4, -sz * 1.4);

    const uniforms = this.skyMat.uniforms;

    if (preset.isCave) {
      this.sunLight.intensity = 0.08;
      this.hemiLight.color.setHex(0x6f8aa3);
      this.hemiLight.groundColor.setHex(0x2a2d33);
      this.hemiLight.intensity = LIGHTING.CAVE_HEMI;
      this.ambientLight.intensity = LIGHTING.CAVE_AMBIENT;
      uniforms.topColor.value.setHex(preset.nightSkyTop);
      uniforms.bottomColor.value.setHex(preset.nightSkyBottom);
      this.fog.color.setHex(0x1c2029);
      this.fog.density = preset.fogDensity * this.fogScale;
      this.daylightFactor = 0;
      this.lanternBase = LIGHTING.CAVE_LANTERN;
      this.stars.visible = false;
      return;
    }

    const daylight = THREE.MathUtils.clamp(sy / 45, 0, 1);
    this.daylightFactor = daylight;
    const twilight = 1.0 - Math.min(1.0, Math.abs(sy) / 22);

    // 별은 해가 지면서 서서히 나타나고, 시간에 따라 하늘을 돕니다.
    const night = 1 - THREE.MathUtils.smoothstep(sy, -12, 18);
    this.stars.visible = night > 0.01;
    this.starMat.uniforms.opacity.value = night;
    this.stars.rotation.set(-0.55, 0, -(h / 24) * Math.PI * 2);
    this.sunHalo.material.opacity = 0.35 + 0.65 * (1 - night);
    this.moonHalo.material.opacity = 0.25 + 0.75 * night;

    if (sy > 0) {
      this.sunOffset.set(sx, Math.max(8, sy), sz);
      this.sunLight.color.lerpColors(SUNRISE_COLOR, NOON_COLOR, daylight);
      this.sunLight.intensity = preset.sunIntensity * (0.35 + 0.65 * daylight);
    } else {
      // 밤에는 달빛이 그림자를 드리웁니다.
      this.sunOffset.set(-sx, Math.max(10, -sy), -sz);
      this.sunLight.color.setHex(0xa9c4f5);
      this.sunLight.intensity = LIGHTING.MOON_INTENSITY;
    }

    const top = tmp.top.setHex(preset.nightSkyTop)
      .lerp(tmp.dayTop.setHex(preset.daySkyTop), daylight)
      .lerp(tmp.setTop.setHex(preset.sunsetSkyTop), twilight * 0.65);
    const bot = tmp.bot.setHex(preset.nightSkyBottom)
      .lerp(tmp.dayBot.setHex(preset.daySkyBottom), daylight)
      .lerp(tmp.setBot.setHex(preset.sunsetSkyBottom), twilight * 0.75);

    uniforms.topColor.value.copy(top);
    uniforms.bottomColor.value.copy(bot);
    this.fog.color.copy(bot);
    this.fog.density = preset.fogDensity * this.fogScale;

    // 하늘색(밤엔 짙은 남색)을 그대로 쓰면 주변광이 거의 꺼지므로, 달빛 색↔낮 색으로 보간합니다.
    this.hemiLight.color.lerpColors(NIGHT_HEMI, DAY_HEMI, daylight);
    this.hemiLight.groundColor.setHex(preset.groundColor);
    this.hemiLight.intensity = lerp(LIGHTING.HEMI_NIGHT, LIGHTING.HEMI_DAY, daylight);
    this.ambientLight.intensity = lerp(LIGHTING.AMBIENT_NIGHT, LIGHTING.AMBIENT_DAY, daylight);

    this.lanternBase = (1.0 - daylight) * LIGHTING.LANTERN_MAX;
  }

  #buildStars(shared) {
    const count = 1800;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      // 구 표면에 고르게 분포
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      if (v.lengthSq() < 0.01) v.set(0, 1, 0);
      v.normalize().multiplyScalar(235);
      positions.set([v.x, v.y, v.z], i * 3);
      phases[i] = Math.random();
      sizes[i] = Math.random() < 0.08 ? 3.2 : 1.2 + Math.random() * 1.4; // 가끔 밝은 별
    }
    const geo = shared(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    this.starMat = shared(new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        opacity: { value: 0 },
        pixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.stars = new THREE.Points(geo, this.starMat);
    this.stars.frustumCulled = false;
    this.skyGroup.add(this.stars);
  }

  #buildCave(own) {
    const ceiling = new THREE.Mesh(
      own(new THREE.SphereGeometry(155, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      own(new THREE.MeshStandardMaterial({ color: 0x23252a, roughness: 0.95, side: THREE.BackSide })),
    );
    ceiling.position.y = -2;
    this.group.add(ceiling);

    const stalactiteMat = own(new THREE.MeshStandardMaterial({ color: 0x3a3c42, roughness: 0.9 }));
    const crystalMat = own(new THREE.MeshStandardMaterial({
      color: 0x56cfe1, emissive: 0x2a8fd0, emissiveIntensity: 2.4, roughness: 0.25,
    }));

    for (let i = 0; i < 85; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 95;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      const stalactite = new THREE.Mesh(
        own(new THREE.ConeGeometry(0.8 + Math.random() * 1.4, 4.5 + Math.random() * 6.0, 6)),
        stalactiteMat,
      );
      stalactite.rotation.x = Math.PI;
      stalactite.position.set(x, 12 + Math.random() * 8, z);
      this.group.add(stalactite);

      if (i % 3 === 0) {
        const crystal = new THREE.Mesh(
          own(new THREE.OctahedronGeometry(0.75 + Math.random() * 0.9, 0)),
          crystalMat,
        );
        crystal.scale.set(0.7, 1.8, 0.7);
        crystal.position.set(x, 1.1, z);
        this.group.add(crystal);
      }
    }
  }

  #buildForest(own, preset) {
    const trunkMat = own(new THREE.MeshStandardMaterial({
      color: preset.trunkColor ?? DEFAULT_TRUNK_COLOR, roughness: 0.92,
    }));
    const foliageMat = own(new THREE.MeshStandardMaterial({ color: preset.foliageColor, roughness: 0.88 }));
    const trunkGeo = own(new THREE.CylinderGeometry(0.45, 0.7, 5.0, 6));
    const crownGeos = [0, 1, 2].map((k) => own(new THREE.DodecahedronGeometry(3.8 + k * 0.9, 1)));

    const count = 120;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dist = 92 + (i % 8) * 14;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(tx, 2.5, tz);
      const crown = new THREE.Mesh(crownGeos[i % 3], foliageMat);
      crown.position.set(tx, 6.8, tz);

      for (const m of [trunk, crown]) m.castShadow = m.receiveShadow = true;
      this.group.add(trunk, crown);
    }
  }

  #buildParticles(own, preset) {
    const count = preset.particleCount;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 140;
      positions[i * 3 + 1] = Math.random() * 24 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }

    const geo = own(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = own(new THREE.PointsMaterial({
      color: preset.particleColor,
      size: preset.particleSize,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }));
    mat.color.multiplyScalar(preset.particleGlow ?? 1);

    this.particles = new THREE.Points(geo, mat);
    this.group.add(this.particles);
  }
}
