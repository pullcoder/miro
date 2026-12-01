import { defineConfig } from 'vite';

export default defineConfig({
  // 상대 경로로 빌드 — GitHub Pages(https://아이디.github.io/저장소이름/)처럼
  // 하위 경로에 올려도 저장소 이름과 상관없이 동작합니다.
  base: './',
  server: { port: 8000, open: true },
  build: {
    // Three.js는 크기가 커서(약 500KB) 별도 파일로 나눠 캐시 효율을 높입니다.
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] },
      },
    },
    chunkSizeWarningLimit: 700,
  },
});
