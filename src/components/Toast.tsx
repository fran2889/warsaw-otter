import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { ToastMessage } from '../types';

interface ToastProps {
    toast: ToastMessage | null;
    onDismiss: () => void;
}

const DEFAULT_DURATION_MS = 4200;
const ACTION_DURATION_MS = 10_000;

function toastDuration(toast: ToastMessage, actionCount: number): number {
    if (toast.durationMs !== undefined) return toast.durationMs;
    return actionCount > 0 ? ACTION_DURATION_MS : DEFAULT_DURATION_MS;
}

export function Toast({ toast, onDismiss }: ToastProps) {
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const paused = hovered || focused;
    const remainingRef = useRef(0);

    const actions = toast ? (toast.actions ?? (toast.action ? [toast.action] : [])) : [];
    const duration = toast ? toastDuration(toast, actions.length) : 0;
    const toastId = toast?.id ?? null;

    useEffect(() => {
        if (toastId === null) return;
        remainingRef.current = duration;
        setHovered(false);
        setFocused(false);
    }, [toastId, duration]);

    useEffect(() => {
        if (!toast || toast.persistent || paused) return undefined;
        if (remainingRef.current <= 0) remainingRef.current = duration;
        const wait = remainingRef.current;
        const startedAt = Date.now();
        const timer = window.setTimeout(onDismiss, wait);
        return () => {
            window.clearTimeout(timer);
            remainingRef.current = Math.max(0, wait - (Date.now() - startedAt));
        };
    }, [toast, duration, paused, onDismiss]);

    if (!toast) return null;

    return (
        <div
            className="toast"
            role="status"
            aria-live="polite"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)}
            onBlur={event => {
                const nextTarget = event.relatedTarget;
                if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                    setFocused(false);
                }
            }}
        >
            <span className="toast__text">{toast.text}</span>
            {actions.map((action, index) => (
                <button
                    key={`${action.label}-${index}`}
                    type="button"
                    className="toast__action"
                    onClick={() => {
                        action.onClick();
                        onDismiss();
                    }}
                >
                    {action.label}
                </button>
            ))}
            <button type="button" className="toast__close" onClick={onDismiss} aria-label="Dismiss notification">
                <X size={16} aria-hidden="true" />
            </button>
        </div>
    );
}
