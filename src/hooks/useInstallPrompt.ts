/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { useCallback, useEffect, useState } from 'react';

import {
    type BeforeInstallPromptEvent,
    type InstallMode,
    installModeFor,
    isBeforeInstallPromptEvent,
    isStandaloneMode,
    markInstallDismissed,
    promptForInstall,
    readInstallDismissed,
} from '../lib/install';

interface InstallPromptState {
    mode: InstallMode | null;
    promptInstall: () => Promise<void>;
    dismiss: () => void;
}

/** Captures the browser install prompt and offers an iOS Add-to-Home-Screen hint. */
export function useInstallPrompt(): InstallPromptState {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [dismissed, setDismissed] = useState(() => readInstallDismissed());
    const [standalone, setStandalone] = useState(() => isStandaloneMode());

    useEffect(() => {
        const handleBeforeInstallPrompt = (event: Event): void => {
            event.preventDefault();
            if (isBeforeInstallPromptEvent(event)) setDeferredPrompt(event);
        };
        const handleInstalled = (): void => {
            setStandalone(true);
            setDeferredPrompt(null);
        };
        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleInstalled);

        const mediaQuery = window.matchMedia('(display-mode: standalone)');
        const handleDisplayModeChange = (): void => setStandalone(isStandaloneMode());
        mediaQuery.addEventListener?.('change', handleDisplayModeChange);

        return (): void => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('appinstalled', handleInstalled);
            mediaQuery.removeEventListener?.('change', handleDisplayModeChange);
        };
    }, []);

    const mode = installModeFor({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints ?? 0,
        standalone,
        dismissed,
        hasPrompt: deferredPrompt !== null,
    });

    const promptInstall = useCallback(async () => {
        if (!deferredPrompt) return;
        const promptEvent = deferredPrompt;
        setDeferredPrompt(null);
        if (await promptForInstall(promptEvent)) setStandalone(true);
    }, [deferredPrompt]);

    const dismiss = useCallback(() => {
        markInstallDismissed();
        setDismissed(true);
    }, []);

    return { mode, promptInstall, dismiss };
}
