// 화면 표시: 시작·일시정지·클리어 화면 전환, 플레이 HUD, 미니맵, 안내 문구
// (설정 버튼·슬라이더 연결은 Settings.js의 SettingsPanel이 담당)
import { MOVE_MODE } from './PlayerController.js';
import { CELL } from './config.js';

const $ = (id) => document.getElementById(id);

const STATE_LABELS = {
  menu: '대기 중',
  playing: '탐험 중',
  paused: '일시정지',
  cleared: '탈출 완료!',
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
      startScreen: $('start-screen'),
      pauseScreen: $('pause-screen'),
      clearBanner: $('clear-banner'),
      diffText: $('diff-text'),
      envText: $('env-text'),
      clockText: $('clock-text'),
      phaseText: $('phase-text'),
      speedText: $('speed-text'),
      statusText: $('status-text'),
      moveMode: $('move-mode'),
      timer: $('timer'),
      staminaVal: $('stamina-val'),
      staminaBar: $('stamina-bar'),
      minimap: $('minimap'),
      clearSummary: $('clear-summary'),
      clearTime: $('clear-time'),
      clearStars: $('clear-stars'),
      clearBest: $('clear-best'),
      clearGoal: $('clear-goal'),
      notice: $('notice'),
      fade: $('fade'),
    };
    this.noticeTimer = null;
    this.lastMode = null;

    this.mmCtx = this.el.minimap.getContext('2d');
    this.mmBase = document.createElement('canvas'); // 미로 배경을 미리 그려둔 캔버스
    this.mmBase.width = this.el.minimap.width;
    this.mmBase.height = this.el.minimap.height;
  }

  // 화면 버튼을 콜백으로 연결합니다.
  bindControls({ onSelectDifficulty, onResume, onMainMenu, onNewChallenge, onButtonClick }) {
    const { el } = this;
    el.startScreen.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => onSelectDifficulty(btn.dataset.diff));
    });
    $('resume-btn').addEventListener('click', () => onResume());
    $('main-menu-btn').addEventListener('click', () => onMainMenu());
    $('new-challenge-btn').addEventListener('click', () => onNewChallenge());

    // 화면 위 모든 버튼에 클릭음
    for (const screen of [el.startScreen, el.pauseScreen, el.clearBanner]) {
      screen.addEventListener('click', (e) => {
        if (e.target.closest('button')) onButtonClick();
      });
    }
  }

  // 게임 상태에 맞춰 화면을 한 번에 전환합니다.
  setState(state) {
    const { el } = this;
    document.body.dataset.state = state; // CSS가 상태별로 HUD·조준점을 숨깁니다.
    el.startScreen.classList.toggle('is-hidden', state !== 'menu');
    el.pauseScreen.classList.toggle('is-hidden', state !== 'paused');
    el.clearBanner.classList.toggle('is-hidden', state !== 'cleared');
    el.statusText.textContent = STATE_LABELS[state] ?? state;
  }

  setDifficulty(maze) {
    this.el.diffText.textContent = `${maze.label} · 맵 #${maze.seed}`;
    this.#renderMinimapBase(maze);
  }

  setEnvironment(label) {
    this.el.envText.textContent = label;
  }

  setSpeed(speed) {
    this.el.speedText.textContent = `${speed}x`;
  }

  updateClock(clockText, phase) {
    this.el.clockText.textContent = clockText;
    this.el.phaseText.textContent = phase;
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

  // isRandom: 랜덤 미로는 매번 달라 기록 비교가 의미 없으므로 몇 번째 탈출인지 보여줍니다.
  showClearResult({ summary, elapsed, stars, par3, isNewBest, previousBest, isRandom, clears }) {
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

    el.clearBest.classList.toggle('new-best', !isRandom && isNewBest);
    el.clearBest.textContent = isRandom ? `🎲 랜덤 미로 ${clears}번째 탈출`
      : isNewBest
      ? (previousBest === null ? '🏆 첫 기록!' : `🏆 신기록! (이전 ${previousBest.toFixed(1)}초)`)
      : `최고 기록: ${previousBest.toFixed(1)}초`;
    el.clearGoal.textContent = stars < 3 ? `★★★ 목표: ${Math.ceil(par3)}초 이내 탈출` : '최고 등급 달성!';
  }

  // 시작 화면의 난이도 버튼에 최고 기록을 표시합니다. (랜덤은 미로가 매번 달라 탈출 횟수를 표시)
  setRecords(records) {
    const starText = (n) => `${'★'.repeat(n)}${'☆'.repeat(3 - n)}`;
    document.querySelectorAll('[data-best]').forEach((node) => {
      const key = node.dataset.best;
      const rec = records[key];
      if (!rec) node.textContent = '기록 없음';
      else if (key === 'random') node.textContent = `탈출 ${rec.clears}회 · 최고 ${starText(rec.bestStars)}`;
      else node.textContent = `${starText(rec.bestStars)} ${rec.bestTime.toFixed(1)}초`;
    });
  }

  // 검은 화면에서 서서히 밝아지는 전환
  fadeIn() {
    const { fade } = this.el;
    fade.classList.add('instant');
    void fade.offsetWidth; // 스타일을 즉시 반영시켜 전환이 처음부터 다시 시작되게 합니다.
    fade.classList.remove('instant');
  }

  // 화면 하단에 잠깐 안내 문구를 띄웁니다.
  showNotice(text, ms = 3500) {
    const { notice } = this.el;
    notice.textContent = text;
    notice.classList.remove('is-hidden');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => notice.classList.add('is-hidden'), ms);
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
}
