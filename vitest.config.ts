import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'node',
        coverage: {
            thresholds: { branches: 70, statements: 80, functions: 85 },
            include: ['src/lib/**/*.ts'],
        },
    },
});
