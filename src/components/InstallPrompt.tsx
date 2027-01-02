/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { Download, Share, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { useInstallPrompt } from '../hooks/useInstallPrompt';

/** Dismissible footer card that installs the PWA or explains the iOS Share menu path. */
export function InstallPrompt(): ReactNode {
    const { mode, promptInstall, dismiss } = useInstallPrompt();
    if (!mode) return null;

    return (
        <aside className="install-card" aria-label="Install this guide">
            <span className="install-card__icon" aria-hidden="true">
                {mode === 'ios' ? <Share size={17} /> : <Download size={17} />}
            </span>
            <div className="install-card__text">
                <strong>{mode === 'ios' ? 'Add to Home Screen' : 'Install Travel Otter'}</strong>
                <span>
                    {mode === 'ios'
                        ? 'Open the Share menu and choose Add to Home Screen to keep the guide and your plan offline.'
                        : 'Keep the guide and your plan one tap away, even without a signal.'}
                </span>
            </div>
            {mode === 'prompt' ? (
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => void promptInstall()}>
                    Install app
                </button>
            ) : null}
            <button
                type="button"
                className="icon-btn icon-btn--sm install-card__dismiss"
                aria-label="Dismiss install prompt"
                onClick={dismiss}
            >
                <X size={16} aria-hidden="true" />
            </button>
        </aside>
    );
}
