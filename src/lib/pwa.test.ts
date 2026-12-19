import type { RegisterSWOptions } from 'virtual:pwa-register';
import { registerSW } from 'virtual:pwa-register';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerServiceWorker } from './pwa';

vi.mock('virtual:pwa-register', () => ({
    registerSW: vi.fn(),
}));

const mockedRegisterSW = vi.mocked(registerSW);

let captured: RegisterSWOptions | undefined;

const noopCallbacks = {
    onOfflineReady: () => undefined,
    onUpdateAvailable: () => undefined,
};

beforeEach(() => {
    captured = undefined;
    vi.stubEnv('DEV', false);
    vi.stubGlobal('navigator', { serviceWorker: {} });
    mockedRegisterSW.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('registerServiceWorker', () => {
    it('registers immediately and exposes an update callback when a new version waits', () => {
        const updateSW = vi.fn().mockResolvedValue(undefined);
        const onOfflineReady = vi.fn();
        let reloadPrompt: (() => void) | undefined;
        mockedRegisterSW.mockImplementation(options => {
            captured = options;
            return updateSW;
        });

        registerServiceWorker({
            onOfflineReady,
            onUpdateAvailable: reload => {
                reloadPrompt = reload;
            },
        });

        expect(mockedRegisterSW).toHaveBeenCalledTimes(1);
        expect(captured?.immediate).toBe(true);
        expect(captured?.onOfflineReady).toBe(onOfflineReady);

        captured?.onNeedRefresh?.();
        expect(reloadPrompt).toBeTypeOf('function');
        reloadPrompt?.();
        expect(updateSW).toHaveBeenCalledWith(true);
    });

    it('checks for updates hourly and when the tab becomes visible', async () => {
        const update = vi.fn().mockResolvedValue(undefined);
        const registration = { update } as unknown as ServiceWorkerRegistration;
        let intervalCallback: (() => void) | undefined;
        const setIntervalMock = vi.fn((callback: () => void) => {
            intervalCallback = callback;
            return 1;
        });
        vi.stubGlobal('window', { setInterval: setIntervalMock });

        let visibilityHandler: (() => void) | undefined;
        const documentStub = {
            visibilityState: 'hidden' as DocumentVisibilityState,
            addEventListener: vi.fn((_event: string, handler: () => void) => {
                visibilityHandler = handler;
            }),
        };
        vi.stubGlobal('document', documentStub);
        mockedRegisterSW.mockImplementation(options => {
            captured = options;
            return vi.fn();
        });

        registerServiceWorker(noopCallbacks);

        captured?.onRegisteredSW?.('/sw.js', undefined);
        expect(setIntervalMock).not.toHaveBeenCalled();

        captured?.onRegisteredSW?.('/sw.js', registration);
        expect(setIntervalMock).toHaveBeenCalledWith(expect.any(Function), 60 * 60 * 1000);
        expect(visibilityHandler).toBeTypeOf('function');

        intervalCallback?.();
        expect(update).toHaveBeenCalledTimes(1);
        visibilityHandler?.();
        expect(update).toHaveBeenCalledTimes(1);

        documentStub.visibilityState = 'visible';
        visibilityHandler?.();
        expect(update).toHaveBeenCalledTimes(2);

        update.mockRejectedValue(new Error('offline'));
        intervalCallback?.();
        visibilityHandler?.();
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    it('logs registration errors instead of crashing the app', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        mockedRegisterSW.mockImplementation(options => {
            captured = options;
            return vi.fn();
        });

        registerServiceWorker(noopCallbacks);
        captured?.onRegisterError?.(new Error('register failed'));
        expect(warn).toHaveBeenCalledWith('Service worker registration failed:', expect.any(Error));

        mockedRegisterSW.mockImplementation(() => {
            throw new Error('boom');
        });
        registerServiceWorker(noopCallbacks);
        expect(warn).toHaveBeenCalledTimes(2);
    });

    it('skips registration in dev or when service workers are unsupported', () => {
        vi.stubEnv('DEV', true);
        registerServiceWorker(noopCallbacks);
        expect(mockedRegisterSW).not.toHaveBeenCalled();

        vi.stubEnv('DEV', false);
        vi.stubGlobal('navigator', {});
        registerServiceWorker(noopCallbacks);
        expect(mockedRegisterSW).not.toHaveBeenCalled();
    });
});
