import { useCallback, useEffect, useState } from 'react';

import {
    type BeforeInstallPromptEvent,
    type InstallMode,
    installModeFor,
    isStandaloneMode,
    markInstallDismissed,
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
        const handleBeforeInstallPrompt = (event: Event) => {
            event.preventDefault();
            setDeferredPrompt(event as BeforeInstallPromptEvent);
        };
        const handleInstalled = () => {
            setStandalone(true);
            setDeferredPrompt(null);
        };
        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleInstalled);

        const mediaQuery = window.matchMedia('(display-mode: standalone)');
        const handleDisplayModeChange = () => setStandalone(isStandaloneMode());
        mediaQuery.addEventListener?.('change', handleDisplayModeChange);

        return () => {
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
        await promptEvent.prompt();
        try {
            const choice = await promptEvent.userChoice;
            if (choice.outcome === 'accepted') setStandalone(true);
        } catch {
            // The browser can reject if the prompt was dismissed or already consumed.
        }
    }, [deferredPrompt]);

    const dismiss = useCallback(() => {
        markInstallDismissed();
        setDismissed(true);
    }, []);

    return { mode, promptInstall, dismiss };
}
