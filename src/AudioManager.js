// 사운드 — 외부 파일 없이 Web Audio로 모든 소리를 합성합니다.
//
// 신호 흐름:
//   효과음(sfx) ─┬─────────────→ master → 압축기 → 스피커
//               └→ 잔향 send ─→ 잔향 ─┘
//   환경음(ambient) ───────────→ master
//
// 브라우저는 사용자 입력 전에는 소리를 막으므로 첫 클릭·키 입력 때 unlock()을 호출합니다.
import { AUDIO } from './config.js';

const rand = (min, max) => min + Math.random() * (max - min);

// 환경별 배경음 구성
const AMBIENCE = {
  spring: { wind: 0.16, drone: 0, reverb: 0.12, birds: true, crickets: true },
  summer: { wind: 0.12, drone: 0, reverb: 0.1, birds: true, crickets: true },
  autumn: { wind: 0.24, drone: 0, reverb: 0.12, birds: true, crickets: true },
  winter: { wind: 0.42, drone: 0, reverb: 0.14, birds: false, crickets: false },
  cave: { wind: 0.06, drone: 0.22, reverb: 0.55, birds: false, crickets: false, drips: true },
};

export class AudioManager {
  constructor(volumes = {}) {
    this.ctx = null;
    this.volumes = { ...AUDIO.DEFAULT_VOLUMES, ...volumes };
    this.envKey = 'spring';
    this.active = false; // 플레이 중인지 (아니면 환경음을 줄임)
    this.timers = { bird: 2, cricket: 1, drip: 1.5, crackle: 0.2, beacon: 1 };
  }

  get isReady() {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  // 첫 사용자 입력 때 호출 — AudioContext를 만들고 재생을 허용합니다.
  unlock() {
    if (!this.ctx) this.#init();
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }

  // ── 볼륨 ────────────────────────────────────────────────────

  // patch: { master?, sfx?, ambient?, muted? } (0~1)
  setVolumes(patch) {
    Object.assign(this.volumes, patch);
    this.#applyVolumes();
  }

  toggleMute() {
    this.setVolumes({ muted: !this.volumes.muted });
    return this.volumes.muted;
  }

  // ── 상태 ────────────────────────────────────────────────────

  setEnvironment(key) {
    this.envKey = AMBIENCE[key] ? key : 'spring';
    this.#applyAmbience();
  }

  setActive(active) {
    this.active = active;
    this.#applyVolumes();
  }

  // 매 프레임 — 청취자 위치, 출구 신호음, 무작위 환경음
  update(dt, { camera, exitPos, daylight, torchLevel }) {
    if (!this.isReady) return;
    this.#updateListener(camera);

    const amb = AMBIENCE[this.envKey];
    const t = this.timers;
    const tick = (name, min, max, fn) => {
      t[name] -= dt;
      if (t[name] <= 0) {
        t[name] = rand(min, max);
        fn();
      }
    };

    if (amb.birds && daylight > 0.35) tick('bird', 2.5, 7, () => this.#birdSong());
    if (amb.crickets && daylight < 0.2) tick('cricket', 0.8, 1.8, () => this.#cricket());
    if (amb.drips) tick('drip', 0.8, 3.5, () => this.#drip());
    if (torchLevel > 0.15) tick('crackle', 0.06, 0.4, () => this.#crackle(torchLevel));
    if (this.active && exitPos) tick('beacon', 2.6, 2.6, () => this.#beacon(exitPos));
  }

  // ── 효과음 ──────────────────────────────────────────────────

  footstep(mode, surface) {
    if (!this.isReady) return;
    const loud = mode === 'sprint' ? 1.3 : mode === 'slow' ? 0.55 : 1;
    if (surface === 'snow') {
      this.#noise({ dur: 0.16, type: 'bandpass', freq: rand(2000, 2900), Q: 0.8, gain: 0.2 * loud });
      this.#noise({ dur: 0.1, type: 'lowpass', freq: 700, gain: 0.16 * loud });
    } else {
      this.#noise({ dur: 0.08, type: 'lowpass', freq: rand(800, 1250) * (mode === 'sprint' ? 1.25 : 1), gain: 0.32 * loud });
      this.#tone({ freq: rand(85, 105), freqEnd: 55, dur: 0.07, gain: 0.22 * loud });
    }
  }

  jump() {
    if (!this.isReady) return;
    this.#noise({ dur: 0.18, type: 'bandpass', freq: 900, freqEnd: 1800, Q: 0.9, gain: 0.14, attack: 0.03 });
  }

  land(strength = 1) {
    if (!this.isReady) return;
    const g = Math.min(1, 0.45 + strength * 0.12);
    this.#tone({ freq: 110, freqEnd: 42, dur: 0.2, gain: 0.45 * g });
    this.#noise({ dur: 0.12, type: 'lowpass', freq: 520, gain: 0.3 * g });
  }

  exhausted() {
    if (!this.isReady) return;
    for (const when of [0, 0.42]) {
      this.#noise({ dur: 0.36, type: 'bandpass', freq: 650, Q: 1.4, gain: 0.2, attack: 0.08, when });
    }
  }

  ui() {
    if (!this.isReady) return;
    this.#tone({ freq: 880, freqEnd: 990, dur: 0.06, gain: 0.07, type: 'triangle' });
  }

  clear() {
    if (!this.isReady) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const last = i === notes.length - 1;
      this.#tone({ freq, dur: last ? 1.6 : 0.35, gain: 0.22, type: 'triangle', when: i * 0.13, attack: 0.01 });
      this.#tone({ freq: freq * 2, dur: last ? 1.4 : 0.25, gain: 0.06, when: i * 0.13 });
    });
    // 반짝이는 잔향
    for (let i = 0; i < 8; i++) {
      this.#tone({ freq: rand(1800, 3200), dur: 0.4, gain: 0.03, when: 0.55 + i * 0.07 });
    }
  }

  dispose() {
    this.ctx?.close();
    this.ctx = null;
  }

  // ── 내부: 초기화 ────────────────────────────────────────────

  #init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;
    compressor.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.connect(compressor);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.ambientBus = ctx.createGain();
    this.ambientBus.connect(this.master);

    // 잔향: 지수적으로 사라지는 노이즈를 임펄스 응답으로 사용
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.#impulse(2.4, 2.8);
    this.reverbSend = ctx.createGain();
    this.reverbSend.connect(this.reverb);
    this.reverb.connect(this.master);
    this.sfxBus.connect(this.reverbSend);

    // 재사용하는 2초 화이트 노이즈
    const len = ctx.sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.#startBeds();
    this.#applyVolumes();
    this.#applyAmbience();
  }

  // 계속 흐르는 배경음: 바람(노이즈 + 느린 변조), 동굴 저음
  #startBeds() {
    const ctx = this.ctx;

    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); // 환경별 바람 세기
    this.windGain.gain.value = 0;
    const gust = ctx.createGain(); // 돌풍처럼 출렁이는 세기
    gust.gain.value = 1;
    wind.connect(windFilter).connect(this.windGain).connect(gust).connect(this.ambientBus);

    // 바람 음색·세기가 천천히 출렁이도록 LFO 두 개
    const lfo1 = ctx.createOscillator();
    lfo1.frequency.value = 0.09;
    const lfo1Depth = ctx.createGain();
    lfo1Depth.gain.value = 180;
    lfo1.connect(lfo1Depth).connect(windFilter.frequency);

    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.21;
    const lfo2Depth = ctx.createGain();
    lfo2Depth.gain.value = 0.35;
    lfo2.connect(lfo2Depth).connect(gust.gain);

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;
    droneFilter.connect(this.droneGain).connect(this.ambientBus);
    for (const f of [55, 55.7, 82.4]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.18;
      osc.connect(g).connect(droneFilter);
      osc.start();
    }

    wind.start();
    lfo1.start();
    lfo2.start();
  }

  #applyVolumes() {
    if (!this.ctx) return;
    const v = this.volumes;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(v.muted ? 0 : v.master, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(v.sfx, now, 0.05);
    // 메뉴·일시정지 중에는 환경음을 낮춰 설정 화면에 집중하게 합니다.
    this.ambientBus.gain.setTargetAtTime(v.ambient * (this.active ? 1 : AUDIO.MENU_AMBIENT_DUCK), now, 0.3);
  }

  #applyAmbience() {
    if (!this.ctx) return;
    const amb = AMBIENCE[this.envKey];
    const now = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(amb.wind, now, 0.8);
    this.droneGain.gain.setTargetAtTime(amb.drone, now, 0.8);
    this.reverbSend.gain.setTargetAtTime(amb.reverb, now, 0.3);
  }

  #updateListener(camera) {
    const l = this.ctx.listener;
    const p = camera.position;
    const f = camera.getWorldDirection(this._dir ??= p.clone());
    const now = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setValueAtTime(p.x, now);
      l.positionY.setValueAtTime(p.y, now);
      l.positionZ.setValueAtTime(p.z, now);
      l.forwardX.setValueAtTime(f.x, now);
      l.forwardY.setValueAtTime(f.y, now);
      l.forwardZ.setValueAtTime(f.z, now);
      l.upX.setValueAtTime(0, now);
      l.upY.setValueAtTime(1, now);
      l.upZ.setValueAtTime(0, now);
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  #impulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // ── 내부: 소리 합성 도구 ────────────────────────────────────

  // 필터를 거친 짧은 노이즈 (발소리, 바람 소리 등)
  #noise({ dur, type, freq, freqEnd, Q = 1, gain, attack = 0.003, when = 0, dest = this.sfxBus }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    filter.Q.value = Q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(dest);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur + 0.05);
    return g;
  }

  // 짧은 음 (쿵 소리, 새소리, 신호음 등)
  #tone({ freq, freqEnd, dur, gain, type = 'sine', attack = 0.004, when = 0, dest = this.sfxBus }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    return g;
  }

  #panned(pan) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.ambientBus);
    return p;
  }

  #birdSong() {
    const dest = this.#panned(rand(-0.9, 0.9));
    const base = rand(2400, 3600);
    const count = 2 + Math.floor(Math.random() * 5);
    for (let i = 0; i < count; i++) {
      this.#tone({
        freq: base * rand(0.9, 1.1), freqEnd: base * rand(1.2, 1.6),
        dur: rand(0.05, 0.1), gain: 0.05, when: i * rand(0.08, 0.14), dest,
      });
    }
  }

  #cricket() {
    const dest = this.#panned(rand(-1, 1));
    for (let i = 0; i < 6; i++) {
      this.#tone({ freq: 4400, dur: 0.022, gain: 0.022, when: i * 0.04, dest });
    }
  }

  #drip() {
    const dest = this.#panned(rand(-0.8, 0.8));
    const f = rand(700, 1300);
    this.#tone({ freq: f, freqEnd: f * 2.4, dur: 0.07, gain: 0.12, dest });
    // 동굴 메아리
    this.#tone({ freq: f, freqEnd: f * 2.4, dur: 0.07, gain: 0.08, dest: this.reverbSend });
  }

  #crackle(level) {
    this.#noise({
      dur: rand(0.012, 0.035), type: 'highpass', freq: rand(1800, 3500),
      gain: rand(0.02, 0.07) * Math.min(1, level), dest: this.ambientBus,
    });
  }

  // 출구에서 울리는 종소리 — 3D 위치 음향이라 소리 나는 방향으로 출구를 찾을 수 있습니다.
  #beacon(exitPos) {
    const ctx = this.ctx;
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 8;
    panner.rolloffFactor = 1.1;
    panner.maxDistance = 300;
    if (panner.positionX) {
      panner.positionX.value = exitPos.x;
      panner.positionY.value = 3;
      panner.positionZ.value = exitPos.z;
    } else {
      panner.setPosition(exitPos.x, 3, exitPos.z);
    }
    panner.connect(this.sfxBus);
    this.#tone({ freq: 880, dur: 1.5, gain: AUDIO.BEACON_GAIN, dest: panner, attack: 0.01 });
    this.#tone({ freq: 1318.5, dur: 1.2, gain: AUDIO.BEACON_GAIN * 0.5, dest: panner, attack: 0.01, when: 0.02 });
  }
}
