import { registerSW } from 'virtual:pwa-register';

/**
 * Register the Workbox service worker in production builds.
 * The app shell, fonts and icons are precached; map tiles use a runtime cache.
 */
export function registerServiceWorker(onOfflineReady: () => void): void {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;

    try {
        registerSW({
            immediate: true,
            onOfflineReady,
            onRegisterError(error) {
                console.warn('Service worker registration failed:', error);
            },
        });
    } catch (error) {
        console.warn('Service worker registration failed:', error);
    }
}
