import { type ReactNode, useEffect, useRef } from 'react';

interface ModalProps {
    open: boolean;
    onClose: () => void;
    labelledBy: string;
    children: ReactNode;
    size?: 'default' | 'wide';
}

/**
 * Accessible native <dialog> modal: focus trapping, Esc-to-close and inert background
 * come from the platform. Clicking the backdrop or pressing Escape calls onClose.
 */
export function Modal({ open, onClose, labelledBy, children, size = 'default' }: ModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || !open) return undefined;

        if (!dialog.open) dialog.showModal();
        document.body.classList.add('modal-open');

        // Cleanup runs both when `open` flips to false and when a conditionally rendered
        // dialog unmounts. Close the native dialog and always release the scroll lock.
        return () => {
            if (dialog.open) dialog.close();
            document.body.classList.remove('modal-open');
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
