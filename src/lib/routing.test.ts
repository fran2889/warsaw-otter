import { describe, expect, it } from 'vitest';

import { DEFAULT_CITY_ID } from '../cities/registry';
import { formatRoute, parseRoute } from './routing';

describe('app route parsing', () => {
    it('parses city and tab from the hash', () => {
        expect(parseRoute('#/warsaw/plan')).toEqual({ cityId: 'warsaw', tab: 'plan' });
        expect(parseRoute('#/warsaw/map')).toEqual({ cityId: 'warsaw', tab: 'map' });
    });

    it('falls back to the default city and explore for missing or unknown parts', () => {
        expect(parseRoute('')).toEqual({ cityId: DEFAULT_CITY_ID, tab: 'explore' });
        expect(parseRoute('#')).toEqual({ cityId: DEFAULT_CITY_ID, tab: 'explore' });
        expect(parseRoute('#/plan')).toEqual({ cityId: DEFAULT_CITY_ID, tab: 'explore' });
        expect(parseRoute('#/atlantis/plan')).toEqual({ cityId: DEFAULT_CITY_ID, tab: 'explore' });
        expect(parseRoute('#/warsaw/nope')).toEqual({ cityId: 'warsaw', tab: 'explore' });
    });

    it('formats a canonical city/tab hash', () => {
        expect(formatRoute('warsaw', 'essentials')).toBe('#/warsaw/essentials');
    });
});
