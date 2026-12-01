// 키보드·마우스 입력
//
// 이동 키는 눌림 상태(isDown)로, 단축키는 액션 이벤트(on)로 제공합니다.
// 어떤 액션을 언제 허용할지는 이 모듈이 아니라 main.js가 게임 상태를 보고 결정합니다.

// 키 코드 → [액션 이름, 인자]
const KEY_ACTIONS = {
  Space: ['jump'],
  KeyM: ['toggleMinimap'],
  KeyN: ['toggleMute'],
  KeyP: ['pause'],
  Escape: ['pause'], // 포인터가 잠겨 있을 땐 브라우저가 먼저 처리하므로, 드래그 모드에서만 들어옵니다
  Digit1: ['selectDifficulty', 'beginner'],
  Digit2: ['selectDifficulty', 'intermediate'],
  Digit3: ['selectDifficulty', 'advanced'],
  Digit4: ['selectDifficulty', 'random'],
  BracketLeft: ['speedDown'],
  BracketRight: ['speedUp'],
  Minus: ['brightnessDown'],
  Equal: ['brightnessUp'],
  NumpadSubtract: ['brightnessDown'],
  NumpadAdd: ['brightnessUp'],
  Enter: ['confirm'],
};

// 키를 누르고 있을 때 반복 입력을 허용하는 액션
const REPEATABLE = new Set(['brightnessDown', 'brightnessUp']);

// 브라우저 기본 동작(스크롤 등)을 막을 키
const PREVENT_DEFAULT = new Set(['Space', 'ControlLeft', 'ControlRight']);

export class InputController {
  #keys = new Set();
  #handlers = new Map();
  #wheelImpulse = 0;
  #listeners = [];

  // isActive: 휠 입력을 받아도 되는지 (플레이 중인지) 판단하는 함수
  constructor({ target = window, isActive = () => true, wheelStep = 1.4 } = {}) {
    this.isActive = isActive;
    this.wheelStep = wheelStep;

    this.#listen(target, 'keydown', (e) => this.#onKeyDown(e), { passive: false });
    this.#listen(target, 'keyup', (e) => this.#keys.delete(e.code));
    this.#listen(target, 'blur', () => this.clear());
    this.#listen(target, 'wheel', (e) => this.#onWheel(e), { passive: true });
  }

  on(action, handler) {
    if (!this.#handlers.has(action)) this.#handlers.set(action, new Set());
    this.#handlers.get(action).add(handler);
    return () => this.#handlers.get(action)?.delete(handler);
  }

  isDown(...codes) {
    return codes.some((code) => this.#keys.has(code));
  }

  // 지난 프레임 이후 누적된 휠 입력을 꺼내고 0으로 돌립니다.
  takeWheelImpulse() {
    const value = this.#wheelImpulse;
    this.#wheelImpulse = 0;
    return value;
  }

  clear() {
    this.#keys.clear();
    this.#wheelImpulse = 0;
  }

  dispose() {
    for (const [target, type, fn, opts] of this.#listeners) {
      target.removeEventListener(type, fn, opts);
    }
    this.#listeners = [];
    this.#handlers.clear();
    this.clear();
  }

  #listen(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.#listeners.push([target, type, fn, opts]);
  }

  #onKeyDown(e) {
    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();
    this.#keys.add(e.code);

    const mapping = KEY_ACTIONS[e.code];
    if (!mapping) return;
    const [action, arg] = mapping;
    if (e.repeat && !REPEATABLE.has(action)) return;

    for (const handler of this.#handlers.get(action) ?? []) handler(arg);
  }

  #onWheel(e) {
    if (!this.isActive()) return;
    this.#wheelImpulse += -Math.sign(e.deltaY) * this.wheelStep;
  }
}
