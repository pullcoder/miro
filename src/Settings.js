// 게임 설정: 기본값, 검증, localStorage 저장, 변경 알림, 설정 화면 UI 연결
//
// 설정을 바꾸는 경로는 settings.set() 하나뿐입니다.
// 실제 게임 반영(조명·재질·소리 등)은 main.js가 subscribe()로 받아 각 모듈에 전달합니다.
import {
  ENV_PRESETS, TIME_OF_DAY, GAME_SPEEDS, WALL_MATERIALS, FLOOR_MATERIALS, RENDER, AUDIO,
} from './config.js';

const STORAGE_KEY = 'miro.settings.v2';

export const DEFAULT_SETTINGS = Object.freeze({
  timeOfDay: 'sunrise',
  gameSpeed: 1,
  season: 'spring',
  wallMaterial: 'brick',
  floorMaterial: 'block',
  masterVolume: AUDIO.DEFAULT_VOLUMES.master,
  sfxVolume: AUDIO.DEFAULT_VOLUMES.sfx,
  ambientVolume: AUDIO.DEFAULT_VOLUMES.ambient,
  muted: false,
  brightness: RENDER.DEFAULT_BRIGHTNESS,
  effects: true,
  controlMode: 'lock', // 'lock': 마우스 잠금 / 'drag': 드래그로 시점 회전
  mouseSensitivity: 1,
});

const isKeyOf = (table) => (v) => typeof v === 'string' && Object.hasOwn(table, v);
const isVolume = (v) => typeof v === 'number' && v >= 0 && v <= 1;
const isBool = (v) => typeof v === 'boolean';

// 지원하지 않는 값(이전 버전 저장값, 삭제된 재질 등)은 기본값으로 대체됩니다.
const VALIDATORS = {
  timeOfDay: isKeyOf(TIME_OF_DAY),
  gameSpeed: (v) => GAME_SPEEDS.includes(v),
  season: isKeyOf(ENV_PRESETS),
  wallMaterial: isKeyOf(WALL_MATERIALS),
  floorMaterial: isKeyOf(FLOOR_MATERIALS),
  masterVolume: isVolume,
  sfxVolume: isVolume,
  ambientVolume: isVolume,
  muted: isBool,
  brightness: (v) => typeof v === 'number' && v >= RENDER.MIN_BRIGHTNESS && v <= RENDER.MAX_BRIGHTNESS,
  effects: isBool,
  controlMode: (v) => v === 'lock' || v === 'drag',
  mouseSensitivity: (v) => typeof v === 'number' && v >= 0.2 && v <= 3,
};

// 같은 값을 다시 골라도 반영해야 하는 설정 (예: '일출'을 다시 누르면 시각을 일출로 되돌림)
const RETRIGGER = new Set(['timeOfDay']);

export class Settings {
  #values = { ...DEFAULT_SETTINGS };
  #listeners = new Set();

  constructor() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
    } catch {
      // 저장소를 쓸 수 없거나 값이 깨졌으면 기본값으로 시작합니다.
    }
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (VALIDATORS[key](saved[key])) this.#values[key] = saved[key];
    }
  }

  get(key) {
    return this.#values[key];
  }

  get all() {
    return { ...this.#values };
  }

  // 유효한 값이면 저장하고 구독자에게 알립니다. 반영 여부를 돌려줍니다.
  set(key, value) {
    if (!VALIDATORS[key]?.(value)) return false;
    if (this.#values[key] === value && !RETRIGGER.has(key)) return false;
    this.#values[key] = value;
    this.#save();
    for (const fn of this.#listeners) fn(key, value);
    return true;
  }

  // fn(key, value) — 등록 즉시 현재 값 전체로 한 번씩 호출해 초기 상태를 맞춥니다.
  subscribe(fn) {
    this.#listeners.add(fn);
    for (const [key, value] of Object.entries(this.#values)) fn(key, value);
    return () => this.#listeners.delete(fn);
  }

  #save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.#values));
    } catch {
      // 저장 실패는 무시 (이번 세션에서는 메모리 값으로 동작)
    }
  }
}

// ── 설정 화면 UI ──────────────────────────────────────────────
// HTML 속성만으로 연결합니다.
//   <button data-setting="season" data-value="summer">      값 선택 버튼
//   <input type="range" data-setting="masterVolume" data-scale="0.01">  슬라이더 (표시값 × scale = 설정값)
//   <button data-toggle="muted" data-on="…" data-off="…">  켜기/끄기 버튼
//   <span data-setting-val="masterVolume">                  현재 값 표시

const NUMERIC = new Set(['gameSpeed', 'masterVolume', 'sfxVolume', 'ambientVolume', 'brightness', 'mouseSensitivity']);
const PERCENT = new Set(['masterVolume', 'sfxVolume', 'ambientVolume', 'brightness']);

export class SettingsPanel {
  constructor(root, settings, { onInteract } = {}) {
    this.root = root;
    this.settings = settings;

    root.addEventListener('click', (e) => {
      const choice = e.target.closest('[data-setting][data-value]');
      const toggle = e.target.closest('[data-toggle]');
      if (choice) {
        const { setting, value } = choice.dataset;
        settings.set(setting, NUMERIC.has(setting) ? Number(value) : value);
      } else if (toggle) {
        const key = toggle.dataset.toggle;
        settings.set(key, !settings.get(key));
      } else {
        return;
      }
      onInteract?.();
    });

    root.addEventListener('input', (e) => {
      const input = e.target.closest('input[type="range"][data-setting]');
      if (!input) return;
      const scale = Number(input.dataset.scale ?? 1);
      // 슬라이더 단계와 맞춰 부동소수 오차를 정리합니다.
      settings.set(input.dataset.setting, Math.round(Number(input.value) * scale * 1000) / 1000);
    });

    settings.subscribe((key, value) => this.#reflect(key, value));
  }

  // 화면의 버튼 활성 표시·슬라이더 위치·값 표시를 현재 설정에 맞춥니다.
  #reflect(key, value) {
    const q = (sel) => this.root.querySelectorAll(sel);
    q(`[data-setting="${key}"][data-value]`).forEach((btn) => {
      btn.classList.toggle('active', String(value) === btn.dataset.value);
    });
    q(`input[type="range"][data-setting="${key}"]`).forEach((input) => {
      input.value = String(value / Number(input.dataset.scale ?? 1));
    });
    q(`[data-setting-val="${key}"]`).forEach((el) => {
      el.textContent = PERCENT.has(key) ? `${Math.round(value * 100)}%`
        : key === 'mouseSensitivity' ? `${value.toFixed(1)}x` : String(value);
    });
    q(`[data-toggle="${key}"]`).forEach((btn) => {
      btn.classList.toggle('active', Boolean(value));
      btn.textContent = value ? btn.dataset.on : btn.dataset.off;
    });
  }
}
