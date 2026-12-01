// 게임 전역 상수와 환경 프리셋

// 미로 치수
export const MAZE = {
  CELL_SIZE: 4.2,
  WALL_HEIGHT: 4.0,
  EXIT_RADIUS: 2.2, // 출구 중심에서 이 거리 안에 들어오면 탈출
};

// 난이도
//  - 초급·중급·고급: 맵 번호(seed)를 고정해 항상 같은 미로 → 기록을 공정하게 비교하고 단축하는 재미
//    (경로 길이가 상위 30~40%인 맵을 골라 너무 쉽거나 길지 않게, 출구 방향은 난이도마다 다르게)
//  - 랜덤: 매번 새 미로. 크기도 RANDOM_SIZES 중에서 맵 번호로 정해지므로 번호 하나로 같은 미로를 재현
export const DIFFICULTIES = {
  beginner: { label: '초급', size: 25, seed: 100000 }, // 경로 64칸, 출구 위쪽
  intermediate: { label: '중급', size: 33, seed: 100013 }, // 경로 92칸, 출구 왼쪽
  advanced: { label: '고급', size: 41, seed: 100018 }, // 경로 112칸, 출구 오른쪽
  random: { label: '랜덤', random: true },
};
export const RANDOM_SIZES = [25, 33, 41];

// 셀 종류
export const CELL = {
  PATH: 0,
  WALL: 1,
  START: 2,
  PLAZA: 3,
  OBELISK: 4,
  EXIT: 5,
};

// 플레이어 이동·물리
export const PLAYER = {
  HEIGHT: 1.68,
  RADIUS: 0.65,
  WALK_SPEED: 7.8,
  SPRINT_SPEED: 13.8,
  SLOW_WALK_SPEED: 3.8,
  GRAVITY: 22.0,
  JUMP_VELOCITY: 7.6,
  WHEEL_STEP: 1.4,
  WHEEL_MAX: 4.5,
  WHEEL_SPEED: 3.4,
  WHEEL_DAMPING: 0.06, // 1초 후 남는 관성 비율
  TURN_SPEED: 2.2, // Q/E 키 회전 속도 (rad/s)
};

// 스태미나
export const STAMINA = {
  MAX: 100,
  SPRINT_DRAIN_PER_SEC: 35,
  JUMP_COST: 20,
  REGEN_PER_SEC: 16,
  SLOW_REGEN_PER_SEC: 22,
  EXHAUSTED_REGEN_PER_SEC: 10,
  RECOVER_THRESHOLD: 35, // 탈진 후 이 값까지 회복되면 다시 달릴 수 있음
};

// 시간 흐름
export const TIME = {
  DEFAULT_HOURS: 10.0,
  HOURS_PER_SECOND: 0.05, // 1배속에서 실제 1초당 게임 시간 (약 3분)
};

// 렌더링·조명
export const RENDER = {
  FOV: 70,
  NEAR: 0.1,
  FAR: 340,
  MAX_PIXEL_RATIO: 2,
  DEFAULT_BRIGHTNESS: 1.35, // 톤매핑 노출값 (밝기 설정 기본값)
  MIN_BRIGHTNESS: 0.6,
  MAX_BRIGHTNESS: 2.6,
  SHADOW_MAP_SIZE: 2048,
  SHADOW_BOUND: 55, // 플레이어 주변 그림자 범위(m) — 작을수록 선명
  SUN_ORBIT_RADIUS: 115,
};

// 계절 환경 프리셋 (파티클 수는 성능을 위해 화면에 필요한 만큼만)
export const ENV_PRESETS = {
  spring: {
    label: '봄',
    groundColor: 0x4e7538,
    mossColor: 0x5c8d3b,
    foliageColor: 0x679e3c,
    daySkyTop: 0x6ba4d9,
    daySkyBottom: 0xd9ecd4,
    sunsetSkyTop: 0xd96b52,
    sunsetSkyBottom: 0xf7c588,
    nightSkyTop: 0x0c162b,
    nightSkyBottom: 0x1d2f4d,
    particleColor: 0xffc8dd, // 벚꽃 꽃잎
    particleGlow: 1.0,
    grade: { tint: 0xfff2f4, saturation: 1.08 }, // 화사한 분홍빛
    particleCount: 220,
    particleSize: 0.28,
    particleSpeedY: -0.9,
    sunIntensity: 1.85,
    fogDensity: 0.0125,
  },
  summer: {
    label: '여름',
    groundColor: 0x376328,
    mossColor: 0x3f7829,
    foliageColor: 0x2d6624,
    daySkyTop: 0x3b82c4,
    daySkyBottom: 0xcbe8f5,
    sunsetSkyTop: 0xc84b31,
    sunsetSkyBottom: 0xf4a261,
    nightSkyTop: 0x091224,
    nightSkyBottom: 0x182a42,
    particleColor: 0xfff3b0, // 햇살 먼지·반딧불
    particleGlow: 2.6, // 반딧불이 빛나도록
    grade: { tint: 0xfff8e6, saturation: 1.15 }, // 쨍한 여름
    particleCount: 160,
    particleSize: 0.28,
    particleSpeedY: 0.25,
    sunIntensity: 2.25,
    fogDensity: 0.0125,
  },
  autumn: {
    label: '가을',
    groundColor: 0x7a5c2e,
    mossColor: 0xb85d28,
    foliageColor: 0xc85a24,
    daySkyTop: 0x6e8fb3,
    daySkyBottom: 0xf2dfc2,
    sunsetSkyTop: 0xb83b27,
    sunsetSkyBottom: 0xf29e4c,
    nightSkyTop: 0x111524,
    nightSkyBottom: 0x262238,
    particleColor: 0xe86a24, // 단풍 낙엽
    particleGlow: 1.0,
    grade: { tint: 0xffe9d2, saturation: 1.1 }, // 따뜻한 주황
    particleCount: 240,
    particleSize: 0.28,
    particleSpeedY: -1.3,
    sunIntensity: 1.75,
    fogDensity: 0.0125,
  },
  winter: {
    label: '겨울',
    groundColor: 0xdbe5ec,
    mossColor: 0xc5d6e2,
    foliageColor: 0xdbe7f0,
    trunkColor: 0x5c534c,
    daySkyTop: 0x7e9cb8,
    daySkyBottom: 0xe8eff5,
    sunsetSkyTop: 0x8c6d8c,
    sunsetSkyBottom: 0xf2c6b6,
    nightSkyTop: 0x091322,
    nightSkyBottom: 0x1a2d47,
    particleColor: 0xffffff, // 눈발
    particleGlow: 1.0,
    grade: { tint: 0xe8f2ff, saturation: 0.88 }, // 차가운 푸른빛
    particleCount: 320,
    particleSize: 0.34,
    particleSpeedY: -2.1,
    sunIntensity: 1.65,
    fogDensity: 0.017,
  },
};

export const DEFAULT_TRUNK_COLOR = 0x4a3b2c;

// 조명 세기 — 밤에도 길이 보이도록 최소 밝기를 보장합니다.
export const LIGHTING = {
  NIGHT_HEMI_COLOR: 0x9fb6e6, // 달빛에 비친 하늘빛
  DAY_HEMI_COLOR: 0xf4f9ff,
  HEMI_NIGHT: 0.95,
  HEMI_DAY: 1.5,
  AMBIENT_NIGHT: 0.45,
  AMBIENT_DAY: 0.2,
  MOON_INTENSITY: 1.1,
  LANTERN_MAX: 24, // 한밤중 횃불 세기
  LANTERN_DISTANCE: 32,
  LANTERN_DECAY: 1.3,
};

// 후처리 — 밝기가 BLOOM_THRESHOLD를 넘는 것(태양, 수정, 출구 빛, 반딧불)만 번집니다.
export const POSTFX = {
  BLOOM_STRENGTH: 0.65,
  BLOOM_RADIUS: 0.55,
  BLOOM_THRESHOLD: 1.0,
  VIGNETTE: 0.38,
  NIGHT_TINT: 0x9db8ff, // 밤의 푸른 기운
  NIGHT_TINT_AMOUNT: 0.35,
  MAX_RADIANCE: 64, // 픽셀 밝기 상한 — 비정상적으로 밝은 점이 거대하게 번지는 것을 막음
};

// 별점 — 기준 시간 = 최단 경로를 걷기 속도로 쉬지 않고 걸었을 때의 시간
//   ★★★: 기준 × THREE_STAR 이내 / ★★: 기준 × TWO_STAR 이내 / ★: 그 외
export const RATING = {
  THREE_STAR: 1.6,
  TWO_STAR: 3.0,
};

// 사운드 (볼륨은 0~1)
export const AUDIO = {
  DEFAULT_VOLUMES: { master: 0.8, sfx: 0.9, ambient: 0.6, muted: false },
  MENU_AMBIENT_DUCK: 0.4, // 메뉴·일시정지 중 환경음 비율
  BEACON_GAIN: 0.22, // 출구 종소리 크기
};

// 시간대 (설정 화면 버튼) — 선택한 시각에서 시작해 플레이 중 시간이 흐릅니다.
export const TIME_OF_DAY = {
  sunrise: { label: '일출', hours: 6.5 },
  day: { label: '낮', hours: 12.5 },
  sunset: { label: '일몰', hours: 17.8 },
  night: { label: '밤', hours: 23.5 },
};

// 게임 속도 배율 — 이동·시간 흐름·타이머가 모두 같은 배율로 진행됩니다.
export const GAME_SPEEDS = [0.5, 1, 1.5, 2];

// 표면 재질 — Maze.js가 같은 생성기로 색·노멀·거칠기 맵을 만듭니다.
//   rows × cols : 텍스처 한 장(벽 한 칸 4.2m×4m, 바닥 한 칸 4.2m×4.2m)에 들어가는 블록 수
//   stagger     : 줄마다 반 칸씩 엇갈려 쌓기(벽돌 쌓기)
//   gap         : 줄눈(모르타르) 두께(px, 텍스처 512px 기준)
//   palette     : 블록마다 무작위로 고르는 기본색, variation: 블록별 밝기 편차
//   bevel       : 블록 모서리 둥글림(px), normalStrength: 요철 강도
const brickBase = {
  rows: 16, cols: 4, stagger: true, gap: 5, bevel: 3,
  variation: 0.1, roughness: 0.84, mortarRoughness: 0.97, normalStrength: 2.4, chipChance: 0.18,
};

export const WALL_MATERIALS = {
  brick: {
    ...brickBase,
    label: '붉은 벽돌',
    palette: [0x9c4a32, 0xa8553a, 0x8a3f2b, 0xb4603f, 0x7e3a28, 0x99503a],
    mortar: 0xc9c0b0,
  },
  sandBrick: {
    ...brickBase,
    label: '황토 벽돌',
    palette: [0xc9a26b, 0xd4b07a, 0xb8925e, 0xdcbb88, 0xc09a66],
    mortar: 0xeae1d0,
  },
  block: {
    label: '매끈한 블록',
    rows: 4, cols: 2, stagger: true, gap: 3, bevel: 2,
    palette: [0xbdbab2, 0xc4c1b9, 0xb6b3ab],
    mortar: 0x8f8c86,
    variation: 0.03, roughness: 0.72, mortarRoughness: 0.9, normalStrength: 1.2, chipChance: 0,
  },
};

export const FLOOR_MATERIALS = {
  block: {
    label: '기본 블록',
    rows: 2, cols: 2, stagger: false, gap: 4, bevel: 3,
    palette: [0x9e978a, 0xa69f92, 0x958e82],
    mortar: 0x5e5a53,
    variation: 0.04, roughness: 0.86, mortarRoughness: 0.96, normalStrength: 1.5, chipChance: 0,
  },
  brick: {
    ...brickBase,
    label: '벽돌 포장',
    rows: 8, gap: 4,
    palette: [0x8c4a36, 0x7f4331, 0x965240, 0x86483a],
    mortar: 0x6b655c,
    chipChance: 0.08,
  },
  tile: {
    label: '매끈한 타일',
    rows: 4, cols: 4, stagger: false, gap: 2, bevel: 1,
    palette: [0xd8d4cc, 0xdedad2, 0xd2cec6],
    mortar: 0x8a857c,
    variation: 0.015, roughness: 0.38, mortarRoughness: 0.8, normalStrength: 0.8, chipChance: 0,
  },
};
