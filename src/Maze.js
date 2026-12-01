// 미로 메시 생성(무작위 미로), 벽·바닥 재질, 충돌 데이터
import * as THREE from 'three';
import { MAZE, CELL, DIFFICULTIES, RANDOM_SIZES, WALL_MATERIALS, FLOOR_MATERIALS } from './config.js';
import { generateMaze, randomSeed } from './MazeGenerator.js';

const { CELL_SIZE, WALL_HEIGHT, EXIT_RADIUS } = MAZE;
const OUTER_WALL_HEIGHT = WALL_HEIGHT + 0.5;

// ── 표면 텍스처 생성 ───────────────────────────────────────────
// 벽돌·블록·타일은 모두 '줄눈으로 나뉜 블록 격자'라 생성기 하나로 만들고 config의 값만 바꿉니다.
// 결과: 색(albedo) + 노멀(요철) + 거칠기 맵. 512px로 화질과 GPU 메모리(맵당 약 1.4MB)를 절충합니다.

const TEX_SIZE = 512;

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function makeDataTexture(data, srgb, anisotropy) {
  const tex = new THREE.DataTexture(data, TEX_SIZE, TEX_SIZE, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function generateSurface(spec, anisotropy = 4) {
  const N = TEX_SIZE;
  const color = new Uint8ClampedArray(N * N * 4);
  const height = new Float32Array(N * N);
  const isMortar = new Uint8Array(N * N).fill(1);
  const wrap = (v) => ((v % N) + N) % N;

  // 1) 줄눈: 약간의 얼룩이 있는 바탕
  const [mr, mg, mb] = hexToRgb(spec.mortar);
  for (let i = 0; i < N * N; i++) {
    const n = (Math.random() - 0.5) * 18;
    color[i * 4] = mr + n;
    color[i * 4 + 1] = mg + n;
    color[i * 4 + 2] = mb + n;
    color[i * 4 + 3] = 255;
    height[i] = 0.08 + Math.random() * 0.06;
  }

  // 2) 블록: 블록마다 색·밝기·기울기를 다르게 하고, 모서리는 둥글게, 가끔 모서리가 깨진 블록
  const bh = N / spec.rows;
  const bw = N / spec.cols;
  for (let r = 0; r < spec.rows; r++) {
    const offset = spec.stagger && r % 2 ? bw / 2 : 0;
    for (let c = -1; c <= spec.cols; c++) {
      const x0 = Math.round(c * bw + offset + spec.gap / 2);
      const y0 = Math.round(r * bh + spec.gap / 2);
      const w = Math.round(bw - spec.gap);
      const h = Math.round(bh - spec.gap);

      const [br, bg, bb] = hexToRgb(spec.palette[Math.floor(Math.random() * spec.palette.length)]);
      const tone = 1 + (Math.random() - 0.5) * 2 * spec.variation;
      const gradX = (Math.random() - 0.5) * spec.variation * 1.2; // 블록 안에서 은은한 색 변화
      const gradY = (Math.random() - 0.5) * spec.variation * 1.2;
      const chip = Math.random() < spec.chipChance
        ? { cx: Math.random() < 0.5 ? 0 : w - 1, cy: Math.random() < 0.5 ? 0 : h - 1, rad: 3 + Math.random() * 5 }
        : null;

      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          if (chip && Math.hypot(px - chip.cx, py - chip.cy) < chip.rad) continue;
          const X = wrap(x0 + px);
          const Y = wrap(y0 + py);
          const i = Y * N + X;

          const edge = Math.min(px, py, w - 1 - px, h - 1 - py);
          const bev = Math.min(1, edge / Math.max(1, spec.bevel));
          const smooth = bev * bev * (3 - 2 * bev);
          const grain = (Math.random() - 0.5) * 0.08;
          height[i] = 0.4 + 0.55 * smooth + grain * 0.4;
          isMortar[i] = 0;

          const k = tone * (1 + gradX * (px / w - 0.5) + gradY * (py / h - 0.5)) * (0.86 + 0.14 * smooth);
          const speck = (Math.random() - 0.5) * 22;
          color[i * 4] = br * k + speck;
          color[i * 4 + 1] = bg * k + speck;
          color[i * 4 + 2] = bb * k + speck;
        }
      }
    }
  }

  // 3) 노멀 맵: 높이 차이(좌우·상하)에서 표면 기울기를 계산
  //    DataTexture는 0번째 줄이 텍스처 아래쪽(v=0)이므로 y 방향 부호를 그대로 씁니다.
  const normal = new Uint8ClampedArray(N * N * 4);
  const rough = new Uint8ClampedArray(N * N * 4);
  const s = spec.normalStrength;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const dx = height[y * N + wrap(x + 1)] - height[y * N + wrap(x - 1)];
      const dy = height[wrap(y + 1) * N + x] - height[wrap(y - 1) * N + x];
      let nx = -dx * s;
      let ny = -dy * s;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      normal[i * 4] = (nx * 0.5 + 0.5) * 255;
      normal[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
      normal[i * 4 + 2] = (nz * 0.5 + 0.5) * 255;
      normal[i * 4 + 3] = 255;

      // 거칠기는 G 채널을 씁니다 (Three.js 규칙). 줄눈은 더 거칠게.
      const base = isMortar[i] ? spec.mortarRoughness : spec.roughness;
      const g = Math.min(1, Math.max(0, base + (Math.random() - 0.5) * 0.06)) * 255;
      rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = g;
      rough[i * 4 + 3] = 255;
    }
  }

  return {
    map: makeDataTexture(color, true, anisotropy),
    normalMap: makeDataTexture(normal, false, anisotropy),
    roughnessMap: makeDataTexture(rough, false, anisotropy),
  };
}

// ── 지오메트리 ────────────────────────────────────────────────

// 실제 크기에 맞춰 UV를 늘린 상자 — 기둥처럼 좁은 면에서도 벽돌 크기가 일정하게 보입니다.
// (텍스처 한 장 = 가로 CELL_SIZE, 세로 WALL_HEIGHT)
function worldBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z (면마다 정점 4개)
  const faceSize = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [fu, fv] = faceSize[f];
    for (let v = f * 4; v < f * 4 + 4; v++) {
      uv.setXY(v, uv.getX(v) * (fu / CELL_SIZE), uv.getY(v) * (fv / WALL_HEIGHT));
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function createSignTexture(label, bgColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#33302b';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#181714';
  ctx.font = 'bold 66px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 출구 빛기둥: 위로 갈수록 투명해지고, 빛의 띠가 위로 흘러갑니다.
const EXIT_LIGHT = 18;
const BEAM_HEIGHT = 46;
const BEAM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const BEAM_FRAGMENT = /* glsl */ `
  uniform float time;
  uniform vec3 color;
  varying vec2 vUv;
  void main() {
    // clamp: 보간 오차로 1.0 - vUv.y가 음수가 되면 pow()가 NaN을 만들어 화면이 검게 번집니다.
    float fade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6);
    float bands = 0.7 + 0.3 * sin(vUv.y * 28.0 - time * 3.0);
    gl_FragColor = vec4(color * bands, fade * 0.5);
  }
`;

// 랜덤 모드의 크기: 맵 번호로 정해지므로 같은 번호면 같은 크기
export function randomSizeFor(seed) {
  return RANDOM_SIZES[seed % RANDOM_SIZES.length];
}

// ── 미로 ──────────────────────────────────────────────────────

export class Maze {
  constructor({ scene, resources, anisotropy = 4 }) {
    this.resources = resources;
    this.anisotropy = anisotropy;
    this.group = new THREE.Group();
    scene.add(this.group);

    // 벽·바닥 재질은 하나씩만 만들어 모든 메시가 공유합니다. 재질을 바꾸면 맵만 교체합니다.
    const shared = resources.scoped('maze-shared');
    this.wallMat = shared(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }));
    this.floorMat = shared(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }));

    this.key = null;
    this.label = '';
    this.grid = [];
    this.rows = 0;
    this.cols = 0;
    this.start = [0, 0];
    this.exit = [0, 0];
    this.startWorld = { x: 0, z: 0 };
    this.exitWorld = { x: 0, z: 0 };
    this.wallBoxes = [];
    this.pathLength = 0;
    this.seed = 0; // 맵 번호 — 같은 번호면 같은 미로
    this.exitSide = 'north';
    this.wallMaterialKey = null;
    this.floorMaterialKey = null;
  }

  // ── 재질 ─────────────────────────────────────────────────────

  setWallMaterial(key) {
    const spec = WALL_MATERIALS[key];
    if (!spec) throw new Error(`알 수 없는 벽 재질: ${key}`);
    if (key === this.wallMaterialKey) return;
    this.wallMaterialKey = key;
    this.#applySurface(this.wallMat, 'wall-texture', spec, 1, 1);
  }

  setFloorMaterial(key) {
    const spec = FLOOR_MATERIALS[key];
    if (!spec) throw new Error(`알 수 없는 바닥 재질: ${key}`);
    if (key === this.floorMaterialKey) return;
    this.floorMaterialKey = key;
    this.#applySurface(this.floorMat, 'floor-texture', spec, this.cols || 1, this.rows || 1);
  }

  // 이전 맵을 해제하고 새 맵을 재질에 연결합니다.
  #applySurface(material, scope, spec, repeatX, repeatY) {
    this.resources.disposeScope(scope);
    const own = this.resources.scoped(scope);
    const maps = generateSurface(spec, this.anisotropy);
    for (const [name, tex] of Object.entries(maps)) {
      tex.repeat.set(repeatX, repeatY);
      material[name] = own(tex);
    }
    material.needsUpdate = true;
  }

  // ── 미로 생성 ────────────────────────────────────────────────

  // 난이도에 맞는 미로를 만듭니다.
  //  - 초급·중급·고급: 고정된 맵 번호 → 항상 같은 미로
  //  - 랜덤: 새 맵 번호(또는 넘겨받은 번호)로 만들고, 크기도 번호로 정합니다
  load(key, seed) {
    const difficulty = DIFFICULTIES[key];
    if (!difficulty) throw new Error(`알 수 없는 난이도: ${key}`);
    const mapSeed = difficulty.random ? (seed ?? randomSeed()) : difficulty.seed;
    const size = difficulty.random ? randomSizeFor(mapSeed) : difficulty.size;
    const data = generateMaze({ size, seed: mapSeed });

    this.resources.clearGroup(this.group, 'maze-level');
    const own = this.resources.scoped('maze-level');
    this.beamMat = null;
    this.exitLight = null;

    this.key = key;
    this.label = difficulty.random ? `${difficulty.label} ${size}×${size}` : difficulty.label;
    this.isRandom = Boolean(difficulty.random);
    this.seed = data.seed;
    this.exitSide = data.exitSide;
    this.grid = data.grid;
    this.rows = data.grid.length;
    this.cols = data.grid[0].length;
    this.start = data.start;
    this.exit = data.exit;
    this.wallBoxes = [];

    // 바닥 텍스처는 칸마다 한 장씩 — 미로 크기에 맞춰 반복 횟수를 맞춥니다.
    for (const name of ['map', 'normalMap', 'roughnessMap']) {
      this.floorMat[name]?.repeat.set(this.cols, this.rows);
    }
    const floor = new THREE.Mesh(
      own(new THREE.PlaneGeometry(this.cols * CELL_SIZE, this.rows * CELL_SIZE)),
      this.floorMat,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true; // 바닥은 그림자를 받기만 함
    this.group.add(floor);

    const inner = [];
    const outer = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        const pos = this.gridToWorld(r, c);

        if (cell === CELL.WALL) {
          const isOuter = r === 0 || r === this.rows - 1 || c === 0 || c === this.cols - 1;
          (isOuter ? outer : inner).push(pos);
          this.wallBoxes.push({
            minX: pos.x - CELL_SIZE / 2,
            maxX: pos.x + CELL_SIZE / 2,
            minZ: pos.z - CELL_SIZE / 2,
            maxZ: pos.z + CELL_SIZE / 2,
          });
        } else if (cell === CELL.START) {
          this.#buildArchway(own, pos, 'START', false, 'south');
        } else if (cell === CELL.EXIT) {
          this.#buildArchway(own, pos, 'EXIT', true, this.exitSide);
        } else if (cell === CELL.OBELISK) {
          this.#buildObelisk(own, pos);
        }
      }
    }

    this.#buildWalls(own, inner, WALL_HEIGHT);
    this.#buildWalls(own, outer, OUTER_WALL_HEIGHT);

    this.startWorld = this.gridToWorld(this.start[0], this.start[1]);
    this.exitWorld = this.gridToWorld(this.exit[0], this.exit[1]);
    this.pathLength = data.pathLength;
  }

  gridToWorld(r, c) {
    return {
      x: (c - this.cols / 2 + 0.5) * CELL_SIZE,
      z: (r - this.rows / 2 + 0.5) * CELL_SIZE,
    };
  }

  // 월드 좌표를 미니맵용 격자 좌표(실수)로 변환합니다.
  worldToGrid(x, z) {
    return {
      c: x / CELL_SIZE + this.cols / 2,
      r: z / CELL_SIZE + this.rows / 2,
    };
  }

  // 반지름 radius인 원이 (x, z)에 있을 때 벽이나 바깥 경계와 겹치는지 검사합니다.
  isBlocked(x, z, radius) {
    const halfW = (this.cols * CELL_SIZE) / 2 - radius;
    const halfH = (this.rows * CELL_SIZE) / 2;
    const southLimit = halfH + CELL_SIZE * 1.4; // 시작 아치 바깥 여유 공간
    const northLimit = -(halfH + CELL_SIZE * 1.6); // 출구 아치 바깥 여유 공간
    if (x < -halfW || x > halfW || z < northLimit || z > southLimit) return true;

    const r2 = radius * radius;
    for (const b of this.wallBoxes) {
      const dx = x - Math.max(b.minX, Math.min(x, b.maxX));
      const dz = z - Math.max(b.minZ, Math.min(z, b.maxZ));
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  isAtExit(x, z) {
    return Math.hypot(x - this.exitWorld.x, z - this.exitWorld.z) < EXIT_RADIUS;
  }

  // 매 프레임 — 출구 빛기둥과 조명이 맥박치듯 빛납니다.
  update(timeSec) {
    if (this.beamMat) this.beamMat.uniforms.time.value = timeSec;
    if (this.exitLight) this.exitLight.intensity = EXIT_LIGHT * (0.85 + 0.15 * Math.sin(timeSec * 2.2));
  }

  // 같은 높이의 벽은 지오메트리·재질이 같으므로 InstancedMesh 하나로 그립니다 (그리기 호출 1회).
  #buildWalls(own, positions, h) {
    if (!positions.length) return;
    const mesh = own(new THREE.InstancedMesh(own(worldBox(CELL_SIZE, h, CELL_SIZE)), this.wallMat, positions.length));
    const m = new THREE.Matrix4();
    positions.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, h / 2, p.z)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  // 입구·출구 아치. 왼쪽·오른쪽 벽에 있는 출구는 90° 돌려 세웁니다.
  #buildArchway(own, pos, label, isExit, side) {
    const arch = new THREE.Group();
    arch.position.set(pos.x, 0, pos.z);
    arch.rotation.y = side === 'east' || side === 'west' ? Math.PI / 2 : 0;
    this.group.add(arch);

    const pillarGeo = own(worldBox(0.75, WALL_HEIGHT, 1.3));
    const left = new THREE.Mesh(pillarGeo, this.wallMat);
    const right = new THREE.Mesh(pillarGeo, this.wallMat);
    left.position.set(-CELL_SIZE * 0.42, WALL_HEIGHT / 2, 0);
    right.position.set(CELL_SIZE * 0.42, WALL_HEIGHT / 2, 0);

    const lintel = new THREE.Mesh(own(worldBox(CELL_SIZE * 1.15, 1.05, 1.45)), this.wallMat);
    lintel.position.set(0, WALL_HEIGHT - 0.35, 0);

    for (const m of [left, right, lintel]) m.castShadow = m.receiveShadow = true;
    arch.add(left, right, lintel);

    // 표지판은 스스로 빛나(emissive) 밤에도 읽을 수 있습니다. 출구는 안팎 양면, 시작은 바깥쪽 한 면.
    const signGeo = own(new THREE.PlaneGeometry(2.5, 0.62));
    const signTex = own(createSignTexture(label, isExit ? '#d9c96b' : '#a8a294'));
    const signMat = own(new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: isExit ? 0.75 : 0.35,
    }));
    for (const offsetZ of isExit ? [0.74, -0.74] : [0.74]) {
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, WALL_HEIGHT - 0.35, offsetZ);
      if (offsetZ < 0) sign.rotation.y = Math.PI;
      arch.add(sign);
    }

    if (isExit) {
      this.exitLight = own(new THREE.PointLight(0xffe699, EXIT_LIGHT, 22, 1.3));
      this.exitLight.position.set(pos.x, 2.7, pos.z);
      this.group.add(this.exitLight);

      // 하늘로 솟는 빛기둥 — 벽 너머로 출구 방향을 알려줍니다.
      this.beamMat = own(new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, color: { value: new THREE.Color(0xffd27a).multiplyScalar(1.8) } },
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }));
      const beam = new THREE.Mesh(own(new THREE.CylinderGeometry(0.9, 1.5, BEAM_HEIGHT, 24, 1, true)), this.beamMat);
      beam.position.set(pos.x, BEAM_HEIGHT / 2, pos.z);
      this.group.add(beam);
    }
  }

  // 중앙 광장의 오벨리스크 — 길찾기 기준점
  #buildObelisk(own, pos) {
    const base = new THREE.Mesh(own(worldBox(2.4, 1.0, 2.4)), this.wallMat);
    base.position.set(pos.x, 0.5, pos.z);

    const shaft = new THREE.Mesh(own(new THREE.CylinderGeometry(0.32, 0.68, 5.6, 4)), this.wallMat);
    shaft.position.set(pos.x, 3.8, pos.z);
    shaft.rotation.y = Math.PI / 4;

    const tip = new THREE.Mesh(own(new THREE.ConeGeometry(0.45, 0.95, 4)), this.wallMat);
    tip.position.set(pos.x, 7.05, pos.z);
    tip.rotation.y = Math.PI / 4;

    for (const m of [base, shaft, tip]) m.castShadow = m.receiveShadow = true;
    this.group.add(base, shaft, tip);
  }
}
