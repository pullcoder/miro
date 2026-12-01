// 게임 진행 상태와 허용된 전환 규칙
//
// menu ──시작──> playing ──ESC──> paused ──재개──> playing
//                   │                 └──설정 변경──> menu
//                   └──출구 도달──> cleared ──새 도전──> menu

const TRANSITIONS = {
  menu: new Set(['playing']),
  playing: new Set(['paused', 'cleared']),
  paused: new Set(['playing', 'menu']),
  cleared: new Set(['menu']),
};

export class GameState {
  #current = 'menu';
  #listeners = new Set();

  get current() {
    return this.#current;
  }

  can(next) {
    return TRANSITIONS[this.#current]?.has(next) ?? false;
  }

  set(next) {
    if (next === this.#current) return;
    if (!this.can(next)) {
      throw new Error(`허용되지 않는 게임 상태 전환: ${this.#current} → ${next}`);
    }

    const previous = this.#current;
    this.#current = next;
    for (const listener of this.#listeners) listener(next, previous);
  }

  subscribe(listener) {
    this.#listeners.add(listener);
    listener(this.#current, null);
    return () => this.#listeners.delete(listener);
  }

  is(...states) {
    return states.includes(this.#current);
  }

  isPlaying() {
    return this.#current === 'playing';
  }
}
