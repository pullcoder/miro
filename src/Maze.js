// 미로 메시 생성, 벽 디자인(재질·색상·모양), 충돌 데이터
import * as THREE from 'three';
import { MAZES } from './maze-data.js';
import {
  MAZE, CELL, WALL_STYLES, WALL_SHAPES, DEFAULT_WALL_STYLE, DEFAULT_WALL_SHAPE,
} from './config.js';

const { CELL_SIZE, WALL_HEIGHT, EXIT_RADIUS } = MAZE;
const TEX_SIZE = 512;
const rand = (min, max) => min + Math.random() * (max - min);
const gray = (v, a = 1) => `rgba(${v | 0}, ${v | 0}, ${v | 0}, ${a})`;

// ── 절차적 텍스처 ──────────────────────────────────────────────
// 색(albedo)은 밝은 무채색으로 그려 재질 color가 그대로 보이게 하고,
// 범프(높낮이)는 밝을수록 튀어나온 것으로 그립니다.

function fillBlocks(c, b, rows, cols, { gap = 6, stagger = true, lo = 175, hi = 225, speckles = 55 }) {
  const rh = TEX_SIZE / rows;
  const cw = TEX_SIZE / cols;
  for (let r = 0; r < rows; r++) {
    const offset = stagger ? (r % 2) * (cw * 0.5) : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset + gap / 2;
      const y = r * rh + gap / 2;
      const w = cw - gap;
      const h = rh - gap;

      c.fillStyle = gray(rand(lo, hi));
      c.fillRect(x, y, w, h);
      b.fillStyle = gray(rand(180, 225));
      b.fillRect(x, y, w, h);

      for (let i = 0; i < speckles; i++) {
        const nx = x + Math.random() * w;
        const ny = y + Math.random() * h;
        const rad = rand(1, 4.8);
        c.fillStyle = Math.random() > 0.5 ? gray(255, 0.1) : gray(20, 0.14);
        c.beginPath(); c.arc(nx, ny, rad, 0, Math.PI * 2); c.fill();
        b.fillStyle = Math.random() > 0.5 ? gray(255, 0.22) : gray(0, 0.25);
        b.beginPath(); b.arc(nx, ny, rad, 0, Math.PI * 2); b.fill();
      }
    }
  }
}

const PATTERNS = {
  brick(c, b) {
    fillBlocks(c, b, 7, 3, {});
  },

  ashlar(c, b) {
    fillBlocks(c, b, 4, 2, { gap: 4, lo: 190, hi: 230, speckles: 120 });
  },

  cobble(c, b) {
    for (let i = 0; i < 170; i++) {
      const x = Math.random() * TEX_SIZE;
      const y = Math.random() * TEX_SIZE;
      const rx = rand(16, 38);
      const ry = rx * rand(0.6, 1.0);
      const rot = Math.random() * Math.PI;
      // 가장자리가 반복되어도 이음새가 안 보이도록 9방향으로 복제해서 그립니다.
      for (const dx of [-TEX_SIZE, 0, TEX_SIZE]) {
        for (const dy of [-TEX_SIZE, 0, TEX_SIZE]) {
          c.fillStyle = gray(rand(165, 230));
          c.beginPath(); c.ellipse(x + dx, y + dy, rx, ry, rot, 0, Math.PI * 2); c.fill();
          const g = b.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rx);
          g.addColorStop(0, gray(235)); g.addColorStop(1, gray(120));
          b.fillStyle = g;
          b.beginPath(); b.ellipse(x + dx, y + dy, rx, ry, rot, 0, Math.PI * 2); b.fill();
        }
      }
    }
  },

  plank(c, b) {
    const cols = 6;
    const cw = TEX_SIZE / cols;
    for (let i = 0; i < cols; i++) {
      const x = i * cw + 2;
      c.fillStyle = gray(rand(180, 225));
      c.fillRect(x, 0, cw - 4, TEX_SIZE);
      b.fillStyle = gray(210);
      b.fillRect(x, 0, cw - 4, TEX_SIZE);
      // 나뭇결
      for (let k = 0; k < 14; k++) {
        const gx = x + Math.random() * (cw - 8);
        c.strokeStyle = gray(rand(90, 140), 0.35);
        c.lineWidth = rand(0.8, 2.2);
        c.beginPath();
        for (let y = 0; y <= TEX_SIZE; y += 16) {
          const wx = gx + Math.sin(y * 0.02 + k) * 3;
          if (y === 0) c.moveTo(wx, y); else c.lineTo(wx, y);
        }
        c.stroke();
      }
      // 옹이
      if (Math.random() > 0.4) {
        const ky = Math.random() * TEX_SIZE;
        c.fillStyle = gray(100, 0.5);
        c.beginPath(); c.ellipse(x + cw / 2, ky, 6, 11, 0, 0, Math.PI * 2); c.fill();
      }
    }
  },

  hedge(c, b) {
    c.fillStyle = gray(90); c.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    b.fillStyle = gray(60); b.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * TEX_SIZE;
      const y = Math.random() * TEX_SIZE;
      const rot = Math.random() * Math.PI;
      const len = rand(5, 11);
      c.fillStyle = gray(rand(120, 245));
      c.beginPath(); c.ellipse(x, y, len, len * 0.45, rot, 0, Math.PI * 2); c.fill();
      b.fillStyle = gray(rand(120, 255));
      b.beginPath(); b.ellipse(x, y, len, len * 0.45, rot, 0, Math.PI * 2); b.fill();
    }
  },

  marble(c, b) {
    c.fillStyle = gray(228); c.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    b.fillStyle = gray(200); b.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    // 큰 판석 이음새
    c.strokeStyle = gray(150, 0.6); c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, TEX_SIZE / 2); c.lineTo(TEX_SIZE, TEX_SIZE / 2); c.stroke();
    // 결
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = gray(rand(110, 170), rand(0.15, 0.45));
      c.lineWidth = rand(0.6, 2.4);
      c.beginPath();
      let x = Math.random() * TEX_SIZE;
      let y = Math.random() * TEX_SIZE;
      c.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        const nx = x + rand(-90, 90);
        const ny = y + rand(-90, 90);
        c.quadraticCurveTo(x + rand(-40, 40), y + rand(-40, 40), nx, ny);
        x = nx; y = ny;
      }
      c.stroke();
    }
  },
};

function createPatternTextures(pattern) {
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = TEX_SIZE;
  colorCanvas.height = bumpCanvas.height = TEX_SIZE;

  const c = colorCanvas.getContext('2d');
  const b = bumpCanvas.getContext('2d');
  c.fillStyle = gray(95); c.fillRect(0, 0, TEX_SIZE, TEX_SIZE); // 줄눈
  b.fillStyle = gray(30); b.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  (PATTERNS[pattern] ?? PATTERNS.brick)(c, b);

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.anisotropy = bumpMap.anisotropy = 4;
  return { map, bumpMap };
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

// 높이 h인 벽 상자. 옆면 UV를 높이에 비례시켜 낮은 벽·높은 벽에서도 무늬가 찌그러지지 않습니다.
function createWallGeometry(h) {
  const geo = new THREE.BoxGeometry(CELL_SIZE, h, CELL_SIZE);
  const uv = geo.attributes.uv;
  const scale = h / WALL_HEIGHT;
  // BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z (면마다 정점 4개). 위·아래(8~15)는 제외.
  for (let i = 0; i < uv.count; i++) {
    if (i >= 8 && i < 16) continue;
    uv.setY(i, uv.getY(i) * scale);
  }
  uv.needsUpdate = true;
  return geo;
}

// 무너진 유적 모양: 칸 좌표로 정해지는 높이 (다시 만들어도 같은 모양)
const RUIN_LEVELS = [2.0, 2.7, 3.3, 4.0, 4.6];
function ruinHeight(r, c) {
  const hash = ((r * 73856093) ^ (c * 19349663)) >>> 0;
  return RUIN_LEVELS[hash % RUIN_LEVELS.length];
}

export class Maze {
  constructor({ scene, resources }) {
    this.resources = resources;
    this.group = new THREE.Group();
    scene.add(this.group);

    // 모든 난이도가 공유하는 자원
    const shared = resources.scoped('maze-shared');
    this.floorTex = createPatternTextures('ashlar'); // 바닥은 밝은 판석
    shared(this.floorTex.map);
    shared(this.floorTex.bumpMap);

    this.wallMat = shared(new THREE.MeshStandardMaterial());
    this.mossMat = shared(new THREE.MeshStandardMaterial({ color: 0x5c8d3b, roughness: 0.92 }));
    this.capGeo = shared(new THREE.BoxGeometry(CELL_SIZE * 0.42, 0.55, CELL_SIZE * 0.42));
    this.crenelGeo = shared(new THREE.BoxGeometry(CELL_SIZE * 0.34, 0.8, CELL_SIZE * 0.34));
    this.mossGeo = shared(new THREE.DodecahedronGeometry(0.45, 0));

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

    this.wallStyleKey = null;
    this.wallShapeKey = DEFAULT_WALL_SHAPE;
    this.customWallColor = null; // null이면 재질 기본색
    this.setWallStyle(DEFAULT_WALL_STYLE);
  }

  // ── 벽 디자인 ────────────────────────────────────────────────

  get wallStyle() {
    return WALL_STYLES[this.wallStyleKey];
  }

  get wallColor() {
    return this.customWallColor ?? this.wallStyle.color;
  }

  setWallStyle(key) {
    const style = WALL_STYLES[key];
    if (!style) throw new Error(`알 수 없는 벽 재질: ${key}`);
    const patternChanged = !this.wallStyleKey || this.wallStyle.pattern !== style.pattern;
    this.wallStyleKey = key;

    if (patternChanged) {
      this.resources.disposeScope('wall-texture');
      const own = this.resources.scoped('wall-texture');
      const { map, bumpMap } = createPatternTextures(style.pattern);
      this.wallMat.map = own(map);
      this.wallMat.bumpMap = own(bumpMap);
    }
    this.wallMat.roughness = style.roughness;
    this.wallMat.metalness = style.metalness;
    this.wallMat.bumpScale = style.bumpScale;
    this.wallMat.color.setHex(this.wallColor);
    this.wallMat.needsUpdate = true;
  }

  // hex 숫자 또는 null(재질 기본색)
  setWallColor(hex) {
    this.customWallColor = hex;
    this.wallMat.color.setHex(this.wallColor);
  }

  // 모양이 바뀌면 메시만 다시 만듭니다. 충돌 판정은 그대로라 플레이어 위치는 유지됩니다.
  setWallShape(key) {
    if (!WALL_SHAPES[key]) throw new Error(`알 수 없는 벽 모양: ${key}`);
    this.wallShapeKey = key;
    if (this.key) this.load(this.key);
  }

  // 환경 프리셋의 이끼 색을 적용합니다.
  applyPalette({ mossColor }) {
    this.mossMat.color.setHex(mossColor);
  }

  // ── 미로 생성 ────────────────────────────────────────────────

  load(key) {
    const data = MAZES[key];
    if (!data) throw new Error(`알 수 없는 난이도: ${key}`);

    this.resources.clearGroup(this.group, 'maze-level');
    const own = this.resources.scoped('maze-level');
    this.beamMat = null;
    this.exitLight = null;

    this.key = key;
    this.label = data.label;
    this.grid = data.grid;
    this.rows = data.grid.length;
    this.cols = data.grid[0].length;
    this.start = data.start;
    this.exit = data.exit;
    this.wallBoxes = [];

    const shape = WALL_SHAPES[this.wallShapeKey];
    const geoCache = new Map();
    const wallGeo = (h) => {
      if (!geoCache.has(h)) geoCache.set(h, own(createWallGeometry(h)));
      return geoCache.get(h);
    };
    const crenels = [];

    this.#buildFloor(own);

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        const pos = this.gridToWorld(r, c);

        if (cell === CELL.WALL) this.#buildWall(r, c, pos, shape, wallGeo, crenels);
        else if (cell === CELL.START) this.#buildArchway(own, pos, 'START', false);
        else if (cell === CELL.EXIT) this.#buildArchway(own, pos, 'EXIT', true);
        else if (cell === CELL.OBELISK) this.#buildObelisk(own, pos);
      }
    }

    if (crenels.length) this.#buildCrenels(own, crenels);

    this.startWorld = this.gridToWorld(this.start[0], this.start[1]);
    this.exitWorld = this.gridToWorld(this.exit[0], this.exit[1]);
    this.pathLength = this.#shortestPathLength();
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

  // 시작→출구 최단 경로 길이(칸 수). 별점 기준 시간 계산에 씁니다.
  #shortestPathLength() {
    const { rows, cols, grid } = this;
    const dist = new Map([[this.start.join(), 0]]);
    const queue = [this.start];
    for (let i = 0; i < queue.length; i++) {
      const [r, c] = queue[i];
      const d = dist.get(`${r},${c}`);
      if (r === this.exit[0] && c === this.exit[1]) return d;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr;
        const nc = c + dc;
        const key = `${nr},${nc}`;
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
        if (grid[nr][nc] === CELL.WALL || dist.has(key)) continue;
        dist.set(key, d + 1);
        queue.push([nr, nc]);
      }
    }
    return rows + cols; // 경로가 없을 때의 대략값 (데이터 검사로 발생하지 않음을 확인함)
  }

  isAtExit(x, z) {
    return Math.hypot(x - this.exitWorld.x, z - this.exitWorld.z) < EXIT_RADIUS;
  }

  #buildFloor(own) {
    const map = own(this.floorTex.map.clone());
    const bumpMap = own(this.floorTex.bumpMap.clone());
    map.needsUpdate = bumpMap.needsUpdate = true;
    map.repeat.set(this.cols, this.rows);
    bumpMap.repeat.set(this.cols, this.rows);

    const floor = new THREE.Mesh(
      own(new THREE.PlaneGeometry(this.cols * CELL_SIZE, this.rows * CELL_SIZE)),
      own(new THREE.MeshStandardMaterial({
        map, bumpMap, color: 0xb9b2a4, bumpScale: 0.08, roughness: 0.88, metalness: 0.05,
      })),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);
  }

  #buildWall(r, c, pos, shape, wallGeo, crenels) {
    const isOuter = r === 0 || r === this.rows - 1 || c === 0 || c === this.cols - 1;
    let h = shape.ruined && !isOuter ? ruinHeight(r, c) : shape.height;
    if (isOuter) h += 0.5;

    const wall = new THREE.Mesh(wallGeo(h), this.wallMat);
    wall.position.set(pos.x, h / 2, pos.z);
    wall.castShadow = wall.receiveShadow = true;
    this.group.add(wall);

    if (shape.crenels) {
      crenels.push([pos.x - CELL_SIZE * 0.25, h + 0.4, pos.z - CELL_SIZE * 0.25]);
      crenels.push([pos.x + CELL_SIZE * 0.25, h + 0.4, pos.z + CELL_SIZE * 0.25]);
    } else if (isOuter && (r + c) % 2 === 0) {
      const cap = new THREE.Mesh(this.capGeo, this.wallMat);
      cap.position.set(pos.x, h + 0.25, pos.z);
      cap.castShadow = cap.receiveShadow = true;
      this.group.add(cap);
    }

    if ((r * 7 + c * 13) % 5 === 0) {
      const moss = new THREE.Mesh(this.mossGeo, this.mossMat);
      moss.scale.set(1.4, 0.6, 1.4);
      moss.position.set(pos.x + (r % 2 === 0 ? 1 : -1) * CELL_SIZE * 0.48, 0.2, pos.z);
      moss.castShadow = moss.receiveShadow = true;
      this.group.add(moss);
    }

    this.wallBoxes.push({
      minX: pos.x - CELL_SIZE / 2,
      maxX: pos.x + CELL_SIZE / 2,
      minZ: pos.z - CELL_SIZE / 2,
      maxZ: pos.z + CELL_SIZE / 2,
    });
  }

  // 톱니는 수가 많아 인스턴싱으로 한 번에 그립니다.
  #buildCrenels(own, positions) {
    const mesh = own(new THREE.InstancedMesh(this.crenelGeo, this.wallMat, positions.length));
    const m = new THREE.Matrix4();
    positions.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  #buildArchway(own, pos, label, isExit) {
    const pillarGeo = own(new THREE.BoxGeometry(0.75, WALL_HEIGHT, 1.3));
    const left = new THREE.Mesh(pillarGeo, this.wallMat);
    const right = new THREE.Mesh(pillarGeo, this.wallMat);
    left.position.set(pos.x - CELL_SIZE * 0.42, WALL_HEIGHT / 2, pos.z);
    right.position.set(pos.x + CELL_SIZE * 0.42, WALL_HEIGHT / 2, pos.z);

    const lintel = new THREE.Mesh(own(new THREE.BoxGeometry(CELL_SIZE * 1.15, 1.05, 1.45)), this.wallMat);
    lintel.position.set(pos.x, WALL_HEIGHT - 0.35, pos.z);

    for (const m of [left, right, lintel]) m.castShadow = m.receiveShadow = true;
    this.group.add(left, right, lintel);

    // 표지판: 출구는 안팎 양면, 시작은 안쪽 한 면
    // 표지판은 스스로 빛나(emissive) 밤에도 읽을 수 있습니다.
    const signGeo = own(new THREE.PlaneGeometry(2.5, 0.62));
    const signTex = own(createSignTexture(label, isExit ? '#d9c96b' : '#a8a294'));
    const signMat = own(new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: isExit ? 0.75 : 0.35,
    }));
    const sides = isExit ? [0.74, -0.74] : [0.74];
    for (const offsetZ of sides) {
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(pos.x, WALL_HEIGHT - 0.35, pos.z + offsetZ);
      if (offsetZ < 0) sign.rotation.y = Math.PI;
      this.group.add(sign);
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

  // 매 프레임 — 출구 빛기둥과 조명이 맥박치듯 빛납니다.
  update(timeSec) {
    if (this.beamMat) this.beamMat.uniforms.time.value = timeSec;
    if (this.exitLight) this.exitLight.intensity = EXIT_LIGHT * (0.85 + 0.15 * Math.sin(timeSec * 2.2));
  }

  #buildObelisk(own, pos) {
    const base = new THREE.Mesh(own(new THREE.BoxGeometry(2.4, 1.0, 2.4)), this.wallMat);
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
