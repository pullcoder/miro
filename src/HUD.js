// HUD, 설정 화면, 클리어 배너, 미니맵 — 게임 DOM은 모두 이 모듈이 다룹니다.
import { MOVE_MODE } from './PlayerController.js';
import { CELL } from './config.js';

const $ = (id) => document.getElementById(id);

const STATE_LABELS = {
  menu: '대기 중',
  playing: '탐험 중',
  paused: '일시정지',
  cleared: '탈출 완료!',
};

const START_LABELS = {
  menu: '탐험 시작 (마우스 시점 잠금)',
  paused: '탐험 계속 (마우스 시점 잠금)',
};

const MODE_VIEW = {
  [MOVE_MODE.WALK]: { text: '일반 걷기', cls: '' },
  [MOVE_MODE.SPRINT]: { text: '달리기 (Shift)', cls: 'sprint' },
  [MOVE_MODE.SLOW]: { text: '느리게 걷기 (Ctrl)', cls: 'slow' },
  [MOVE_MODE.EXHAUSTED]: { text: '탈진 (회복 중)', cls: 'exhausted' },
};

const MINIMAP_COLORS = {
  [CELL.WALL]: '#5a6656',
  [CELL.EXIT]: '#ffd166',
  [CELL.START]: '#06d6a0',
  [CELL.OBELISK]: '#a8b5b2',
};
const MINIMAP_FLOOR = '#1b211d';

export class HUD {
  constructor() {
    this.el = {
      overlay: $('overlay'),
      setupPanel: $('setup-panel'),
      startButton: $('start-cta'),
      diffText: $('diff-text'),
      envText: $('env-text'),
      clockText: $('clock-text'),
      phaseText: $('phase-text'),
      rateHud: $('rate-hud'),
      statusText: $('status-text'),
      moveMode: $('move-mode'),
      timer: $('timer'),
      staminaVal: $('stamina-val'),
      staminaBar: $('stamina-bar'),
      minimap: $('minimap'),
      clearBanner: $('clear-banner'),
      clearSummary: $('clear-summary'),
      clearTime: $('clear-time'),
      clearStars: $('clear-stars'),
      clearBest: $('clear-best'),
      clearGoal: $('clear-goal'),
      timeSlider: $('time-slider'),
      timeVal: $('time-val'),
      rateSlider: $('rate-slider'),
      rateVal: $('rate-val'),
      wallColor: $('wall-color'),
      brightnessSlider: $('brightness-slider'),
      brightnessVal: $('brightness-val'),
      notice: $('notice'),
      muteButton: $('mute-btn'),
      effectsButton: $('effects-btn'),
    };
    this.volumeSliders = [...document.querySelectorAll('[data-volume]')];
    this.noticeTimer = null;

    this.mmCtx = this.el.minimap.getContext('2d');
    this.mmBase = document.createElement('canvas'); // 미로 배경을 미리 그려둔 캔버스
    this.mmBase.width = this.el.minimap.width;
    this.mmBase.height = this.el.minimap.height;

    this.lastMode = null;
  }

  // 설정 화면·배너의 사용자 조작을 콜백으로 연결합니다.
  bindControls({
    onStart, onDifficulty, onEnvironment, onTimeHours, onTimeRate, onDismissClear,
    onWallStyle, onWallShape, onWallColor, onBrightness,
    onVolume, onToggleMute, onButtonClick, onToggleEffects,
  }) {
    const { el } = this;
    const each = (selector, fn) => document.querySelectorAll(selector).forEach(fn);

    // 설정 화면의 모든 버튼에 클릭음
    el.overlay.addEventListener('click', (e) => {
      if (e.target.closest('button')) onButtonClick();
    });

    for (const slider of this.volumeSliders) {
      slider.addEventListener('input', () => onVolume(slider.dataset.volume, Number(slider.value) / 100));
    }
    el.muteButton.addEventListener('click', () => onToggleMute());
    el.effectsButton.addEventListener('click', () => onToggleEffects());

    el.startButton.addEventListener('click', (e) => {
      e.stopPropagation();
      onStart();
    });
    el.overlay.addEventListener('click', (e) => {
      if (e.target.closest('#setup-panel')) return;
      onStart();
    });

    each('#diff-group [data-diff]', (btn) => btn.addEventListener('click', () => onDifficulty(btn.dataset.diff)));
    each('#env-group [data-env]', (btn) => btn.addEventListener('click', () => onEnvironment(btn.dataset.env)));
    each('[data-preset-hour]', (btn) => btn.addEventListener('click', () => onTimeHours(Number(btn.dataset.presetHour))));
    each('[data-rate]', (btn) => btn.addEventListener('click', () => onTimeRate(Number(btn.dataset.rate))));

    el.timeSlider.addEventListener('input', () => onTimeHours(Number(el.timeSlider.value)));
    el.rateSlider.addEventListener('input', () => onTimeRate(Number(el.rateSlider.value)));

    each('[data-wall-style]', (btn) => btn.addEventListener('click', () => onWallStyle(btn.dataset.wallStyle)));
    each('[data-wall-shape]', (btn) => btn.addEventListener('click', () => onWallShape(btn.dataset.wallShape)));
    each('[data-wall-color]', (btn) => btn.addEventListener('click', () => {
      const v = btn.dataset.wallColor;
      onWallColor(v === 'default' ? null : parseInt(v.slice(1), 16));
    }));
    el.wallColor.addEventListener('input', () => onWallColor(parseInt(el.wallColor.value.slice(1), 16)));
    el.brightnessSlider.addEventListener('input', () => onBrightness(Number(el.brightnessSlider.value)));

    el.clearBanner.addEventListener('click', () => onDismissClear());
  }

  // 게임 상태에 맞춰 화면 전체를 한 번에 갱신합니다.
  setState(state) {
    const { el } = this;
    document.body.dataset.state = state; // CSS가 상태별로 HUD·조준점을 숨깁니다.
    el.overlay.classList.toggle('is-hidden', state === 'playing' || state === 'cleared');
    el.clearBanner.classList.toggle('is-hidden', state !== 'cleared');
    el.statusText.textContent = STATE_LABELS[state] ?? state;
    if (START_LABELS[state]) el.startButton.textContent = START_LABELS[state];
  }

  setDifficulty(maze) {
    this.el.diffText.textContent = `${maze.label} (${maze.cols}×${maze.rows})`;
    this.#setActive('#diff-group [data-diff]', (btn) => btn.dataset.diff === maze.key);
    this.#renderMinimapBase(maze);
  }

  setEnvironment(key, label) {
    this.el.envText.textContent = label;
    this.#setActive('#env-group [data-env]', (btn) => btn.dataset.env === key);
  }

  updateClock(clockText, phase) {
    this.el.clockText.textContent = clockText;
    this.el.phaseText.textContent = phase;
  }

  setTimeSetting(hours, clockText) {
    this.el.timeSlider.value = hours.toFixed(1);
    this.el.timeVal.textContent = clockText;
  }

  setTimeRate(rate) {
    const text = `${rate.toFixed(1)}x`;
    this.el.rateSlider.value = String(Math.round(rate));
    this.el.rateVal.textContent = text;
    this.el.rateHud.textContent = text;
    this.#setActive('[data-rate]', (btn) => Number(btn.dataset.rate) === rate);
  }

  // 벽 재질·모양·색 선택 상태를 표시합니다.
  setWallDesign(maze) {
    this.#setActive('[data-wall-style]', (btn) => btn.dataset.wallStyle === maze.wallStyleKey);
    this.#setActive('[data-wall-shape]', (btn) => btn.dataset.wallShape === maze.wallShapeKey);
    const hex = `#${maze.wallColor.toString(16).padStart(6, '0')}`;
    this.el.wallColor.value = hex;
    this.#setActive('[data-wall-color]', (btn) =>
      maze.customWallColor === null ? btn.dataset.wallColor === 'default' : btn.dataset.wallColor === hex);
  }

  setBrightness(value) {
    this.el.brightnessSlider.value = String(value);
    this.el.brightnessVal.textContent = `${Math.round(value * 100)}%`;
  }

  // 검은 화면에서 서서히 밝아지는 전환
  fadeIn() {
    const fade = document.getElementById('fade');
    fade.classList.add('instant');
    void fade.offsetWidth; // 스타일을 즉시 반영시켜 전환이 처음부터 다시 시작되게 합니다.
    fade.classList.remove('instant');
  }

  setEffects(on) {
    this.el.effectsButton.textContent = on ? '✨ 빛 효과 켜짐' : '빛 효과 꺼짐 (빠름)';
    this.el.effectsButton.classList.toggle('active', on);
  }

  // volumes: { master, sfx, ambient (0~1), muted }
  setVolumes(volumes) {
    for (const slider of this.volumeSliders) {
      const value = Math.round(volumes[slider.dataset.volume] * 100);
      slider.value = String(value);
      const pill = document.querySelector(`[data-volume-val="${slider.dataset.volume}"]`);
      if (pill) pill.textContent = `${value}%`;
    }
    this.el.muteButton.textContent = volumes.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
    this.el.muteButton.classList.toggle('active', !volumes.muted);
  }

  // 화면 하단에 잠깐 안내 문구를 띄웁니다.
  showNotice(text, ms = 3500) {
    const { notice } = this.el;
    notice.textContent = text;
    notice.classList.remove('is-hidden');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => notice.classList.add('is-hidden'), ms);
  }

  updateTimer(elapsed) {
    this.el.timer.textContent = elapsed.toFixed(1);
  }

  updatePlayer({ stamina, maxStamina, isExhausted, mode }) {
    const { el } = this;
    const pct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
    el.staminaBar.style.width = `${pct}%`;
    el.staminaBar.classList.toggle('exhausted', isExhausted);
    el.staminaVal.textContent = `${Math.round(stamina)} / ${maxStamina}${isExhausted ? ' (탈진)' : ''}`;

    if (mode !== this.lastMode) {
      const view = MODE_VIEW[mode];
      el.moveMode.className = `move-badge ${view.cls}`.trim();
      el.moveMode.textContent = view.text;
      this.lastMode = mode;
    }
  }

  resetRun(playerStatus) {
    this.updateTimer(0);
    this.updatePlayer(playerStatus);
  }

  showClearResult({ summary, elapsed, stars, par3, isNewBest, previousBest }) {
    const { el } = this;
    el.clearSummary.textContent = summary;
    el.clearTime.textContent = `탈출 기록: ${elapsed.toFixed(1)}초`;

    // 별이 하나씩 튀어나오는 연출 (CSS 애니메이션 지연)
    el.clearStars.replaceChildren(...[0, 1, 2].map((i) => {
      const s = document.createElement('span');
      s.textContent = '★';
      if (i < stars) s.className = 'on';
      s.style.animationDelay = `${0.3 + i * 0.25}s`;
      return s;
    }));

    el.clearBest.classList.toggle('new-best', isNewBest);
    el.clearBest.textContent = isNewBest
      ? (previousBest === null ? '🏆 첫 기록!' : `🏆 신기록! (이전 ${previousBest.toFixed(1)}초)`)
      : `최고 기록: ${previousBest.toFixed(1)}초`;
    el.clearGoal.textContent = stars < 3
      ? `★★★ 목표: ${Math.ceil(par3)}초 이내 탈출`
      : '최고 등급 달성!';
  }

  // 설정 화면의 난이도 버튼 아래에 최고 기록을 표시합니다.
  setRecords(records) {
    document.querySelectorAll('[data-best]').forEach((node) => {
      const rec = records[node.dataset.best];
      node.textContent = rec
        ? `${'★'.repeat(rec.bestStars)}${'☆'.repeat(3 - rec.bestStars)} ${rec.bestTime.toFixed(1)}초`
        : '기록 없음';
    });
  }

  toggleMinimap() {
    this.el.minimap.classList.toggle('is-hidden');
  }

  drawMinimap(maze, position) {
    const canvas = this.el.minimap;
    if (canvas.classList.contains('is-hidden') || !maze.cols) return;

    const ctx = this.mmCtx;
    const cellPx = canvas.width / maze.cols;
    const { r, c } = maze.worldToGrid(position.x, position.z);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.mmBase, 0, 0);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(c * cellPx, r * cellPx, Math.max(2.6, cellPx * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  // 미로 배경은 난이도가 바뀔 때만 다시 그립니다.
  #renderMinimapBase(maze) {
    const ctx = this.mmBase.getContext('2d');
    const cellPx = this.mmBase.width / maze.cols;
    ctx.clearRect(0, 0, this.mmBase.width, this.mmBase.height);
    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        ctx.fillStyle = MINIMAP_COLORS[maze.grid[r][c]] ?? MINIMAP_FLOOR;
        ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
      }
    }
  }

  #setActive(selector, predicate) {
    document.querySelectorAll(selector).forEach((btn) => btn.classList.toggle('active', predicate(btn)));
  }
}
