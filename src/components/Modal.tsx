/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { type ReactNode, useEffect, useRef } from 'react';

import { getModalStateId, withModalStateId } from '../lib/modalHistory';

interface ModalProps {
    open: boolean;
    onClose: () => void;
    labelledBy: string;
    children: ReactNode;
    size?: 'default' | 'wide';
}

interface ModalHistoryEntry {
    id: number;
    onClose: () => void;
}

interface ActiveModalEntry {
    id: number;
    previouslyFocused: HTMLElement | null;
    generation: number;
}

let nextModalId = 1;
const modalHistoryStack: ModalHistoryEntry[] = [];
let modalHistoryListening = false;
let openModalCount = 0;
let pendingHistoryBackSteps = 0;
let historyBackQueued = false;

function currentModalStateId(): number | null {
    return getModalStateId(window.history.state);
}

function handlePopState(): void {
    const currentId = currentModalStateId();
    const top = modalHistoryStack[modalHistoryStack.length - 1];
    if (!top || top.id === currentId) return;

    const targetIndex = modalHistoryStack.findIndex(entry => entry.id === currentId);
    if (targetIndex === -1 && currentId !== null) {
        // Moving forward into a stale dialog entry (its dialog already closed):
        // return to the active entry instead of closing the dialog underneath.
        window.history.back();
        return;
    }

    // Close the topmost dialog(s) whose history entry was left behind.
    const closeFrom = targetIndex === -1 ? 0 : targetIndex + 1;
    for (let index = modalHistoryStack.length - 1; index >= closeFrom; index -= 1) {
        const entry = modalHistoryStack[index];
        if (!entry) continue;
        modalHistoryStack.splice(index, 1);
        entry.onClose();
    }
}

function listenForModalHistory(): void {
    if (modalHistoryListening) return;
    window.addEventListener('popstate', handlePopState);
    modalHistoryListening = true;
}

function queueModalHistoryBack(): void {
    if (historyBackQueued) return;
    historyBackQueued = true;
    queueMicrotask(() => {
        historyBackQueued = false;
        const steps = pendingHistoryBackSteps;
        pendingHistoryBackSteps = 0;
        const currentId = currentModalStateId();
        if (steps === 0 || currentId === null) return;
        if (modalHistoryStack.some(entry => entry.id === currentId)) return;
        // Several dialogs can close in one commit (e.g. saving a nested schedule);
        // pop all of their entries together so no stale duplicate remains.
        window.history.go(-steps);
    });
}

/**
 * Accessible native <dialog> modal: focus trapping, Esc-to-close and inert background
 * come from the platform. Clicking the backdrop or pressing Escape calls onClose.
 * Each open dialog also owns a history entry so browser/device Back closes it
 * instead of navigating the page underneath, and focus returns to its trigger.
 */
export function Modal({ open, onClose, labelledBy, children, size = 'default' }: ModalProps): ReactNode {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const onCloseRef = useRef(onClose);
    const activeEntryRef = useRef<ActiveModalEntry | null>(null);
    onCloseRef.current = onClose;

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || !open) return undefined;

        let entry = activeEntryRef.current;
        if (entry) {
            // StrictMode replays effects on mount; reuse the registered dialog entry.
            entry.generation += 1;
        } else {
            const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            if (!dialog.open) dialog.showModal();
            openModalCount += 1;
            document.body.classList.add('modal-open');

            listenForModalHistory();
            const id = nextModalId;
            nextModalId += 1;
            window.history.pushState(withModalStateId(window.history.state, id), '');
            modalHistoryStack.push({ id, onClose: () => onCloseRef.current() });
            entry = { id, previouslyFocused, generation: 0 };
            activeEntryRef.current = entry;
        }

        const generation = entry.generation;

        // Cleanup runs both when `open` flips to false and when a conditionally rendered
        // dialog unmounts. Wait a microtask so StrictMode's immediate effect replay can
        // reuse this entry instead of popping the replayed dialog's history entry.
        return (): void => {
            const active = activeEntryRef.current;
            if (active?.generation !== generation) return;
            queueMicrotask(() => {
                if (activeEntryRef.current !== active || active.generation !== generation) return;
                activeEntryRef.current = null;

                const stackIndex = modalHistoryStack.findIndex(item => item.id === active.id);
                if (stackIndex !== -1) {
                    // Closing from UI/Escape also removes this dialog's history entry. When the
                    // entry was already popped by Back, the stack entry is gone, so don't go back again.
                    modalHistoryStack.splice(stackIndex, 1);
                    pendingHistoryBackSteps += 1;
                    queueModalHistoryBack();
                }

                if (dialog.open) dialog.close();
                openModalCount = Math.max(0, openModalCount - 1);
                if (openModalCount === 0) document.body.classList.remove('modal-open');

                const previouslyFocused = active.previouslyFocused;
                if (previouslyFocused?.isConnected && !dialog.contains(previouslyFocused)) {
                    previouslyFocused.focus({ preventScroll: true });
                }
            });
        };
    }, [open]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return undefined;

        const handleCancel = (event: Event): void => {
            event.preventDefault();
            onCloseRef.current();
        };
        dialog.addEventListener('cancel', handleCancel);
        return (): void => dialog.removeEventListener('cancel', handleCancel);
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className={`modal${size === 'wide' ? ' modal--wide' : ''}`}
            aria-labelledby={labelledBy}
            onClick={event => {
                if (event.target === dialogRef.current) onCloseRef.current();
            }}
        >
            <div className="modal__panel">{children}</div>
        </dialog>
    );
}
