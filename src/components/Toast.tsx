import { X } from 'lucide-react';
import { useEffect } from 'react';

import type { ToastMessage } from '../types';

interface ToastProps {
    toast: ToastMessage | null;
    onDismiss: () => void;
}

export function toastDurationMs(toast: Pick<ToastMessage, 'action' | 'durationMs'>): number {
    return toast.durationMs ?? (toast.action ? 7000 : 4200);
}

export function Toast({ toast, onDismiss }: ToastProps) {
    useEffect(() => {
        if (!toast || toast.persistent) return undefined;
        const timer = window.setTimeout(onDismiss, toastDurationMs(toast));
        return () => window.clearTimeout(timer);
    }, [toast, onDismiss]);

    if (!toast) return null;

    return (
        <div className="toast" role="status" aria-live="polite">
            <span className="toast__text">{toast.text}</span>
            {toast.action ? (
                <button
                    type="button"
                    className="toast__action"
                    onClick={() => {
                        toast.action?.onClick();
                        onDismiss();
                    }}
                >
                    {toast.action.label}
                </button>
            ) : null}
            <button type="button" className="toast__close" onClick={onDismiss} aria-label="Dismiss notification">
                <X size={16} aria-hidden="true" />
            </button>
        </div>
    );
}
