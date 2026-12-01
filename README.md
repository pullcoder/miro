# 3D 고대 미로 탐험

Three.js로 만든 1인칭 3D 미로 게임입니다. 프레임워크·물리 엔진·서버 없이 브라우저만으로 동작합니다.

## 실행

| 방법 | 명령 |
|---|---|
| 더블클릭 | `start.bat` (Vite가 설치되어 있으면 Vite, 없으면 내장 서버) |
| Vite 개발 서버 | `npm install` 후 `npm run dev` → http://localhost:8000 |
| 배포 파일 만들기 | `npm run build` → `dist/` 폴더 |
| 설치 없이 | `node server.mjs` → http://localhost:8000 |

`index.html`을 더블클릭해서(`file://`) 열면 브라우저 보안 정책 때문에 모듈 파일이 차단되어 동작하지 않습니다.

## GitHub Pages 배포

`main`(또는 `master`) 브랜치에 push하면 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)이 빌드해서 자동으로 배포합니다.

1. GitHub에서 새 저장소를 만듭니다 (README 등은 추가하지 않은 빈 저장소).
2. 이 폴더에서 저장소를 연결하고 올립니다.
   ```
   git remote add origin https://github.com/아이디/저장소이름.git
   git push -u origin master
   ```
3. 저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꿉니다.
4. **Actions** 탭에서 배포가 끝나면(1~2분) `https://아이디.github.io/저장소이름/`에서 플레이할 수 있습니다.

이후에는 push할 때마다 자동으로 다시 배포됩니다. 빌드가 상대 경로(`base: './'`)라 저장소 이름을 설정할 필요가 없습니다.

기록과 설정은 플레이하는 사람의 브라우저(`localStorage`)에 각자 저장됩니다.

## 조작

| 키 | 동작 |
|---|---|
| W A S D / 방향키 / 마우스 휠 | 이동 |
| Shift / Ctrl | 달리기(스태미나 소모) / 천천히 걷기 |
| Space | 점프 |
| ESC | 일시정지 및 설정 화면 |
| 1 · 2 · 3 | 시작 화면에서 난이도 선택 |
| [ / ] | 게임 속도 |
| - / = | 밝기 |
| M / N | 미니맵 / 음소거 |
| Enter | 일시정지에서 계속하기, 클리어 화면에서 메인으로 |

## 게임 흐름

```
menu ──난이도 선택──> playing ──ESC──> paused ──재개──> playing
                         │                └──메인 화면──> menu
                         └──출구 도달──> cleared ──새 도전──> menu
```

상태 변경은 `GameState.set()` 한 곳에서만 일어나며, 허용되지 않은 전환은 오류로 막습니다.

## 설정 (ESC 화면, 자동 저장)

| 항목 | 기본값 | 선택 |
|---|---|---|
| 시간대 | 일출 | 일출 / 낮 / 일몰 / 밤 |
| 게임 속도 | 1배 | 0.5 / 1 / 1.5 / 2배 |
| 계절 | 봄 | 봄 / 여름 / 가을 / 겨울 |
| 벽 재질 | 붉은 벽돌 | 붉은 벽돌 / 황토 벽돌 / 매끈한 블록 |
| 바닥 재질 | 기본 블록 | 기본 블록 / 벽돌 포장 / 매끈한 타일 |
| 오디오 | 켜짐 | 전체·효과음·환경음 음량, 음소거 |
| 화면 | 밝기 135%, 빛 효과 켜짐 | 밝기, 빛 효과 켜기/끄기 |

설정은 `localStorage`(`miro.settings.v2`)에, 기록은 `miro.records.v1`에 저장됩니다. 저장값이 잘못되었거나 지원하지 않는 값이면 기본값으로 대체됩니다.

게임 속도는 이동·시간 흐름·타이머에 똑같이 적용되므로, 기록(게임 시간 기준)은 속도와 관계없이 공정합니다.

## 구조

| 파일 | 책임 |
|---|---|
| `src/main.js` | 초기화, 모듈 연결, 게임 흐름 |
| `src/config.js` | 게임 상수, 계절·시간대·재질 정의 |
| `src/GameState.js` | 메뉴·플레이·일시정지·클리어 상태와 허용 전환 |
| `src/GameLoop.js` | 프레임 갱신, 게임 속도, 렌더링 |
| `src/Settings.js` | 설정 기본값·검증·저장, 설정 화면 UI 연결 |
| `src/maze-data.js` | 난이도별 미로 데이터 |
| `src/Maze.js` | 미로 메시, 벽·바닥 재질(텍스처 생성), 충돌 |
| `src/Environment.js` | 하늘·조명·시간 흐름·계절 장식·파티클 |
| `src/InputController.js` | 키보드·마우스 입력 |
| `src/PlayerController.js` | 이동, 점프, 충돌, 스태미나 |
| `src/AudioManager.js` | Web Audio로 합성한 효과음·환경음, 음량 |
| `src/HUD.js` | 화면 전환, HUD, 미니맵, 클리어 결과 |
| `src/PostFX.js` | 빛 번짐·색감 후처리 |
| `src/CinematicCamera.js` | 시작 화면 배경 카메라 |
| `src/SaveData.js` | 난이도별 최고 기록 |
| `src/ResourceManager.js` | Three.js 자원 해제(스코프 단위) |

텍스처와 소리는 모두 코드로 생성하므로 별도 에셋 파일이 없습니다.

## 성능 기준

- 벽은 높이별 `InstancedMesh` 2개, 나무는 2개로 그립니다.
- 그림자는 해·달 하나만, 플레이어 주변 55m 범위에서만 계산합니다. 횃불·나무는 그림자에서 제외합니다.
- 텍스처는 512px로 생성하고, 재질을 바꾸면 이전 텍스처를 해제합니다.
- 일시정지 중에는 게임 진행과 환경 애니메이션을 멈춥니다.
