// 메뉴 화면의 시네마틱 카메라 — 미로 위를 천천히 돌며 내려다봅니다.
// 설정(벽·계절·시각)을 바꾸면 배경에서 바로 확인할 수 있습니다.
import { MAZE } from './config.js';

const ORBIT_SPEED = 0.07; // rad/s
const BOB_AMOUNT = 3; // 위아래 출렁임 (m)

export class CinematicCamera {
  constructor(camera) {
    this.camera = camera;
    this.angle = Math.PI * 0.25;
  }

  update(dt, maze) {
    this.angle += dt * ORBIT_SPEED;
    const span = Math.max(maze.cols, maze.rows) * MAZE.CELL_SIZE;
    const radius = span * 0.6;
    const height = span * 0.32 + 12 + Math.sin(this.angle * 0.7) * BOB_AMOUNT;

    this.camera.position.set(Math.cos(this.angle) * radius, height, Math.sin(this.angle) * radius);
    this.camera.lookAt(0, 0, 0);
  }
}
