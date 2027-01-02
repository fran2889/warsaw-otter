/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';

import { readStore, writeStore } from '../lib/storage';

/**
 * useState backed by localStorage. The validator runs on read so old or corrupted
 * data can never break the app; changes are written back automatically.
 */
export function usePersistentState<T>(
    key: string,
    fallback: T,
    validate: (value: unknown) => T | null
): readonly [T, Dispatch<SetStateAction<T>>] {
    const [value, setValue] = useState<T>(() => readStore(key, fallback, validate));

    useEffect(() => {
        writeStore(key, value);
    }, [key, value]);

    return [value, setValue] as const;
}
