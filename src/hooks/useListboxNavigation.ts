/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { type Dispatch, type KeyboardEvent, type SetStateAction, useCallback } from 'react';

interface UseListboxNavigationOptions<T> {
    items: readonly T[];
    isOpen: boolean;
    activeIndex: number;
    setOpen: Dispatch<SetStateAction<boolean>>;
    setActiveIndex: Dispatch<SetStateAction<number>>;
    onSelect: (item: T) => void;
    /** Resolve options on arrow keys when the list cannot open from the current items. */
    resolveArrowItems?: () => readonly T[] | null;
}

function handleEscape(
    event: KeyboardEvent<HTMLInputElement>,
    isOpen: boolean,
    setOpen: Dispatch<SetStateAction<boolean>>
): void {
    if (!isOpen) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
}

function resolveNavigationItems<T>(
    items: readonly T[],
    resolveArrowItems: (() => readonly T[] | null) | undefined
): readonly T[] | null {
    if (resolveArrowItems) return resolveArrowItems();
    return items.length > 0 ? items : null;
}

interface ArrowKeyContext<T> {
    event: KeyboardEvent<HTMLInputElement>;
    items: readonly T[];
    isOpen: boolean;
    setOpen: Dispatch<SetStateAction<boolean>>;
    setActiveIndex: Dispatch<SetStateAction<number>>;
    available: readonly T[] | null;
}

function handleArrow<T>({ event, items, isOpen, setOpen, setActiveIndex, available }: ArrowKeyContext<T>): void {
    if (!available || available.length === 0) return;
    event.preventDefault();
    if (!isOpen || items.length === 0) {
        setOpen(true);
        setActiveIndex(event.key === 'ArrowDown' ? 0 : available.length - 1);
        return;
    }
    setActiveIndex(previous => {
        const current = previous < 0 ? 0 : previous;
        return event.key === 'ArrowDown' ? (current + 1) % items.length : (current - 1 + items.length) % items.length;
    });
}

function handleHomeEnd<T>(
    event: KeyboardEvent<HTMLInputElement>,
    items: readonly T[],
    setOpen: Dispatch<SetStateAction<boolean>>,
    setActiveIndex: Dispatch<SetStateAction<number>>
): void {
    if (items.length === 0) return;
    event.preventDefault();
    setOpen(true);
    setActiveIndex(event.key === 'Home' ? 0 : items.length - 1);
}

interface EnterKeyContext<T> {
    event: KeyboardEvent<HTMLInputElement>;
    items: readonly T[];
    isOpen: boolean;
    activeIndex: number;
    onSelect: (item: T) => void;
}

function handleEnter<T>({ event, items, isOpen, activeIndex, onSelect }: EnterKeyContext<T>): void {
    if (!isOpen) return;
    const activeItem = items[activeIndex];
    if (activeItem === undefined) return;
    event.preventDefault();
    onSelect(activeItem);
}

/** Shared combobox/listbox keyboard behaviour: arrows, Home/End, Enter, Escape and Tab. */
export function useListboxNavigation<T>({
    items,
    isOpen,
    activeIndex,
    setOpen,
    setActiveIndex,
    onSelect,
    resolveArrowItems,
}: UseListboxNavigationOptions<T>): (event: KeyboardEvent<HTMLInputElement>) => void {
    return useCallback(
        (event: KeyboardEvent<HTMLInputElement>) => {
            switch (event.key) {
                case 'Escape':
                    handleEscape(event, isOpen, setOpen);
                    break;
                case 'ArrowDown':
                case 'ArrowUp': {
                    const available = resolveNavigationItems(items, resolveArrowItems);
                    handleArrow({ event, items, isOpen, setOpen, setActiveIndex, available });
                    break;
                }
                case 'Home':
                case 'End':
                    handleHomeEnd(event, items, setOpen, setActiveIndex);
                    break;
                case 'Enter':
                    handleEnter({ event, items, isOpen, activeIndex, onSelect });
                    break;
                case 'Tab':
                    setOpen(false);
                    break;
            }
        },
        [activeIndex, isOpen, items, onSelect, resolveArrowItems, setActiveIndex, setOpen]
    );
}
