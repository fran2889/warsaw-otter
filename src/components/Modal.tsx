import { type ReactNode, useEffect, useRef } from 'react';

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

let nextModalId = 1;
const modalHistoryStack: ModalHistoryEntry[] = [];
let modalHistoryListening = false;
let openModalCount = 0;

function currentModalStateId(): number | null {
    const state = window.history.state as { __otterModalId?: unknown } | null;
    return typeof state?.__otterModalId === 'number' ? state.__otterModalId : null;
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

/**
 * Accessible native <dialog> modal: focus trapping, Esc-to-close and inert background
 * come from the platform. Clicking the backdrop or pressing Escape calls onClose.
 * Each open dialog also owns a history entry so browser/device Back closes it
 * instead of navigating the page underneath, and focus returns to its trigger.
 */
export function Modal({ open, onClose, labelledBy, children, size = 'default' }: ModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || !open) return undefined;

        const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (!dialog.open) dialog.showModal();
        openModalCount += 1;
        document.body.classList.add('modal-open');

        listenForModalHistory();
        const id = nextModalId;
        nextModalId += 1;
        window.history.pushState({ ...window.history.state, __otterModalId: id }, '');
        modalHistoryStack.push({ id, onClose: () => onCloseRef.current() });

        // Cleanup runs both when `open` flips to false and when a conditionally rendered
        // dialog unmounts. Close the native dialog and release the scroll lock.
        return () => {
            const stackIndex = modalHistoryStack.findIndex(entry => entry.id === id);
            if (stackIndex !== -1) modalHistoryStack.splice(stackIndex, 1);
            // Closing from UI/Escape also removes this dialog's history entry. When the
            // entry was already popped by Back, the stack entry is gone, so don't go back again.
            if (stackIndex !== -1 && currentModalStateId() === id) window.history.back();

            if (dialog.open) dialog.close();
            openModalCount = Math.max(0, openModalCount - 1);
            if (openModalCount === 0) document.body.classList.remove('modal-open');

            if (previouslyFocused && previouslyFocused.isConnected && !dialog.contains(previouslyFocused)) {
                previouslyFocused.focus({ preventScroll: true });
            }
        };
    }, [open]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return undefined;

        const handleCancel = (event: Event) => {
            event.preventDefault();
            onCloseRef.current();
        };
        dialog.addEventListener('cancel', handleCancel);
        return () => dialog.removeEventListener('cancel', handleCancel);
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
