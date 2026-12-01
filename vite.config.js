import { defineConfig } from 'vite';

export default defineConfig({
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
