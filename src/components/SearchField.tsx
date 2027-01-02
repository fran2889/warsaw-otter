/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { Search, X } from 'lucide-react';
import type { ReactNode } from 'react';

interface SearchFieldProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
    ariaLabel: string;
    clearLabel: string;
}

export function SearchField({ id, value, onChange, ariaLabel, clearLabel }: SearchFieldProps): ReactNode {
    return (
        <div className="search-field">
            <Search size={18} aria-hidden="true" />
            <input
                id={id}
                type="search"
                value={value}
                onChange={event => onChange(event.target.value)}
                placeholder="Search places, food, free days…"
                aria-label={ariaLabel}
                autoComplete="off"
            />
            {value ? (
                <button
                    type="button"
                    className="search-field__clear"
                    onClick={() => onChange('')}
                    aria-label={clearLabel}
                >
                    <X size={15} aria-hidden="true" />
                </button>
            ) : null}
        </div>
    );
}
