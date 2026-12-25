import { defineConfig } from 'vitest/config';

// 미리보기 모드 스모크 테스트 설정 (npm test)
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.tsx'],
    testTimeout: 20000,
  },
});
