import { describe, expect, it, vi } from 'vitest';

import type { ExchangeRate } from '../types';
import {
    convertMoneyText,
    convertPlnToEur,
    fetchLatestExchangeRate,
    formatCostRange,
    formatExchangeRateDescription,
    formatMoney,
    isExchangeRateStale,
    sanitizeCurrencyPref,
    sanitizeExchangeRate,
} from './currency';

const RATE: ExchangeRate = {
    plnPerEur: 4.447,
    date: '2026-12-18',
    source: 'National Bank of Poland',
    fetchedAt: '2026-12-18T11:00:00.000Z',
};

describe('money formatting', () => {
    it('keeps the existing PLN style', () => {
        expect(formatMoney(30, 'PLN', RATE)).toBe('30 zł');
        expect(formatMoney(4.4, 'PLN', RATE)).toBe('4.40 zł');
        expect(formatCostRange(85, 274, 'PLN', RATE)).toBe('85–274 zł');
        expect(formatCostRange(30, 30, 'PLN', RATE)).toBe('30 zł');
    });

    it('formats fares to the grosz when asked', () => {
        expect(formatMoney(15, 'PLN', RATE, { alwaysTwoDecimals: true })).toBe('15.00 zł');
        expect(formatMoney(4.4, 'PLN', RATE, { alwaysTwoDecimals: true })).toBe('4.40 zł');
    });

    it('converts PLN amounts to euros with the stored rate', () => {
        expect(convertPlnToEur(44.47, RATE)).toBeCloseTo(10, 5);
        expect(formatMoney(44.47, 'EUR', RATE)).toBe('€10.00');
        expect(formatMoney(0, 'EUR', RATE)).toBe('€0.00');
        expect(formatCostRange(85, 274, 'EUR', RATE)).toBe('€19.11–€61.61');
        expect(formatCostRange(30, 30, 'EUR', RATE)).toBe('€6.75');
    });

    it('describes the rate with its source and effective date', () => {
        expect(formatExchangeRateDescription(RATE)).toBe('€1 = 4.4470 zł · National Bank of Poland, 18 Dec 2026');
    });
});

describe('convertMoneyText', () => {
    it('returns prose unchanged in PLN mode', () => {
        const text = 'Royal Route 60 zł regular / 45 zł reduced.';
        expect(convertMoneyText(text, 'PLN', RATE)).toBe(text);
    });

    it('converts single amounts and suffixed pairs', () => {
        expect(convertMoneyText('about 50 zł is a baseline tip', 'EUR', RATE)).toBe('about €11.24 is a baseline tip');
        expect(convertMoneyText('60 zł regular / 45 zł reduced', 'EUR', RATE)).toBe('€13.49 regular / €10.12 reduced');
    });

    it('converts ranges and pairs that carry one zł suffix', () => {
        expect(convertMoneyText('~15–35 zł', 'EUR', RATE)).toBe('~€3.37–€7.87');
        expect(convertMoneyText('Terrace 30/25 zł', 'EUR', RATE)).toBe('Terrace €6.75/€5.62');
        expect(convertMoneyText('roughly 1,300–2,830 zł per person', 'EUR', RATE)).toBe(
            'roughly €292.33–€636.38 per person'
        );
        expect(convertMoneyText('cost 100–250 zł depending on the district', 'EUR', RATE)).toBe(
            'cost €22.49–€56.22 depending on the district'
        );
    });

    it('leaves native euro prices and the word złoty untouched', () => {
        expect(convertMoneyText('Ticketed · from €300', 'EUR', RATE)).toBe('Ticketed · from €300');
        expect(convertMoneyText('Silver €300, Gold €430', 'EUR', RATE)).toBe('Silver €300, Gold €430');
        expect(convertMoneyText('typically a few dozen złoty', 'EUR', RATE)).toBe('typically a few dozen złoty');
        expect(convertMoneyText('Free Wed', 'EUR', RATE)).toBe('Free Wed');
    });
});

describe('sanitising persisted currency state', () => {
    it('accepts only PLN/EUR preferences', () => {
        expect(sanitizeCurrencyPref('EUR')).toBe('EUR');
        expect(sanitizeCurrencyPref('PLN')).toBe('PLN');
        expect(sanitizeCurrencyPref('USD')).toBeNull();
        expect(sanitizeCurrencyPref(42)).toBeNull();
        expect(sanitizeCurrencyPref(null)).toBeNull();
    });

    it('accepts a well-formed stored rate and rejects corrupt data', () => {
        expect(sanitizeExchangeRate({ ...RATE })).toEqual(RATE);
        expect(sanitizeExchangeRate({ ...RATE, plnPerEur: '4.447' })).toBeNull();
        expect(sanitizeExchangeRate({ ...RATE, plnPerEur: 0 })).toBeNull();
        expect(sanitizeExchangeRate({ ...RATE, plnPerEur: 999 })).toBeNull();
        expect(sanitizeExchangeRate({ ...RATE, date: '18/12/2026' })).toBeNull();
        expect(sanitizeExchangeRate({ ...RATE, source: '' })).toBeNull();
        expect(sanitizeExchangeRate({ ...RATE, fetchedAt: 'not a date' })).toBeNull();
        expect(sanitizeExchangeRate(null)).toBeNull();
    });
});

describe('daily refresh staleness', () => {
    const fetchedToday = { ...RATE, fetchedAt: '2026-12-18T08:00:00.000Z' };

    it('treats a rate fetched earlier today as fresh', () => {
        expect(isExchangeRateStale(fetchedToday, new Date(2026, 11, 18, 20, 0))).toBe(false);
    });

    it('treats a rate fetched on an earlier day as stale', () => {
        expect(isExchangeRateStale(fetchedToday, new Date(2026, 11, 19, 9, 0))).toBe(true);
    });

    it('treats missing or undated rates as stale', () => {
        expect(isExchangeRateStale(null, new Date(2026, 11, 18))).toBe(true);
        expect(isExchangeRateStale(undefined, new Date(2026, 11, 18))).toBe(true);
        expect(isExchangeRateStale({ ...RATE, fetchedAt: 'junk' }, new Date(2026, 11, 18, 20, 0))).toBe(true);
    });
});

describe('fetchLatestExchangeRate', () => {
    const nbpPayload = {
        table: 'A',
        currency: 'euro',
        code: 'EUR',
        rates: [{ no: '246/A/NBP/2026', effectiveDate: '2026-12-18', mid: 4.447 }],
    };
    const frankfurterPayload = [{ date: '2026-12-18', base: 'EUR', quote: 'PLN', rate: 4.4565 }];

    function mockFetch(handler: (url: string) => unknown) {
        return vi.fn(async (url: string) => {
            const value = handler(url);
            if (value instanceof Error) throw value;
            return { ok: true, status: 200, json: async () => value };
        });
    }

    it('parses the NBP mid rate', async () => {
        const fetchImpl = mockFetch(url => {
            expect(url).toContain('api.nbp.pl');
            return nbpPayload;
        });
        const rate = await fetchLatestExchangeRate(fetchImpl as never);
        expect(rate?.plnPerEur).toBe(4.447);
        expect(rate?.date).toBe('2026-12-18');
        expect(rate?.source).toBe('National Bank of Poland');
        expect(Number.isNaN(new Date(rate?.fetchedAt ?? '').getTime())).toBe(false);
    });

    it('falls back to the ECB rate via Frankfurter when NBP fails', async () => {
        const fetchImpl = mockFetch(url => (url.includes('frankfurter') ? frankfurterPayload : new Error('offline')));
        const rate = await fetchLatestExchangeRate(fetchImpl as never);
        expect(rate?.plnPerEur).toBe(4.4565);
        expect(rate?.source).toBe('European Central Bank via Frankfurter');
    });

    it('returns null when every source fails', async () => {
        const fetchImpl = mockFetch(() => new Error('offline'));
        expect(await fetchLatestExchangeRate(fetchImpl as never)).toBeNull();
    });

    it('rejects implausible rates from a source', async () => {
        const fetchImpl = mockFetch(url =>
            url.includes('frankfurter') ? frankfurterPayload : { rates: [{ effectiveDate: '2026-12-18', mid: 0 }] }
        );
        const rate = await fetchLatestExchangeRate(fetchImpl as never);
        expect(rate?.plnPerEur).toBe(4.4565);
    });
});
