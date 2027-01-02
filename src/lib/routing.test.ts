/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { describe, expect, it } from 'vitest';

import { DEFAULT_CITY_ID } from '../cities/registry';
import { formatRoute, formatShareRoute, isShareRoute, parseRoute } from './routing';
import { isTabId } from './tabs';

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

    it('parses a share route with its payload and keeps unknown city ids for an error page', () => {
        expect(parseRoute('#/warsaw/share/abc_DEF-123')).toEqual({
            cityId: 'warsaw',
            sharePayload: 'abc_DEF-123',
        });
        expect(parseRoute('#/warsaw/share')).toEqual({ cityId: 'warsaw', sharePayload: '' });
        expect(parseRoute('#/atlantis/share/abc')).toEqual({ cityId: 'atlantis', sharePayload: 'abc' });
        expect(isShareRoute(parseRoute('#/warsaw/plan'))).toBe(false);
        expect(isShareRoute(parseRoute('#/warsaw/share/abc'))).toBe(true);
    });

    it('formats a canonical city/tab hash and share route', () => {
        expect(formatRoute('warsaw', 'essentials')).toBe('#/warsaw/essentials');
        expect(formatShareRoute('warsaw', 'abc_DEF-123')).toBe('#/warsaw/share/abc_DEF-123');
    });

    it('recognizes only known tab ids', () => {
        expect(isTabId('map')).toBe(true);
        expect(isTabId('explore')).toBe(true);
        expect(isTabId('nope')).toBe(false);
    });
});
