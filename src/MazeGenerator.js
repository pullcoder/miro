// 무작위 미로 생성기 — 입구에서 출구까지 항상 길이 이어지는 미로를 만듭니다.
//
// 1) 깊이 우선 탐색(재귀 백트래킹)으로 '완전 미로'를 팝니다.
//    모든 통로 칸이 하나의 시작점에서 파 나간 길로 연결되므로, 어느 두 칸 사이에도 반드시 길이 있습니다.
// 2) 일부 벽을 허물어 순환로를 만듭니다. 벽을 '허물기만' 하므로 연결이 끊어질 수 없습니다.
// 3) 가운데에 오벨리스크 광장을 만듭니다. 역시 벽을 허물기만 합니다.
// 4) 입구는 아래쪽 벽 가운데, 출구는 위·왼쪽·오른쪽 바깥 벽 중 입구에서 먼 곳에서 무작위로 고릅니다.
// 5) 마지막에 입구→출구 경로를 실제로 탐색해 한 번 더 검증합니다.
//
// 같은 seed(맵 번호)를 넣으면 항상 같은 미로가 나옵니다.
import { CELL } from './config.js';

// 32비트 seed로 재현 가능한 난수 (mulberry32)
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  return Math.floor(Math.random() * 900000) + 100000; // 화면에 보여주기 좋은 6자리
}

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// size: 홀수(25, 33, 41 …), 옵션: loopRatio(순환로 비율), plazaRadius(광장 반지름)
export function generateMaze({ size, seed = randomSeed(), loopRatio = 0.07, plazaRadius = 2 }) {
  if (size < 9 || size % 2 === 0) throw new Error(`미로 크기는 9 이상의 홀수여야 합니다: ${size}`);
  const rng = createRng(seed);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const N = size;
  const grid = Array.from({ length: N }, () => new Array(N).fill(CELL.WALL));

  // 1) 완전 미로: 홀수 좌표 칸이 '방', 그 사이 칸이 '벽'
  const start = [1 + 2 * Math.floor(rng() * ((N - 1) / 2)), 1 + 2 * Math.floor(rng() * ((N - 1) / 2))];
  grid[start[0]][start[1]] = CELL.PATH;
  const stack = [start];
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const next = DIRS
      .map(([dr, dc]) => [r + dr * 2, c + dc * 2, r + dr, c + dc])
      .filter(([nr, nc]) => nr > 0 && nc > 0 && nr < N - 1 && nc < N - 1 && grid[nr][nc] === CELL.WALL);
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nr, nc, wr, wc] = pick(next);
    grid[wr][wc] = CELL.PATH;
    grid[nr][nc] = CELL.PATH;
    stack.push([nr, nc]);
  }

  // 2) 순환로: 양쪽이 통로인 벽(방과 방 사이)을 일부 허묾
  const between = [];
  for (let r = 1; r < N - 1; r++) {
    for (let c = 1; c < N - 1; c++) {
      if (grid[r][c] !== CELL.WALL) continue;
      const vertical = r % 2 === 0 && c % 2 === 1; // 위아래 방 사이
      const horizontal = r % 2 === 1 && c % 2 === 0; // 좌우 방 사이
      if (vertical || horizontal) between.push([r, c]);
    }
  }
  const loops = Math.round(between.length * loopRatio);
  for (let i = 0; i < loops && between.length; i++) {
    const idx = Math.floor(rng() * between.length);
    const [r, c] = between.splice(idx, 1)[0];
    grid[r][c] = CELL.PATH;
  }

  // 3) 가운데 광장과 오벨리스크
  const mid = (N - 1) / 2;
  for (let r = mid - plazaRadius; r <= mid + plazaRadius; r++) {
    for (let c = mid - plazaRadius; c <= mid + plazaRadius; c++) {
      grid[r][c] = CELL.PLAZA;
    }
  }
  grid[mid][mid] = CELL.OBELISK;

  // 4) 입구: 아래쪽 바깥 벽, 가운데에서 가장 가까운 '방' 열
  const startCol = mid % 2 === 1 ? mid : mid - 1;
  const entrance = [N - 1, startCol];
  grid[entrance[0]][entrance[1]] = CELL.START;

  // 출구: 위·왼쪽·오른쪽 바깥 벽 중 안쪽이 통로인 칸 → 입구에서 먼 상위 25% 중 무작위
  const dist = distancesFrom(grid, entrance);
  const candidates = [];
  for (let i = 1; i < N - 1; i += 2) {
    candidates.push({ cell: [0, i], inner: [1, i], side: 'north' });
    candidates.push({ cell: [i, 0], inner: [i, 1], side: 'west' });
    candidates.push({ cell: [i, N - 1], inner: [i, N - 2], side: 'east' });
  }
  const reachable = candidates
    .map((cand) => ({ ...cand, d: dist.get(key(cand.inner)) }))
    .filter((cand) => cand.d !== undefined)
    .sort((a, b) => b.d - a.d);
  const far = reachable.slice(0, Math.max(1, Math.ceil(reachable.length * 0.25)));
  const exit = pick(far);
  grid[exit.cell[0]][exit.cell[1]] = CELL.EXIT;

  // 5) 검증: 입구에서 출구까지 실제 경로가 있는지
  const pathLength = distancesFrom(grid, entrance).get(key(exit.cell));
  if (pathLength === undefined) throw new Error(`미로 생성 오류: 출구까지 길이 없습니다 (seed ${seed})`);

  return { size: N, seed, grid, start: entrance, exit: exit.cell, exitSide: exit.side, pathLength };
}

const key = ([r, c]) => `${r},${c}`;

// 벽이 아닌 칸을 따라 시작점에서 각 칸까지의 최단 거리(칸 수)
export function distancesFrom(grid, from) {
  const N = grid.length;
  const dist = new Map([[key(from), 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const [r, c] = queue[i];
    const d = dist.get(key([r, c]));
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= N || nc >= N) continue;
      if (grid[nr][nc] === CELL.WALL || dist.has(key([nr, nc]))) continue;
      dist.set(key([nr, nc]), d + 1);
      queue.push([nr, nc]);
    }
  }
  return dist;
}
