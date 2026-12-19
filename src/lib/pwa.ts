import { registerSW } from 'virtual:pwa-register';

/** Check for a new release hourly while the app stays open. */
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

export interface ServiceWorkerCallbacks {
    /** Called once the app shell is cached and the guide works offline. */
    onOfflineReady: () => void;
    /** Called when a new release is waiting; pass the callback to activate + reload. */
    onUpdateAvailable: (reload: () => void) => void;
}

/**
 * Register the Workbox service worker in production builds.
 * The app shell, fonts and icons are precached; map tiles use a runtime cache.
 * A new release waits until the user confirms, so open plans and forms are not
 * swapped out mid-session.
 */
export function registerServiceWorker({ onOfflineReady, onUpdateAvailable }: ServiceWorkerCallbacks): void {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;

    try {
        const updateSW = registerSW({
            immediate: true,
            onOfflineReady,
            onNeedRefresh() {
                onUpdateAvailable(() => {
                    void updateSW(true);
                });
            },
            onRegisteredSW(_swScriptUrl, registration) {
                if (!registration) return;
                window.setInterval(() => {
                    registration.update().catch(() => {
                        // Offline: the next check retries.
                    });
                }, UPDATE_CHECK_INTERVAL_MS);
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState !== 'visible') return;
                    registration.update().catch(() => {
                        // Offline: the next check retries.
                    });
                });
            },
            onRegisterError(error) {
                console.warn('Service worker registration failed:', error);
            },
        });
    } catch (error) {
        console.warn('Service worker registration failed:', error);
    }
}
