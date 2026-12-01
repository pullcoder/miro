// 게임 초기화와 모듈 연결
//
// 흐름: 시작 화면에서 난이도 선택 → 즉시 미로 생성·시작
//       플레이 중 ESC → 일시정지 + 설정 화면 → 재개 / 메인 화면
//       출구 도달 → 클리어 화면 → 새 도전(메인 화면)
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { RENDER, PLAYER, MAZE, RATING, TIME_OF_DAY, GAME_SPEEDS } from './config.js';
import { GameState } from './GameState.js';
import { GameLoop } from './GameLoop.js';
import { ResourceManager } from './ResourceManager.js';
import { Maze } from './Maze.js';
import { Environment } from './Environment.js';
import { InputController } from './InputController.js';
import { PlayerController } from './PlayerController.js';
import { HUD } from './HUD.js';
import { SaveData } from './SaveData.js';
import { Settings, SettingsPanel } from './Settings.js';
import { AudioManager } from './AudioManager.js';
import { PostFX } from './PostFX.js';
import { CinematicCamera } from './CinematicCamera.js';
import { MouseLook } from './MouseLook.js';

// ── 1. 렌더러·씬·카메라 ───────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER.MAX_PIXEL_RATIO));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  RENDER.FOV, window.innerWidth / window.innerHeight, RENDER.NEAR, RENDER.FAR,
);
const controls = new PointerLockControls(camera, document.body);

// ── 2. 시스템 생성 ────────────────────────────────────────────
const gameState = new GameState();
const settings = new Settings();
const save = new SaveData();
const resources = new ResourceManager();
const environment = new Environment({ scene, camera, resources });
const maze = new Maze({
  scene,
  resources,
  anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
});
const input = new InputController({
  isActive: () => gameState.isPlaying(),
  wheelStep: PLAYER.WHEEL_STEP,
});
// 드래그 시점 조작(포인터 잠금 대안) — 드래그 모드로 플레이 중일 때만 동작
const mouseLook = new MouseLook({
  camera,
  element: renderer.domElement,
  isActive: () => gameState.isPlaying() && settings.get('controlMode') === 'drag',
});
const player = new PlayerController({ camera, maze, input, look: mouseLook });
const hud = new HUD();
const audio = new AudioManager();
const postFX = new PostFX({ renderer, scene, camera });
const cinematic = new CinematicCamera(camera);

const loop = new GameLoop({
  gameState, environment, player, maze, hud, audio, postFX, cinematic, camera,
  onClear(elapsed) {
    audio.clear();
    const { par3, par2 } = parTimes();
    const stars = elapsed <= par3 ? 3 : elapsed <= par2 ? 2 : 1;
    const result = save.submitClear(maze.key, { time: elapsed, stars });
    hud.showClearResult({
      elapsed,
      stars,
      par3,
      isNewBest: result.isNewBest,
      previousBest: result.previousBest,
      isRandom: maze.isRandom,
      clears: result.record.clears,
      summary: `${maze.label} 맵 #${maze.seed} · ${environment.preset.label} · 종료 시각 ${environment.clockText}`,
    });
    hud.setRecords(save.records);
    // 순서 중요: 상태를 먼저 cleared로 바꿔야 unlock 이벤트가 paused로 덮어쓰지 않습니다.
    gameState.set('cleared');
    controls.unlock();
  },
});

// ── 3. 설정 → 게임 반영 ───────────────────────────────────────
// 설정 값이 바뀔 때마다(그리고 시작 시 한 번) 해당 모듈에 즉시 반영합니다.
const syncClock = () => hud.updateClock(environment.clockText, environment.phaseLabel);

const APPLY_SETTING = {
  timeOfDay: (v) => { environment.setTimeHours(TIME_OF_DAY[v].hours); syncClock(); },
  gameSpeed: (v) => { loop.speed = v; hud.setSpeed(v); },
  season: (v) => {
    const preset = environment.setEnvironment(v);
    audio.setEnvironment(v);
    hud.setEnvironment(preset.label);
    syncClock();
  },
  wallMaterial: (v) => maze.setWallMaterial(v),
  floorMaterial: (v) => maze.setFloorMaterial(v),
  masterVolume: (v) => audio.setVolumes({ master: v }),
  sfxVolume: (v) => audio.setVolumes({ sfx: v }),
  ambientVolume: (v) => audio.setVolumes({ ambient: v }),
  muted: (v) => audio.setVolumes({ muted: v }),
  brightness: (v) => { renderer.toneMappingExposure = v; },
  effects: (v) => postFX.setEnabled(v),
  controlMode: (v) => { document.body.dataset.control = v; }, // CSS가 드래그 모드 커서를 바꿈
  mouseSensitivity: (v) => {
    controls.pointerSpeed = v;
    mouseLook.sensitivity = v;
  },
};
settings.subscribe((key, value) => APPLY_SETTING[key]?.(value));
new SettingsPanel(document.getElementById('settings-panel'), settings);
new SettingsPanel(document.getElementById('start-controls'), settings); // 시작 화면의 조작 방식 선택

// ── 4. 게임 흐름 ──────────────────────────────────────────────
// 별점 기준 시간: 최단 경로(+시작 아치까지 1칸)를 걷기 속도로 걸은 시간의 배수
function parTimes() {
  const ideal = ((maze.pathLength + 1) * MAZE.CELL_SIZE) / PLAYER.WALK_SPEED;
  return { par3: ideal * RATING.THREE_STAR, par2: ideal * RATING.TWO_STAR };
}

// 새 도전 준비: 위치·스태미나·타이머 초기화, 시각은 설정한 시간대로
function resetRun() {
  player.reset();
  loop.resetElapsed();
  input.clear();
  environment.setTimeHours(TIME_OF_DAY[settings.get('timeOfDay')].hours);
  syncClock();
  hud.resetRun(player.status);
}

// 난이도 크기로 새 무작위 미로를 만들고 도전을 준비합니다.
function loadDifficulty(key) {
  maze.load(key);
  hud.setDifficulty(maze);
  resetRun();
}

// 시작 화면: 난이도를 고르면 새 미로를 만들고 바로 시작합니다 (같은 난이도도 매번 다른 미로).
function selectDifficulty(key) {
  if (gameState.current !== 'menu') return;
  loadDifficulty(key);
  if (maze.isRandom) hud.showNotice(`이번 미로: ${maze.cols}×${maze.rows} · 맵 #${maze.seed}`, 3000);
  enterPlay();
}

function resume() {
  if (gameState.current === 'paused') enterPlay();
}

// 플레이 시작·재개
//  - 잠금 모드: 포인터 잠금을 요청하고, 브라우저가 허용하면('lock' 이벤트) playing으로
//  - 드래그 모드: 잠금 없이 바로 playing으로
function enterPlay() {
  if (settings.get('controlMode') === 'drag') gameState.set('playing');
  else requestLock();
}

// 일시정지 (ESC 외에 P 키, 드래그 모드의 ESC도 여기로)
function pause() {
  if (!gameState.isPlaying()) return;
  if (document.pointerLockElement) controls.unlock(); // 'unlock' 이벤트가 paused로 전환
  else gameState.set('paused');
}

// 일시정지 → 메인 화면, 클리어 → 새 도전 (둘 다 시작 화면으로)
function returnToMenu() {
  if (!gameState.can('menu')) return;
  resetRun();
  gameState.set('menu');
}

// ── 포인터 잠금 요청과 실패 처리 ─────────────────────────────
// 브라우저는 잠금이 풀린 직후(약 1초) 다시 잠그는 것을 거절합니다. 이건 잠시 기다리면 되는 경우이고,
// 그 외의 실패는 미리보기 창·임베드 페이지처럼 잠금 자체가 막힌 환경이므로 드래그 모드로 전환합니다.
const RELOCK_COOLDOWN_MS = 1500;
let lastUnlockAt = 0;
let lockPending = false;

function requestLock() {
  if (typeof document.body.requestPointerLock !== 'function') {
    fallbackToDrag('이 브라우저는 마우스 잠금을 지원하지 않아');
    return;
  }
  lockPending = true;
  try {
    const result = document.body.requestPointerLock();
    result?.catch?.(handleLockFailure); // 최신 브라우저는 Promise로 거절을 알립니다.
  } catch {
    handleLockFailure();
  }
}

function handleLockFailure() {
  if (!lockPending) return; // Promise 거절과 pointerlockerror가 둘 다 와도 한 번만 처리
  lockPending = false;
  if (performance.now() - lastUnlockAt < RELOCK_COOLDOWN_MS) {
    hud.showNotice('방금 마우스 잠금이 풀려서 브라우저가 잠시 막았습니다. 1초 뒤에 다시 시도해 주세요.');
  } else {
    fallbackToDrag('마우스 잠금이 차단된 환경이라');
  }
}

function fallbackToDrag(reason) {
  settings.set('controlMode', 'drag');
  hud.showNotice(`${reason} 드래그 방식으로 바꿨습니다. 왼쪽 버튼을 누른 채 끌어서 시점을 돌리세요 (Q/E 키로도 회전).`, 7000);
  if (gameState.is('menu', 'paused')) gameState.set('playing');
}

document.addEventListener('pointerlockerror', handleLockFailure);

// ── 5. 상태 ↔ 화면 · 포인터 잠금 동기화 ───────────────────────
gameState.subscribe((state, previous) => {
  hud.setState(state);
  if (state !== 'playing') input.clear(); // 정지·메뉴로 갈 때 눌려 있던 키 해제
  audio.setActive(state === 'playing');
  environment.setAerial(state === 'menu');

  // 메뉴 시네마틱에서 시작할 때: 카메라를 시작 지점으로 옮기고 검은 화면에서 밝아지게
  if (state === 'playing' && previous === 'menu') {
    player.placeAtStart();
    hud.fadeIn();
  }
});

controls.addEventListener('lock', () => {
  lockPending = false;
  if (gameState.is('menu', 'paused')) gameState.set('playing');
});

controls.addEventListener('unlock', () => {
  lastUnlockAt = performance.now();
  input.clear();
  if (gameState.current === 'playing') gameState.set('paused');
});

// ── 6. 입력 연결 ──────────────────────────────────────────────
hud.bindControls({
  onSelectDifficulty: selectDifficulty,
  onResume: resume,
  onMainMenu: returnToMenu,
  onNewChallenge: returnToMenu,
  onButtonClick: () => audio.ui(),
});

// 브라우저는 사용자 입력 전 소리 재생을 막으므로, 첫 클릭·키 입력 때 오디오를 켭니다.
const unlockAudio = () => audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });

const notifyIfPlaying = (text) => {
  if (gameState.isPlaying()) hud.showNotice(text, 900);
};

input.on('jump', () => {
  if (gameState.isPlaying() && player.jump()) audio.jump();
});
input.on('toggleMinimap', () => hud.toggleMinimap());
input.on('pause', pause);
input.on('selectDifficulty', (key) => selectDifficulty(key));
input.on('toggleMute', () => {
  settings.set('muted', !settings.get('muted'));
  notifyIfPlaying(settings.get('muted') ? '음소거 (N)' : '소리 켜짐 (N)');
});
input.on('confirm', () => {
  if (gameState.current === 'paused') resume();
  else if (gameState.current === 'cleared') returnToMenu();
});

// 게임 속도 [ / ]
const stepSpeed = (dir) => {
  const i = GAME_SPEEDS.indexOf(settings.get('gameSpeed'));
  const next = GAME_SPEEDS[Math.min(GAME_SPEEDS.length - 1, Math.max(0, i + dir))];
  settings.set('gameSpeed', next);
  notifyIfPlaying(`게임 속도 ${next}x`);
};
input.on('speedDown', () => stepSpeed(-1));
input.on('speedUp', () => stepSpeed(1));

// 밝기 - / =
const stepBrightness = (delta) => {
  const v = Math.round((settings.get('brightness') + delta) * 20) / 20;
  settings.set('brightness', THREE.MathUtils.clamp(v, RENDER.MIN_BRIGHTNESS, RENDER.MAX_BRIGHTNESS));
  notifyIfPlaying(`밝기 ${Math.round(settings.get('brightness') * 100)}%`);
};
input.on('brightnessDown', () => stepBrightness(-0.1));
input.on('brightnessUp', () => stepBrightness(0.1));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postFX.setSize(window.innerWidth, window.innerHeight);
});

// ── 7. 페이지를 떠날 때 자원 정리 ─────────────────────────────
window.addEventListener('pagehide', () => {
  loop.stop();
  input.dispose();
  controls.dispose();
  mouseLook.dispose();
  resources.disposeAll();
  postFX.dispose();
  renderer.dispose();
  audio.dispose();
});

// ── 8. 시작 ───────────────────────────────────────────────────
// 시작 화면 뒤 시네마틱 배경용 미로 (난이도를 고르면 새 미로로 바뀝니다)
loadDifficulty('beginner');
hud.setRecords(save.records);
loop.start();

// index.html의 부팅 감시 스크립트에 정상 시작을 알립니다.
window.__mazeBooted = true;
