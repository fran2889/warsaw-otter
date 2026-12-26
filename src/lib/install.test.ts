import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BeforeInstallPromptEvent } from './install';
import {
    installModeFor,
    isIosDevice,
    isStandaloneMode,
    markInstallDismissed,
    promptForInstall,
    readInstallDismissed,
} from './install';
import { GLOBAL_STORAGE_KEYS } from './storage';

const BASE_ENVIRONMENT = {
    userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile',
    maxTouchPoints: 5,
    standalone: false,
    dismissed: false,
    hasPrompt: false,
};

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('install helpers', () => {
    it('detects iPhone, iPad and iPadOS desktop-mode touch devices', () => {
        expect(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(true);
        expect(isIosDevice('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe(true);
        expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
        expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
        expect(isIosDevice(BASE_ENVIRONMENT.userAgent)).toBe(false);
    });

    it('chooses prompt, iOS hint, or no affordance from the environment', () => {
        expect(installModeFor({ ...BASE_ENVIRONMENT, hasPrompt: true })).toBe('prompt');
        expect(installModeFor(BASE_ENVIRONMENT)).toBeNull();
        expect(installModeFor({ ...BASE_ENVIRONMENT, userAgent: 'Mozilla/5.0 (iPhone)' })).toBe('ios');
        expect(installModeFor({ ...BASE_ENVIRONMENT, hasPrompt: true, dismissed: true })).toBeNull();
        expect(installModeFor({ ...BASE_ENVIRONMENT, hasPrompt: true, standalone: true })).toBeNull();
    });

    it('reads display-mode standalone and navigator.standalone', () => {
        expect(isStandaloneMode()).toBe(false);

        vi.stubGlobal('window', {
            matchMedia: () => ({ matches: true }),
            navigator: { standalone: false },
        });
        expect(isStandaloneMode()).toBe(true);

        vi.stubGlobal('window', {
            matchMedia: () => ({ matches: false }),
            navigator: { standalone: true },
        });
        expect(isStandaloneMode()).toBe(true);

        vi.stubGlobal('window', {
            matchMedia: () => ({ matches: false }),
            navigator: { standalone: false },
        });
        expect(isStandaloneMode()).toBe(false);
    });

    it('reports install prompt outcomes and swallows browser rejections', async () => {
        const promptEvent = (prompt: () => Promise<void>, userChoice: Promise<{ outcome: string }>) =>
            ({
                prompt,
                userChoice,
            }) as unknown as BeforeInstallPromptEvent;

        await expect(
            promptForInstall(promptEvent(() => Promise.resolve(), Promise.resolve({ outcome: 'accepted' })))
        ).resolves.toBe(true);
        await expect(
            promptForInstall(promptEvent(() => Promise.resolve(), Promise.resolve({ outcome: 'dismissed' })))
        ).resolves.toBe(false);
        await expect(
            promptForInstall(
                promptEvent(() => Promise.reject(new Error('consumed')), Promise.resolve({ outcome: 'accepted' }))
            )
        ).resolves.toBe(false);
        await expect(
            promptForInstall(promptEvent(() => Promise.resolve(), Promise.reject(new Error('dismissed before choice'))))
        ).resolves.toBe(false);
    });

    it('persists dismissal through storage', () => {
        const store = new Map<string, string>();
        vi.stubGlobal('window', {
            localStorage: {
                getItem: (key: string) => store.get(key) ?? null,
                setItem: (key: string, value: string) => store.set(key, value),
            },
        });

        expect(readInstallDismissed()).toBe(false);
        markInstallDismissed();
        expect(store.get(GLOBAL_STORAGE_KEYS.installDismissed)).toBe('true');
        expect(readInstallDismissed()).toBe(true);
    });

    it('ignores malformed or non-boolean dismissal values', () => {
        const store = new Map<string, string>([[GLOBAL_STORAGE_KEYS.installDismissed, '"false"']]);
        vi.stubGlobal('window', {
            localStorage: {
                getItem: (key: string) => store.get(key) ?? null,
                setItem: (key: string, value: string) => store.set(key, value),
            },
        });

        expect(readInstallDismissed()).toBe(false);

        store.set(GLOBAL_STORAGE_KEYS.installDismissed, '{');
        expect(readInstallDismissed()).toBe(false);
    });
});
