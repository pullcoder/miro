// 초기화와 전체 시스템 연결
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import {
  RENDER, TIME, PLAYER, MAZE, RATING, ENV_PRESETS, WALL_STYLES, WALL_SHAPES,
  DEFAULT_WALL_STYLE, DEFAULT_WALL_SHAPE,
} from './config.js';
import { MAZES } from './maze-data.js';
import { GameState } from './GameState.js';
import { GameLoop } from './GameLoop.js';
import { ResourceManager } from './ResourceManager.js';
import { Maze } from './Maze.js';
import { Environment } from './Environment.js';
import { InputController } from './InputController.js';
import { PlayerController } from './PlayerController.js';
import { HUD } from './HUD.js';
import { SaveData } from './SaveData.js';
import { AudioManager } from './AudioManager.js';
import { PostFX } from './PostFX.js';
import { CinematicCamera } from './CinematicCamera.js';

// 1. 렌더러·씬·카메라
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER.MAX_PIXEL_RATIO));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = RENDER.DEFAULT_BRIGHTNESS;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  RENDER.FOV, window.innerWidth / window.innerHeight, RENDER.NEAR, RENDER.FAR,
);
const controls = new PointerLockControls(camera, document.body);

// 2. 시스템 생성
const gameState = new GameState();
const resources = new ResourceManager();
const environment = new Environment({ scene, camera, resources });
const maze = new Maze({ scene, resources });
const input = new InputController({
  isActive: () => gameState.isPlaying(),
  wheelStep: PLAYER.WHEEL_STEP,
});
const player = new PlayerController({ camera, maze, input });
const hud = new HUD();
const save = new SaveData();
const audio = new AudioManager(save.settings.volumes);
const postFX = new PostFX({ renderer, scene, camera });
const cinematic = new CinematicCamera(camera);

const loop = new GameLoop({
  gameState, environment, player, maze, hud, audio, postFX, cinematic, camera,
  onClear(elapsed) {
    audio.clear();
    const { par3, par2 } = parTimes();
    const stars = elapsed <= par3 ? 3 : elapsed <= par2 ? 2 : 1;
    const result = save.submitClear(maze.key, { time: elapsed, stars });

    // 순서 중요: 상태를 먼저 cleared로 바꿔야 unlock 이벤트가 paused로 덮어쓰지 않습니다.
    hud.showClearResult({
      elapsed,
      stars,
      par3,
      isNewBest: result.isNewBest,
      previousBest: result.previousBest,
      summary: `${maze.label} (${maze.cols}×${maze.rows}) · ${environment.preset.label} · 종료 시각 ${environment.clockText}`,
    });
    hud.setRecords(save.data.records);
    gameState.set('cleared');
    controls.unlock();
  },
});

// 3. 게임 동작 — 설정 변경은 메뉴·일시정지 화면에서만 허용
const canEditSetup = () => gameState.is('menu', 'paused');

// 별점 기준 시간: 최단 경로(+시작 아치까지 1칸)를 걷기 속도로 걸은 시간의 배수
function parTimes() {
  const ideal = ((maze.pathLength + 1) * MAZE.CELL_SIZE) / PLAYER.WALK_SPEED;
  return { par3: ideal * RATING.THREE_STAR, par2: ideal * RATING.TWO_STAR };
}

function resetRun() {
  player.reset();
  loop.resetElapsed();
  input.clear();
  hud.resetRun(player.status);
}

function changeDifficulty(key) {
  if (!canEditSetup()) return;
  maze.load(key);
  hud.setDifficulty(maze);
  save.updateSettings({ difficulty: key });
  resetRun();
  // 일시정지 중에 난이도를 바꾸면 진행 중이던 도전은 끝나고 새 도전 대기로 돌아갑니다.
  if (gameState.current === 'paused') gameState.set('menu');
}

function changeEnvironment(key) {
  if (!canEditSetup()) return;
  const preset = environment.setEnvironment(key);
  maze.applyPalette(preset);
  audio.setEnvironment(key);
  hud.setEnvironment(key, preset.label);
  save.updateSettings({ environment: key });
  hud.updateClock(environment.clockText, environment.phaseLabel);
}

function setTimeHours(hours) {
  if (!canEditSetup()) return;
  environment.setTimeHours(hours);
  hud.setTimeSetting(environment.timeHours, environment.clockText);
  save.updateSettings({ timeHours: environment.timeHours });
  hud.updateClock(environment.clockText, environment.phaseLabel);
}

function setTimeRate(rate) {
  environment.setTimeScale(rate);
  hud.setTimeRate(environment.timeScale);
  save.updateSettings({ timeScale: environment.timeScale });
}

// 벽 디자인 — 충돌 판정은 바뀌지 않으므로 일시정지 중에 바꿔도 위치가 유지됩니다.
function setWallStyle(key) {
  if (!canEditSetup()) return;
  maze.setWallStyle(key);
  hud.setWallDesign(maze);
  save.updateSettings({ wallStyle: key });
}

function setWallShape(key) {
  if (!canEditSetup()) return;
  maze.setWallShape(key);
  hud.setWallDesign(maze);
  save.updateSettings({ wallShape: key });
}

function setWallColor(hex) {
  if (!canEditSetup()) return;
  maze.setWallColor(hex);
  hud.setWallDesign(maze);
  save.updateSettings({ wallColor: hex });
}

// 밝기(톤매핑 노출) — 밤에 어두우면 플레이 중에도 -/= 키로 조절할 수 있습니다.
function setBrightness(value) {
  const v = THREE.MathUtils.clamp(Math.round(value * 20) / 20, RENDER.MIN_BRIGHTNESS, RENDER.MAX_BRIGHTNESS);
  renderer.toneMappingExposure = v;
  hud.setBrightness(v);
  save.updateSettings({ brightness: v });
  return v;
}

// 빛 번짐·색감 효과 — 느린 PC에서는 끄면 프레임이 올라갑니다.
function setEffects(on) {
  postFX.setEnabled(on);
  hud.setEffects(on);
  save.updateSettings({ effects: on });
}

// 소리 — channel: 'master' | 'sfx' | 'ambient', value: 0~1
function setVolume(channel, value) {
  audio.setVolumes({ [channel]: THREE.MathUtils.clamp(value, 0, 1) });
  hud.setVolumes(audio.volumes);
  save.updateSettings({ volumes: { ...audio.volumes } });
}

function toggleMute() {
  const muted = audio.toggleMute();
  hud.setVolumes(audio.volumes);
  save.updateSettings({ volumes: { ...audio.volumes } });
  if (gameState.isPlaying()) hud.showNotice(muted ? '소리 꺼짐 (N)' : '소리 켜짐 (N)', 900);
}

// 브라우저는 사용자 입력 전 소리 재생을 막으므로, 첫 클릭·키 입력 때 오디오를 켭니다.
const unlockAudio = () => audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });

// 마우스 시점 잠금 요청. 실패하면 이유를 화면에 알려줍니다.
function startOrResume() {
  if (!canEditSetup()) return;
  if (typeof document.body.requestPointerLock !== 'function') {
    hud.showNotice('이 브라우저는 마우스 잠금을 지원하지 않습니다. Chrome 또는 Edge에서 열어 주세요.');
    return;
  }
  try {
    const result = document.body.requestPointerLock();
    // 최신 브라우저는 Promise를 돌려주고, ESC 직후 등에는 거절합니다.
    result?.catch?.(() => hud.showNotice('마우스 잠금이 거절되었습니다. 1초쯤 뒤에 다시 클릭해 주세요.'));
  } catch {
    hud.showNotice('마우스 잠금을 시작할 수 없습니다. 페이지를 한 번 클릭한 뒤 다시 시도해 주세요.');
  }
}

document.addEventListener('pointerlockerror', () => {
  hud.showNotice('마우스 잠금이 차단되었습니다. 미리보기 창이 아닌 일반 브라우저 탭에서 열어 주세요.', 6000);
});

function returnToMenu() {
  if (gameState.current !== 'cleared') return;
  resetRun();
  gameState.set('menu');
}

// 4. 상태 ↔ 화면 · 포인터 잠금 동기화
gameState.subscribe((state, previous) => {
  hud.setState(state);
  audio.setActive(state === 'playing');
  environment.setAerial(state === 'menu');

  // 메뉴 시네마틱에서 시작할 때: 카메라를 시작 지점으로 옮기고 검은 화면에서 밝아지게
  if (state === 'playing' && previous === 'menu') {
    player.placeAtStart();
    hud.fadeIn();
  }
});

controls.addEventListener('lock', () => {
  if (canEditSetup()) gameState.set('playing');
});

controls.addEventListener('unlock', () => {
  input.clear();
  if (gameState.current === 'playing') gameState.set('paused');
});

// 5. 입력 연결
hud.bindControls({
  onStart: startOrResume,
  onDifficulty: changeDifficulty,
  onEnvironment: changeEnvironment,
  onTimeHours: setTimeHours,
  onTimeRate: setTimeRate,
  onDismissClear: returnToMenu,
  onWallStyle: setWallStyle,
  onWallShape: setWallShape,
  onWallColor: setWallColor,
  onBrightness: setBrightness,
  onVolume: setVolume,
  onToggleMute: toggleMute,
  onButtonClick: () => audio.ui(),
  onToggleEffects: () => setEffects(!postFX.enabled),
});

input.on('toggleMute', toggleMute);

input.on('brightnessDown', () => {
  const v = setBrightness(renderer.toneMappingExposure - 0.1);
  if (gameState.isPlaying()) hud.showNotice(`밝기 ${Math.round(v * 100)}%`, 900);
});
input.on('brightnessUp', () => {
  const v = setBrightness(renderer.toneMappingExposure + 0.1);
  if (gameState.isPlaying()) hud.showNotice(`밝기 ${Math.round(v * 100)}%`, 900);
});

input.on('jump', () => {
  if (gameState.isPlaying() && player.jump()) audio.jump();
});
input.on('toggleMinimap', () => hud.toggleMinimap());
input.on('selectDifficulty', (key) => changeDifficulty(key));
input.on('timeRateDown', () => {
  const s = environment.timeScale;
  setTimeRate(s - (s > 20 ? 20 : 1));
});
input.on('timeRateUp', () => {
  const s = environment.timeScale;
  setTimeRate(s + (s >= 20 ? 20 : 1));
});
input.on('confirm', () => {
  if (gameState.current === 'cleared') returnToMenu();
  else startOrResume();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postFX.setSize(window.innerWidth, window.innerHeight);
});

// 6. 페이지를 떠날 때 자원 정리
window.addEventListener('pagehide', () => {
  loop.stop();
  input.dispose();
  controls.dispose();
  resources.disposeAll();
  postFX.dispose();
  renderer.dispose();
  audio.dispose();
});

// 7. 저장된 설정 복원 (없거나 잘못된 값이면 기본값) 후 루프 시작
// 복원 중에도 각 함수가 설정을 다시 저장하므로 원본을 먼저 복사해 둡니다.
const saved = { ...save.settings };
const pick = (value, table, fallback) => (typeof value === 'string' && value in table ? value : fallback);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

maze.setWallStyle(pick(saved.wallStyle, WALL_STYLES, DEFAULT_WALL_STYLE));
maze.setWallShape(pick(saved.wallShape, WALL_SHAPES, DEFAULT_WALL_SHAPE));
maze.setWallColor(isNum(saved.wallColor) ? saved.wallColor : null);
changeEnvironment(pick(saved.environment, ENV_PRESETS, 'spring'));
changeDifficulty(pick(saved.difficulty, MAZES, 'beginner'));
setTimeHours(isNum(saved.timeHours) ? saved.timeHours : TIME.DEFAULT_HOURS);
setTimeRate(isNum(saved.timeScale) ? saved.timeScale : TIME.DEFAULT_SCALE);
setBrightness(isNum(saved.brightness) ? saved.brightness : RENDER.DEFAULT_BRIGHTNESS);
hud.setWallDesign(maze);
hud.setRecords(save.data.records);
hud.setVolumes(audio.volumes);
setEffects(save.settings.effects ?? true);
loop.start();

// index.html의 부팅 감시 스크립트에 정상 시작을 알립니다.
window.__mazeBooted = true;
