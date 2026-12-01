// 후처리 효과: 빛 번짐(bloom), 비네트, 계절·시간대 색감, 탈진 연출
//
// 장면 → [RenderPass] → [Bloom] → [색감·비네트] → [OutputPass: 톤매핑·sRGB] → 화면
// 밝기 설정(renderer.toneMappingExposure)은 OutputPass가 그대로 반영합니다.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { POSTFX } from './config.js';

// 빛 번짐 전에 깨진 픽셀(NaN·무한대)을 지웁니다.
// 픽셀 하나라도 NaN이면 bloom의 흐림 단계가 그것을 큰 사각형으로 퍼뜨려 화면 일부가 검게 덮입니다.
// (먼 거리의 벽 범프맵 계산 등 Three.js 내부 셰이더에서도 드물게 생길 수 있어 근본 차단합니다.)
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      // 일부 GPU는 isnan 검사를 최적화로 없애므로, 범위 제한으로 한 번 더 막습니다.
      gl_FragColor = clamp(c, vec4(0.0), vec4(${POSTFX.MAX_RADIANCE.toFixed(1)}));
    }
  `,
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tint: { value: new THREE.Color(1, 1, 1) },
    saturation: { value: 1.0 },
    vignette: { value: POSTFX.VIGNETTE },
    fatigue: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 tint;
    uniform float saturation;
    uniform float vignette;
    uniform float fatigue;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * tint;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, saturation * (1.0 - fatigue * 0.55));
      float d = length(vUv - 0.5) * 1.3;
      col *= 1.0 - (vignette + fatigue * 0.45) * smoothstep(0.35, 0.95, d);
      gl_FragColor = vec4(col, c.a);
    }
  `,
};

const NIGHT_TINT = new THREE.Color(POSTFX.NIGHT_TINT);

export class PostFX {
  constructor({ renderer, scene, camera }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;

    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    // 기본 합성 버퍼에는 안티에일리어싱이 없어 계단 현상이 생기므로 MSAA 4x 버퍼를 직접 넘깁니다.
    const target = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(new ShaderPass(SanitizeShader));

    this.bloom = new UnrealBloomPass(size.clone(), POSTFX.BLOOM_STRENGTH, POSTFX.BLOOM_RADIUS, POSTFX.BLOOM_THRESHOLD);
    this.composer.addPass(this.bloom);

    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());

    // 부드럽게 바뀌도록 목표값을 따라가는 현재값
    this.targetTint = new THREE.Color(1, 1, 1);
    this.targetSaturation = 1;
    this.fatigue = 0;
  }

  setEnabled(on) {
    this.enabled = on;
  }

  // 매 프레임 — 계절 색감 + 밤의 푸른 기운 + 탈진 연출을 목표값으로 부드럽게 이동
  update(dt, { grade, daylight, exhausted }) {
    if (!this.enabled) return;
    const night = 1 - daylight;
    this.targetTint.setHex(grade.tint).lerp(NIGHT_TINT, night * POSTFX.NIGHT_TINT_AMOUNT);
    this.targetSaturation = grade.saturation * (1 - night * 0.18);

    const k = 1 - Math.exp(-dt * 3); // 약 0.3초 반응
    const u = this.grade.uniforms;
    u.tint.value.lerp(this.targetTint, k);
    u.saturation.value += (this.targetSaturation - u.saturation.value) * k;
    this.fatigue += ((exhausted ? 1 : 0) - this.fatigue) * (1 - Math.exp(-dt * 2));
    u.fatigue.value = this.fatigue;
  }

  render(dt) {
    if (this.enabled) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  setSize(width, height) {
    this.composer.setSize(width, height);
  }

  dispose() {
    this.composer.dispose();
    this.bloom.dispose();
  }
}
