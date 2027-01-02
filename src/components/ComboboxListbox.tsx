/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { ReactNode } from 'react';

interface ComboboxListboxProps<T> {
    id: string;
    label: string;
    className: string;
    optionClassName: string;
    options: readonly T[];
    activeIndex: number;
    getOptionId: (option: T, index: number) => string;
    getOptionKey: (option: T, index: number) => string;
    onActiveIndexChange: (index: number) => void;
    onSelect: (option: T) => void;
    renderOption: (option: T) => ReactNode;
}

/** Shared listbox markup with option ARIA state and pointer selection behaviour. */
export function ComboboxListbox<T>({
    id,
    label,
    className,
    optionClassName,
    options,
    activeIndex,
    getOptionId,
    getOptionKey,
    onActiveIndexChange,
    onSelect,
    renderOption,
}: ComboboxListboxProps<T>): ReactNode {
    return (
        <ul id={id} className={className} role="listbox" aria-label={label}>
            {options.map((option, index) => {
                const active = index === activeIndex;
                return (
                    <li
                        key={getOptionKey(option, index)}
                        id={getOptionId(option, index)}
                        role="option"
                        aria-selected={active}
                        className={`${optionClassName}${active ? ' is-active' : ''}`}
                        onMouseDown={event => event.preventDefault()}
                        onMouseEnter={() => onActiveIndexChange(index)}
                        onClick={() => onSelect(option)}
                    >
                        {renderOption(option)}
                    </li>
                );
            })}
        </ul>
    );
}
