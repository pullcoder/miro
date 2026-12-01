// 게임 전역 상수와 환경 프리셋

// 미로 치수
export const MAZE = {
  CELL_SIZE: 4.2,
  WALL_HEIGHT: 4.0,
  EXIT_RADIUS: 2.2, // 출구 중심에서 이 거리 안에 들어오면 탈출
};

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
  DEFAULT_SCALE: 1,
  MAX_SCALE: 600,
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

// 계절·동굴 환경 프리셋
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
    particleCount: 420,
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
    particleCount: 280,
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
    particleCount: 460,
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
    particleCount: 650,
    particleSize: 0.34,
    particleSpeedY: -2.1,
    sunIntensity: 1.65,
    fogDensity: 0.017,
  },
  cave: {
    label: '동굴',
    isCave: true,
    groundColor: 0x2b2d30,
    mossColor: 0x2e6f73,
    daySkyTop: 0x14171c,
    daySkyBottom: 0x22262e,
    sunsetSkyTop: 0x19151a,
    sunsetSkyBottom: 0x2c2228,
    nightSkyTop: 0x0b0d12,
    nightSkyBottom: 0x151922,
    particleColor: 0x72efdd, // 발광 포자
    particleGlow: 3.2, // 포자가 은은히 빛나도록
    grade: { tint: 0xe2fbff, saturation: 1.05 }, // 청록 동굴
    particleCount: 340,
    particleSize: 0.28,
    particleSpeedY: 0.35,
    sunIntensity: 0.15,
    fogDensity: 0.022,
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
  CAVE_HEMI: 0.95,
  CAVE_AMBIENT: 0.4,
  CAVE_LANTERN: 28,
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

// 벽 재질 — pattern은 Maze.js의 절차적 텍스처 종류입니다.
// 텍스처는 밝은 무채색으로 만들고 color로 색을 입히므로, 색상 선택기로 어떤 색이든 적용할 수 있습니다.
export const WALL_STYLES = {
  brick:  { label: '고대 벽돌', pattern: 'brick',  color: 0xc9bea8, roughness: 0.86, metalness: 0.05, bumpScale: 0.16 },
  ashlar: { label: '사암 블록', pattern: 'ashlar', color: 0xe0c08e, roughness: 0.9,  metalness: 0.02, bumpScale: 0.12 },
  cobble: { label: '자갈 석벽', pattern: 'cobble', color: 0xa9a59b, roughness: 0.95, metalness: 0.02, bumpScale: 0.22 },
  plank:  { label: '목재 판자', pattern: 'plank',  color: 0xb07a45, roughness: 0.8,  metalness: 0.0,  bumpScale: 0.1 },
  hedge:  { label: '생울타리', pattern: 'hedge',  color: 0x5f9a45, roughness: 1.0,  metalness: 0.0,  bumpScale: 0.3 },
  marble: { label: '대리석',   pattern: 'marble', color: 0xeeebe4, roughness: 0.35, metalness: 0.05, bumpScale: 0.03 },
  basalt: { label: '흑요석',   pattern: 'marble', color: 0x3b3a48, roughness: 0.28, metalness: 0.25, bumpScale: 0.03 },
};
export const DEFAULT_WALL_STYLE = 'brick';

// 벽 모양 — 충돌 판정은 모두 같고(칸 단위 상자) 보이는 형태만 다릅니다.
export const WALL_SHAPES = {
  block:      { label: '기본 블록', height: 4.0 },
  tall:       { label: '높은 성벽', height: 6.0 },
  low:        { label: '낮은 담장 (너머가 보임)', height: 1.3 },
  battlement: { label: '톱니 성곽', height: 4.0, crenels: true },
  ruined:     { label: '무너진 유적', height: 4.0, ruined: true },
};
export const DEFAULT_WALL_SHAPE = 'block';
