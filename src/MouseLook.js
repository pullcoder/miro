// 드래그 시점 조작 — 마우스 포인터를 잠그지 않고, 왼쪽 버튼을 누른 채 끌어서 시점을 돌립니다.
//
// 포인터 잠금(PointerLockControls)이 불편하거나 차단된 환경(미리보기 창·임베드 페이지)을 위한 대안입니다.
// 회전 방식(YXZ 오일러, 위아래 각도 제한)은 PointerLockControls와 같아 두 방식을 오가도 시점이 튀지 않습니다.
import * as THREE from 'three';

const BASE_SPEED = 0.0035; // 드래그 1px당 회전(rad) — 잠금 방식보다 약간 크게(드래그 거리가 짧으므로)
const PITCH_LIMIT = Math.PI / 2 - 0.05;

export class MouseLook {
  constructor({ camera, element, isActive }) {
    this.camera = camera;
    this.element = element;
    this.isActive = isActive; // 지금 드래그 회전을 받아도 되는지 (드래그 모드 + 플레이 중)
    this.sensitivity = 1;
    this.dragging = false;
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this.onDown = (e) => {
      if (e.button !== 0 || !this.isActive()) return;
      this.dragging = true;
      element.setPointerCapture?.(e.pointerId); // 창 밖으로 끌어도 계속 회전
      element.classList.add('dragging');
    };
    this.onMove = (e) => {
      if (!this.dragging) return;
      if (!this.isActive()) return this.#stop(e);
      this.rotate(e.movementX * BASE_SPEED * this.sensitivity, e.movementY * BASE_SPEED * this.sensitivity);
    };
    this.onUp = (e) => this.#stop(e);

    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerup', this.onUp);
    element.addEventListener('pointercancel', this.onUp);
  }

  // yaw: 좌우(rad), pitch: 위아래(rad). 키보드 회전에도 사용합니다.
  rotate(yaw, pitch = 0) {
    const e = this._euler.setFromQuaternion(this.camera.quaternion);
    e.y -= yaw;
    e.x = THREE.MathUtils.clamp(e.x - pitch, -PITCH_LIMIT, PITCH_LIMIT);
    this.camera.quaternion.setFromEuler(e);
  }

  #stop(e) {
    if (!this.dragging) return;
    this.dragging = false;
    if (e?.pointerId !== undefined && this.element.hasPointerCapture?.(e.pointerId)) {
      this.element.releasePointerCapture(e.pointerId);
    }
    this.element.classList.remove('dragging');
  }

  dispose() {
    this.element.removeEventListener('pointerdown', this.onDown);
    this.element.removeEventListener('pointermove', this.onMove);
    this.element.removeEventListener('pointerup', this.onUp);
    this.element.removeEventListener('pointercancel', this.onUp);
  }
}
