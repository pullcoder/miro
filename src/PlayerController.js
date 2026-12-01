// 플레이어 이동·점프·충돌·스태미나
//
// DOM을 직접 건드리지 않고, update()가 돌려주는 상태 객체를 HUD가 그립니다.
import * as THREE from 'three';
import { PLAYER, STAMINA, MAZE } from './config.js';

export const MOVE_MODE = {
  WALK: 'walk',
  SPRINT: 'sprint',
  SLOW: 'slow',
  EXHAUSTED: 'exhausted',
};

export class PlayerController {
  // look: 시점 회전 도구(MouseLook) — Q/E 키 회전에 사용
  constructor({ camera, maze, input, look = null }) {
    this.camera = camera;
    this.maze = maze;
    this.input = input;
    this.look = look;

    // 프레임마다 재사용하는 벡터
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._wish = new THREE.Vector3();
    this._step = new THREE.Vector3();

    this.status = {
      stamina: STAMINA.MAX,
      maxStamina: STAMINA.MAX,
      isExhausted: false,
      mode: MOVE_MODE.WALK,
      cleared: false,
      // 이번 프레임에 일어난 일 (사운드용)
      stepped: false,
      landed: false,
      landSpeed: 0,
    };
    this.reset();
  }

  // 시작 지점으로 돌아가고 이동·스태미나 상태를 초기화합니다.
  reset() {
    this.placeAtStart();
    this.stamina = STAMINA.MAX;
    this.isExhausted = false;
    this.verticalVel = 0;
    this.heightOffset = 0;
    this.isGrounded = true;
    this.walkBobTimer = 0;
    this.wheelMomentum = 0;

    Object.assign(this.status, {
      stamina: this.stamina,
      isExhausted: false,
      mode: MOVE_MODE.WALK,
      cleared: false,
    });
  }

  // 카메라를 시작 지점·시작 방향으로 되돌립니다 (메뉴 시네마틱 후 게임 시작 시).
  placeAtStart() {
    const start = this.maze.startWorld;
    this.camera.position.set(start.x, PLAYER.HEIGHT, start.z + MAZE.CELL_SIZE * 0.95);
    this.camera.lookAt(start.x, PLAYER.HEIGHT, start.z - 12);
  }

  // 점프 시도. 성공 여부를 돌려줍니다.
  jump() {
    if (!this.isGrounded || this.isExhausted) return false;
    if (this.stamina < STAMINA.JUMP_COST * 0.5) return false;

    this.stamina = Math.max(0, this.stamina - STAMINA.JUMP_COST);
    if (this.stamina <= 0.01) this.isExhausted = true;
    this.verticalVel = PLAYER.JUMP_VELOCITY;
    this.isGrounded = false;
    return true;
  }

  // 한 프레임 진행 — playing 상태에서만 호출됩니다.
  update(dt) {
    const { input, camera } = this;

    // 0) Q/E 키로 좌우 회전 (마우스 없이도 방향 전환 가능)
    const turn = (input.isDown('KeyE') ? 1 : 0) - (input.isDown('KeyQ') ? 1 : 0);
    if (turn && this.look) this.look.rotate(turn * PLAYER.TURN_SPEED * dt);

    // 1) 입력 방향
    const forward = camera.getWorldDirection(this._forward);
    forward.y = 0;
    forward.normalize();
    const right = this._right.crossVectors(forward, camera.up).normalize();

    const wish = this._wish.set(0, 0, 0);
    if (input.isDown('KeyW', 'ArrowUp')) wish.add(forward);
    if (input.isDown('KeyS', 'ArrowDown')) wish.sub(forward);
    if (input.isDown('KeyD', 'ArrowRight')) wish.add(right);
    if (input.isDown('KeyA', 'ArrowLeft')) wish.sub(right);
    const hasKeyMove = wish.lengthSq() > 0;
    if (hasKeyMove) wish.normalize();

    // 2) 스태미나와 이동 모드
    const wantsSprint = input.isDown('ShiftLeft', 'ShiftRight') && hasKeyMove && this.isGrounded;
    const wantsSlow = input.isDown('ControlLeft', 'ControlRight') && !wantsSprint;
    const { isSprinting, isSlowWalking } = this.#updateStamina(dt, wantsSprint, wantsSlow, hasKeyMove);

    const speed = isSprinting
      ? PLAYER.SPRINT_SPEED
      : isSlowWalking ? PLAYER.SLOW_WALK_SPEED : PLAYER.WALK_SPEED;

    // 3) 이동량 (키보드 + 마우스 휠 관성)
    const step = this._step.set(0, 0, 0);
    if (hasKeyMove) step.addScaledVector(wish, speed * dt);

    this.wheelMomentum = THREE.MathUtils.clamp(
      this.wheelMomentum + input.takeWheelImpulse(), -PLAYER.WHEEL_MAX, PLAYER.WHEEL_MAX,
    );
    if (Math.abs(this.wheelMomentum) > 0.01) {
      step.addScaledVector(forward, this.wheelMomentum * PLAYER.WHEEL_SPEED * dt);
      this.wheelMomentum *= Math.pow(PLAYER.WHEEL_DAMPING, dt);
    } else {
      this.wheelMomentum = 0;
    }

    // 4) 축별 충돌 처리 (벽을 따라 미끄러지도록 x, z를 따로 검사)
    const moved = step.lengthSq() > 0.00001;
    let stepped = false;
    if (moved) {
      const pos = camera.position;
      if (!this.maze.isBlocked(pos.x + step.x, pos.z, PLAYER.RADIUS)) pos.x += step.x;
      if (!this.maze.isBlocked(pos.x, pos.z + step.z, PLAYER.RADIUS)) pos.z += step.z;
      if (this.isGrounded) {
        // 흔들림 주기의 반(π)마다 한 걸음 — 발소리 타이밍
        const before = Math.floor(this.walkBobTimer / Math.PI);
        this.walkBobTimer += dt * (isSprinting ? 16 : isSlowWalking ? 7.5 : 11);
        stepped = Math.floor(this.walkBobTimer / Math.PI) !== before;
      }
    }

    // 5) 점프·중력
    let landed = false;
    let landSpeed = 0;
    if (!this.isGrounded || this.verticalVel !== 0) {
      this.heightOffset += this.verticalVel * dt;
      this.verticalVel -= PLAYER.GRAVITY * dt;
      if (this.heightOffset <= 0) {
        landSpeed = -this.verticalVel;
        landed = true;
        this.heightOffset = 0;
        this.verticalVel = 0;
        this.isGrounded = true;
      }
    }

    // 6) 걸음 흔들림
    const bobAmp = isSprinting ? 0.07 : isSlowWalking ? 0.02 : 0.045;
    const bob = this.isGrounded && moved ? Math.sin(this.walkBobTimer) * bobAmp : 0;
    camera.position.y = PLAYER.HEIGHT + this.heightOffset + bob;

    // 7) 결과
    const s = this.status;
    s.stamina = this.stamina;
    s.isExhausted = this.isExhausted;
    s.mode = this.isExhausted ? MOVE_MODE.EXHAUSTED
      : isSprinting ? MOVE_MODE.SPRINT
      : isSlowWalking ? MOVE_MODE.SLOW
      : MOVE_MODE.WALK;
    s.cleared = this.maze.isAtExit(camera.position.x, camera.position.z);
    s.stepped = stepped;
    s.landed = landed;
    s.landSpeed = landSpeed;
    return s;
  }

  #updateStamina(dt, wantsSprint, wantsSlow, hasKeyMove) {
    let isSprinting = false;
    let isSlowWalking = false;

    if (wantsSprint && !this.isExhausted && this.stamina > 0.2) {
      isSprinting = true;
      this.stamina = Math.max(0, this.stamina - STAMINA.SPRINT_DRAIN_PER_SEC * dt);
      if (this.stamina <= 0.01) {
        this.isExhausted = true;
        isSprinting = false;
      }
    } else {
      const regen = this.isExhausted
        ? STAMINA.EXHAUSTED_REGEN_PER_SEC
        : wantsSlow ? STAMINA.SLOW_REGEN_PER_SEC : STAMINA.REGEN_PER_SEC;
      this.stamina = Math.min(STAMINA.MAX, this.stamina + regen * dt);
      if (this.isExhausted && this.stamina >= STAMINA.RECOVER_THRESHOLD) this.isExhausted = false;
      if (wantsSlow && hasKeyMove) isSlowWalking = true;
    }

    return { isSprinting, isSlowWalking };
  }
}
