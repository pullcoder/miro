// 난이도별 클리어 기록을 브라우저(localStorage)에 저장합니다. (설정은 Settings.js가 담당)
//
// 사생활 보호 모드나 저장소 차단 환경에서는 읽기·쓰기가 실패할 수 있으므로
// 모든 접근을 try/catch로 감싸고, 실패해도 게임은 정상 동작합니다.

const STORAGE_KEY = 'miro.records.v1';
const LEGACY_KEY = 'miro.save.v1'; // 이전 버전(설정+기록 통합 저장)

export class SaveData {
  constructor() {
    this.records = {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      // 새 형식은 기록 객체 자체, 이전 형식은 { records } 안에 있음
      const records = parsed?.records ?? parsed ?? {};
      for (const [key, rec] of Object.entries(records)) {
        if (typeof rec?.bestTime === 'number' && Number.isFinite(rec.bestTime)) this.records[key] = rec;
      }
    } catch {
      // 저장소를 쓸 수 없으면 이번 세션에서만 메모리에 보관합니다.
    }
  }

  // 난이도별 기록: { bestTime, bestStars, clears }
  getRecord(difficulty) {
    return this.records[difficulty] ?? null;
  }

  // 클리어 결과를 반영하고 신기록 여부를 돌려줍니다.
  submitClear(difficulty, { time, stars }) {
    const prev = this.getRecord(difficulty);
    const isNewBest = !prev || time < prev.bestTime;
    this.records[difficulty] = {
      bestTime: isNewBest ? time : prev.bestTime,
      bestStars: Math.max(stars, prev?.bestStars ?? 0),
      clears: (prev?.clears ?? 0) + 1,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records));
    } catch {
      // 저장 실패는 무시합니다 (게임 진행에는 영향 없음).
    }
    return { isNewBest, record: this.records[difficulty], previousBest: prev?.bestTime ?? null };
  }
}
