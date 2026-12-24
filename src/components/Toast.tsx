import { X } from 'lucide-react';
import { useEffect } from 'react';

import type { ToastMessage } from '../types';

interface ToastProps {
    toast: ToastMessage | null;
    onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
    useEffect(() => {
        if (!toast || toast.persistent) return undefined;
        const duration = toast.durationMs ?? (toast.action ? 7000 : 4200);
        const timer = window.setTimeout(onDismiss, duration);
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
