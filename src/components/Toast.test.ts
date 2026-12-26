import { describe, expect, it } from 'vitest';

import { toastDurationMs } from './Toast';

describe('toastDurationMs', () => {
    it('uses the default duration for plain text toasts', () => {
        expect(toastDurationMs({})).toBe(4200);
    });

    it('gives action toasts more time', () => {
        expect(toastDurationMs({ action: { label: 'Undo', onClick: () => undefined } })).toBe(7000);
    });

    it('honours an explicit duration override', () => {
        expect(toastDurationMs({ durationMs: 2500 })).toBe(2500);
        expect(toastDurationMs({ durationMs: 2500, action: { label: 'Reload', onClick: () => undefined } })).toBe(2500);
    });
});
