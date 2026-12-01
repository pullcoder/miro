// 설정과 기록을 브라우저(localStorage)에 저장합니다.
//
// 사생활 보호 모드나 저장소 차단 환경에서는 읽기·쓰기가 실패할 수 있으므로
// 모든 접근을 try/catch로 감싸고, 실패해도 게임은 기본값으로 정상 동작합니다.

const STORAGE_KEY = 'miro.save.v1';

export class SaveData {
  constructor() {
    this.data = { settings: {}, records: {} };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data.settings = parsed.settings ?? {};
        this.data.records = parsed.records ?? {};
      }
    } catch {
      // 저장소를 쓸 수 없으면 이번 세션에서만 메모리에 보관합니다.
    }
  }

  get settings() {
    return this.data.settings;
  }

  updateSettings(patch) {
    Object.assign(this.data.settings, patch);
    this.#write();
  }

  // 난이도별 기록: { bestTime, bestStars, clears }
  getRecord(difficulty) {
    return this.data.records[difficulty] ?? null;
  }

  // 클리어 결과를 반영하고 신기록 여부를 돌려줍니다.
  submitClear(difficulty, { time, stars }) {
    const prev = this.getRecord(difficulty);
    const isNewBest = !prev || time < prev.bestTime;
    const record = {
      bestTime: isNewBest ? time : prev.bestTime,
      bestStars: Math.max(stars, prev?.bestStars ?? 0),
      clears: (prev?.clears ?? 0) + 1,
    };
    this.data.records[difficulty] = record;
    this.#write();
    return { isNewBest, record, previousBest: prev?.bestTime ?? null };
  }

  #write() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // 저장 실패는 무시합니다 (게임 진행에는 영향 없음).
    }
  }
}
