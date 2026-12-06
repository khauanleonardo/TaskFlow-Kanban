// Configuração do Vitest (testes do front)
import { defineConfig, configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    clearMocks: true,
    // A pasta e2e é do Playwright (Dia 9): o Vitest não deve rodar esses arquivos
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
