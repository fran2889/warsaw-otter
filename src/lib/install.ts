import { GLOBAL_STORAGE_KEYS, readStore, writeStore } from './storage';

export interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallMode = 'prompt' | 'ios';

export interface InstallEnvironment {
    userAgent: string;
    maxTouchPoints: number;
    standalone: boolean;
    dismissed: boolean;
    hasPrompt: boolean;
}

export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
    if (/iphone|ipad|ipod/i.test(userAgent)) return true;
    return /macintosh/i.test(userAgent) && maxTouchPoints > 1;
}

export function installModeFor(environment: InstallEnvironment): InstallMode | null {
    if (environment.standalone || environment.dismissed) return null;
    if (environment.hasPrompt) return 'prompt';
    return isIosDevice(environment.userAgent, environment.maxTouchPoints) ? 'ios' : null;
}

/** Trigger the captured browser prompt and report whether the user accepted. */
export async function promptForInstall(promptEvent: BeforeInstallPromptEvent): Promise<boolean> {
    try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        return choice.outcome === 'accepted';
    } catch {
        // The browser can reject if the prompt was dismissed or already consumed.
        return false;
    }
}

export function isStandaloneMode(): boolean {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    const navigatorWithStandalone = window.navigator as Navigator & { standalone?: boolean };
    return navigatorWithStandalone.standalone === true;
}

export function readInstallDismissed(): boolean {
    return readStore(GLOBAL_STORAGE_KEYS.installDismissed, false, value => (typeof value === 'boolean' ? value : null));
}

export function markInstallDismissed(): void {
    writeStore(GLOBAL_STORAGE_KEYS.installDismissed, true);
}
