// 애니메이션 루프와 경과 시간 관리
//
// - playing : 게임 시간·플레이어·타이머·탈출 판정·발소리 (게임 속도 배율 적용)
// - menu    : 시네마틱 카메라 + 시각 효과
// - paused  : 게임 진행과 환경 애니메이션을 멈추고, 설정 변경이 바로 보이도록 화면만 다시 그림
// - cleared : 시각 효과만

const MAX_FRAME_DT = 0.1; // 탭 전환 등으로 프레임이 밀려도 한 번에 진행하는 최대 시간(초)
const MAX_SUBSTEP = 1 / 60; // 빠른 속도에서 벽을 뚫지 않도록 이동을 잘게 나누는 단위

export class GameLoop {
  constructor({ gameState, environment, player, maze, hud, audio, postFX, cinematic, camera, onClear }) {
    Object.assign(this, { gameState, environment, player, maze, hud, audio, postFX, cinematic, camera, onClear });
    this.elapsed = 0; // 게임 시간 기준 경과(속도 배율 반영) — 기록이 게임 속도와 무관하게 공정하도록
    this.speed = 1;
    this.previousTime = 0;
    this.rafId = null;
    this.wasExhausted = false;
    this.frame = this.frame.bind(this);
  }

  start() {
    if (this.rafId !== null) return;
    this.previousTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  resetElapsed() {
    this.elapsed = 0;
    this.wasExhausted = false;
  }

  frame(now) {
    this.rafId = requestAnimationFrame(this.frame);

    const realDt = Math.min(Math.max(now - this.previousTime, 0) / 1000, MAX_FRAME_DT);
    this.previousTime = now;

    const { environment, gameState } = this;
    const state = gameState.current;
    const gameDt = realDt * this.speed;
    let cleared = false;

    if (state === 'playing') {
      this.elapsed += gameDt;
      environment.advanceTime(gameDt);
      const status = this.#updatePlayer(gameDt);

      this.hud.updateTimer(this.elapsed);
      this.hud.updatePlayer(status);
      this.hud.updateClock(environment.clockText, environment.phaseLabel);
      this.#playPlayerSounds(status);
      cleared = status.cleared;
    } else if (state === 'menu') {
      this.cinematic.update(realDt, this.maze);
    }

    // 일시정지 중에는 파티클·횃불·출구 빛 애니메이션도 멈춥니다.
    if (state !== 'paused') {
      const effectDt = state === 'playing' ? gameDt : realDt;
      environment.updateEffects(effectDt, now);
      this.maze.update(now / 1000);
    }

    this.audio.update(realDt, {
      camera: this.camera,
      exitPos: this.maze.exitWorld,
      daylight: environment.daylight,
      torchLevel: environment.torchLevel,
    });
    this.hud.drawMinimap(this.maze, this.camera.position);
    this.postFX.update(realDt, {
      grade: environment.preset.grade,
      daylight: environment.daylight,
      exhausted: state === 'playing' && this.player.status.isExhausted,
    });
    this.postFX.render(realDt);

    if (cleared) this.onClear(this.elapsed);
  }

  // 큰 dt를 잘게 나눠 갱신하고, 그 사이에 일어난 발걸음·착지를 합칩니다.
  #updatePlayer(dt) {
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
    const sub = dt / steps;
    let stepped = false;
    let landed = false;
    let landSpeed = 0;
    let status;
    for (let i = 0; i < steps; i++) {
      status = this.player.update(sub);
      stepped ||= status.stepped;
      if (status.landed) {
        landed = true;
        landSpeed = Math.max(landSpeed, status.landSpeed);
      }
      if (status.cleared) break;
    }
    status.stepped = stepped;
    status.landed = landed;
    status.landSpeed = landSpeed;
    return status;
  }

  #playPlayerSounds(status) {
    const surface = this.environment.key === 'winter' ? 'snow' : 'stone';
    if (status.stepped) this.audio.footstep(status.mode, surface);
    if (status.landed) this.audio.land(status.landSpeed / 4);
    if (status.isExhausted && !this.wasExhausted) this.audio.exhausted();
    this.wasExhausted = status.isExhausted;
  }
}
