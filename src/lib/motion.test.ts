import { afterEach, describe, expect, it, vi } from 'vitest';

import { prefersReducedMotion } from './motion';

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('prefersReducedMotion', () => {
    it('returns false when there is no browser media query API', () => {
        expect(prefersReducedMotion()).toBe(false);
        vi.stubGlobal('window', {});
        expect(prefersReducedMotion()).toBe(false);
    });

    it('mirrors the prefers-reduced-motion media query', () => {
        const matchMedia = vi.fn(() => ({ matches: true }));
        vi.stubGlobal('window', { matchMedia });
        expect(prefersReducedMotion()).toBe(true);
        expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');

        vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
        expect(prefersReducedMotion()).toBe(false);
    });
});
