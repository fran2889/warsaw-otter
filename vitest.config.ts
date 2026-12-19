import { defineConfig } from 'vitest/config';

import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(packageJson.version),
    },
    resolve: {
        alias: {
            'virtual:pwa-register': new URL('./src/test/pwaRegisterStub.ts', import.meta.url).pathname,
        },
    },
    test: {
        include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
        environment: 'node',
        coverage: {
            thresholds: { branches: 70, statements: 80, functions: 85 },
            include: ['src/lib/**/*.ts'],
        },
    },
});
