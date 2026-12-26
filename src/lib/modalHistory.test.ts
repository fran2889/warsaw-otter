import { describe, expect, it } from 'vitest';

import { getModalStateId, withModalStateId } from './modalHistory';

describe('modal history state', () => {
    it('reads numeric dialog ids and ignores other state shapes', () => {
        expect(getModalStateId({ __otterModalId: 3 })).toBe(3);
        expect(getModalStateId(null)).toBeNull();
        expect(getModalStateId(undefined)).toBeNull();
        expect(getModalStateId('3')).toBeNull();
        expect(getModalStateId({})).toBeNull();
        expect(getModalStateId({ __otterModalId: '3' })).toBeNull();
    });

    it('adds a dialog id while preserving existing history state fields', () => {
        expect(withModalStateId({ scroll: 120 }, 4)).toEqual({ scroll: 120, __otterModalId: 4 });
        expect(withModalStateId(null, 5)).toEqual({ __otterModalId: 5 });
        expect(withModalStateId('ignored', 6)).toEqual({ __otterModalId: 6 });
    });
});
