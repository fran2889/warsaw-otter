import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

import packageJson from './package.json' with { type: 'json' };

/**
 * Normalise the deploy base so the same build works at the domain root (`/`) and on a
 * GitHub Pages project site (`/warsaw-otter/`). Set VITE_BASE_PATH to override.
 */
function normalizeBase(rawBase: string | undefined): string {
    const value = (rawBase ?? '').trim();
    if (!value || value === '/') return '/';
    if (/^https?:\/\//i.test(value)) return value.endsWith('/') ? value : `${value}/`;
    const path = value.replace(/^\/+|\/+$/g, '');
    return `/${path}/`;
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const base = normalizeBase(env.VITE_BASE_PATH);

    return {
        base,
        define: {
            __APP_VERSION__: JSON.stringify(packageJson.version),
        },
        plugins: [
            react(),
            VitePWA({
                // Prompt before activating a new service worker: this app keeps a
                // plan, hotel and flights in localStorage, so a silent takeover
                // mid-session is avoided. App shows a Reload toast instead.
                registerType: 'prompt',
                injectRegister: 'auto',
                includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
                manifest: {
                    id: base,
                    name: 'Warsaw Otter — City Guide to Warsaw',
                    short_name: 'Warsaw Otter',
                    description:
                        'A handpicked guide to Warsaw’s Old Town: memorable places, unique local experiences, an editable date-based itinerary, and an offline-ready map.',
                    lang: 'en',
                    dir: 'ltr',
                    start_url: base,
                    scope: base,
                    display: 'standalone',
                    orientation: 'any',
                    theme_color: '#a33f28',
                    background_color: '#f5f0e6',
                    categories: ['travel', 'lifestyle', 'navigation'],
                    icons: [
                        {
                            src: 'icons/icon-192.png',
                            sizes: '192x192',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: 'icons/icon-512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'any',
                        },
                        {
                            src: 'icons/icon-maskable-512.png',
                            sizes: '512x512',
                            type: 'image/png',
                            purpose: 'maskable',
                        },
                    ],
                    screenshots: [
                        {
                            src: 'screenshots/desktop-wide.png',
                            sizes: '1280x720',
                            type: 'image/png',
                            form_factor: 'wide',
                            label: 'Warsaw Otter: a handpicked city guide to Warsaw’s Old Town',
                        },
                        {
                            src: 'screenshots/mobile-narrow.png',
                            sizes: '390x844',
                            type: 'image/png',
                            form_factor: 'narrow',
                            label: 'Warsaw Otter on mobile: explore, map and plan',
                        },
                    ],
                },
                workbox: {
                    globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2}'],
                    navigateFallback: 'index.html',
                    cleanupOutdatedCaches: true,
                    runtimeCaching: [
                        {
                            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
                            handler: 'CacheFirst',
                            options: {
                                cacheName: 'osm-map-tiles',
                                expiration: {
                                    maxEntries: 400,
                                    maxAgeSeconds: 60 * 60 * 24 * 30,
                                },
                                cacheableResponse: {
                                    statuses: [0, 200],
                                },
                            },
                        },
                        {
                            urlPattern: /^https:\/\/nominatim\.openstreetmap\.org\/.*/i,
                            handler: 'NetworkOnly',
                        },
                        {
                            // Daily EUR→PLN reference rate (NBP, ECB via Frankfurter).
                            // NetworkFirst with a week-long fallback cache: the app also
                            // persists the last rate in localStorage, so euro display
                            // keeps working offline.
                            urlPattern: /^https:\/\/(api\.nbp\.pl|api\.frankfurter\.dev)\/.*/i,
                            handler: 'NetworkFirst',
                            options: {
                                cacheName: 'exchange-rates',
                                networkTimeoutSeconds: 5,
                                expiration: {
                                    maxEntries: 4,
                                    maxAgeSeconds: 60 * 60 * 24 * 7,
                                },
                                cacheableResponse: {
                                    statuses: [0, 200],
                                },
                            },
                        },
                    ],
                },
                devOptions: {
                    enabled: false,
                },
            }),
        ],
        build: {
            target: 'es2022',
            sourcemap: false,
        },
    };
});
