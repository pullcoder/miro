// 애니메이션 루프와 경과 시간 관리
//
// - playing 상태: 게임 시간, 플레이어, 타이머, 탈출 판정, 발소리
// - 모든 상태: 파티클·횃불 같은 시각 효과, 환경음, 미니맵, 렌더링

export class GameLoop {
  constructor({ gameState, environment, player, maze, hud, audio, postFX, cinematic, camera, onClear }) {
    Object.assign(this, { gameState, environment, player, maze, hud, audio, postFX, cinematic, camera, onClear });
    this.elapsed = 0;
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

    // 탭 전환 등으로 프레임이 크게 밀려도 한 번에 0.1초 이상 진행하지 않습니다.
    const dt = Math.min(Math.max(now - this.previousTime, 0) / 1000, 0.1);
    this.previousTime = now;

    const { environment, audio } = this;
    let cleared = false;

    if (this.gameState.isPlaying()) {
      this.elapsed += dt;
      environment.advanceTime(dt);
      const status = this.player.update(dt);

      this.hud.updateTimer(this.elapsed);
      this.hud.updatePlayer(status);
      this.hud.updateClock(environment.clockText, environment.phaseLabel);
      this.#playPlayerSounds(status);
      cleared = status.cleared;
    } else if (this.gameState.current === 'menu') {
      this.cinematic.update(dt, this.maze);
    }

    environment.updateEffects(dt, now);
    this.maze.update(now / 1000);
    audio.update(dt, {
      camera: this.camera,
      exitPos: this.maze.exitWorld,
      daylight: environment.daylight,
      torchLevel: environment.torchLevel,
    });
    this.hud.drawMinimap(this.maze, this.camera.position);
    this.postFX.update(dt, {
      grade: environment.preset.grade,
      daylight: environment.daylight,
      exhausted: this.gameState.isPlaying() && this.player.status.isExhausted,
    });
    this.postFX.render(dt);

    if (cleared) this.onClear(this.elapsed);
  }

  #playPlayerSounds(status) {
    const surface = this.environment.key === 'winter' ? 'snow' : 'stone';
    if (status.stepped) this.audio.footstep(status.mode, surface);
    if (status.landed) this.audio.land(status.landSpeed / 4);
    if (status.isExhausted && !this.wasExhausted) this.audio.exhausted();
    this.wasExhausted = status.isExhausted;
  }
}
