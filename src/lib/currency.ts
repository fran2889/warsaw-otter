import type { Currency, ExchangeRate } from '../types';
import { formatPln } from './format';

/**
 * Currency display for Warsaw Otter.
 *
 * All canonical amounts (place `minCost`/`maxCost`, ticket fares, and the
 * zł amounts written into prose copy) are Polish złoty. A single stored
 * exchange rate (zł per €1) converts them at display time — amounts are
 * never duplicated in EUR in the data.
 *
 * The rate is refreshed at most once per calendar day from a keyless,
 * CORS-enabled public API:
 *  1. National Bank of Poland (NBP) Table A EUR mid rate.
 *  2. European Central Bank reference rate via the Frankfurter API.
 * The ECB's own XML feed sends no CORS header, so it cannot be called
 * directly from the browser; both endpoints above are verified to allow it.
 */

const NBP_URL = 'https://api.nbp.pl/api/exchangerates/rates/A/EUR/today/';
const FRANKFURTER_URL = 'https://api.frankfurter.dev/v2/rates?base=EUR&quotes=PLN';
const FETCH_TIMEOUT_MS = 8000;

const MIN_PLAUSIBLE_RATE = 0.5;
const MAX_PLAUSIBLE_RATE = 20;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Bundled fallback used before the first successful refresh (or offline on a
 * first visit). It is the NBP mid rate for 18 Dec 2026 and is replaced by a
 * live fetch as soon as one succeeds.
 */
export const DEFAULT_EXCHANGE_RATE: ExchangeRate = {
    plnPerEur: 4.447,
    date: '2026-12-18',
    source: 'National Bank of Poland',
    fetchedAt: '2026-12-18T11:00:00.000Z',
};

export function isPlausibleRate(value: unknown): value is number {
    return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= MIN_PLAUSIBLE_RATE &&
        value <= MAX_PLAUSIBLE_RATE
    );
}

function safeRate(rate: ExchangeRate | null | undefined): ExchangeRate {
    return rate && isPlausibleRate(rate.plnPerEur) ? rate : DEFAULT_EXCHANGE_RATE;
}

/** Convert a canonical PLN amount to EUR using the stored rate. */
export function convertPlnToEur(amountPln: number, rate: ExchangeRate): number {
    const safeAmount = Number.isFinite(amountPln) ? amountPln : 0;
    return safeAmount / safeRate(rate).plnPerEur;
}

const eurFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
});

const twoDecimals = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/**
 * Format a canonical PLN amount in the chosen display currency.
 * PLN keeps the app's existing style (whole złoty without decimals);
 * pass `alwaysTwoDecimals` for fares quoted to the grosz (e.g. "15.00 zł").
 */
export function formatMoney(
    amountPln: number,
    currency: Currency,
    rate: ExchangeRate = DEFAULT_EXCHANGE_RATE,
    options?: { alwaysTwoDecimals?: boolean }
): string {
    const amount = Number.isFinite(amountPln) ? amountPln : 0;
    if (currency === 'PLN') {
        return options?.alwaysTwoDecimals ? `${twoDecimals.format(amount)} zł` : formatPln(amount);
    }
    return eurFormatter.format(convertPlnToEur(amount, rate));
}

/** Format a PLN min–max cost range in the chosen display currency. */
export function formatCostRange(
    minPln: number,
    maxPln: number,
    currency: Currency = 'PLN',
    rate: ExchangeRate = DEFAULT_EXCHANGE_RATE
): string {
    if (minPln === maxPln) return formatMoney(minPln, currency, rate);
    if (currency === 'PLN') {
        return `${new Intl.NumberFormat('en-US').format(minPln)}–${maxPln} zł`;
    }
    return `${formatMoney(minPln, currency, rate)}–${formatMoney(maxPln, currency, rate)}`;
}

const PLN_AMOUNT_PATTERN = /(\d[\d,]*(?:\.\d+)?(?:\s*(?:–|—|-|\/)\s*\d[\d,]*(?:\.\d+)?)?)\s*zł(?![\p{L}\d])/gu;
const GROUP_SEPARATOR = /(\s*(?:–|—|-|\/)\s*)/;
const NUMBER_TOKEN = /^\d[\d,]*(?:\.\d+)?$/;

function formatEurToken(amountPln: number, rate: ExchangeRate): string {
    return `€${twoDecimals.format(convertPlnToEur(amountPln, rate))}`;
}

/**
 * Convert złoty amounts embedded in prose copy (price notes, tips, badges)
 * to euros when EUR display is selected. Handles single amounts as well as
 * the ranges and pairs used in the copy: "35 zł", "~15–35 zł",
 * "Terrace 30/25 zł", "roughly 1,300–2,830 zł". Text without a numeric zł
 * amount (including the word "złoty" and native € prices) is left alone.
 * In PLN mode the text is returned unchanged.
 */
export function convertMoneyText(text: string, currency: Currency, rate: ExchangeRate = DEFAULT_EXCHANGE_RATE): string {
    if (currency === 'PLN') return text;
    const safe = safeRate(rate);
    return text.replace(PLN_AMOUNT_PATTERN, (_match, group: string) =>
        group
            .split(GROUP_SEPARATOR)
            .map(part =>
                NUMBER_TOKEN.test(part) ? formatEurToken(Number.parseFloat(part.replace(/,/g, '')), safe) : part
            )
            .join('')
    );
}

/** "€1 = 4.4470 zł" */
export function formatExchangeRate(rate: ExchangeRate): string {
    return `€1 = ${safeRate(rate).plnPerEur.toFixed(4)} zł`;
}

function formatRateDate(date: string): string {
    if (!DATE_PATTERN.test(date)) return date;
    const [year, month, day] = date.split('-').map(Number);
    return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
}

/** "€1 = 4.4470 zł · National Bank of Poland, 18 Dec 2026" */
export function formatExchangeRateDescription(rate: ExchangeRate): string {
    const safe = safeRate(rate);
    return `${formatExchangeRate(safe)} · ${safe.source}, ${formatRateDate(safe.date)}`;
}

function localDateKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * A rate is stale once the local calendar day moves past the day it was
 * fetched. Publishers only update on business days, so a Friday rate
 * legitimately serves the weekend; the daily check simply re-asks.
 */
export function isExchangeRateStale(rate: ExchangeRate | null | undefined, now: Date = new Date()): boolean {
    if (!rate || !isPlausibleRate(rate.plnPerEur)) return true;
    const fetched = new Date(rate.fetchedAt);
    if (Number.isNaN(fetched.getTime())) return true;
    return localDateKey(fetched) !== localDateKey(now);
}

export function sanitizeCurrencyPref(value: unknown): Currency | null {
    return value === 'EUR' || value === 'PLN' ? value : null;
}

export function sanitizeExchangeRate(value: unknown): ExchangeRate | null {
    if (typeof value !== 'object' || value === null) return null;
    const candidate = value as Partial<ExchangeRate>;
    if (!isPlausibleRate(candidate.plnPerEur)) return null;
    if (typeof candidate.date !== 'string' || !DATE_PATTERN.test(candidate.date)) return null;
    if (typeof candidate.source !== 'string' || candidate.source.trim() === '') return null;
    if (typeof candidate.fetchedAt !== 'string') return null;
    if (Number.isNaN(new Date(candidate.fetchedAt).getTime())) return null;
    return {
        plnPerEur: candidate.plnPerEur,
        date: candidate.date,
        source: candidate.source.trim().slice(0, 80),
        fetchedAt: candidate.fetchedAt,
    };
}

type FetchLike = (
    input: string,
    init?: RequestInit
) => Promise<{
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
}>;

async function fetchJson(url: string, fetchImpl: FetchLike): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
        const response = await fetchImpl(url, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Exchange-rate lookup failed (${response.status})`);
        return await response.json();
    } finally {
        clearTimeout(timer);
    }
}

function parseNbp(payload: unknown): ExchangeRate | null {
    if (typeof payload !== 'object' || payload === null) return null;
    const rates = (payload as { rates?: unknown }).rates;
    if (!Array.isArray(rates) || rates.length === 0) return null;
    const first = rates[0] as { mid?: unknown; effectiveDate?: unknown } | undefined;
    if (!isPlausibleRate(first?.mid)) return null;
    if (typeof first.effectiveDate !== 'string' || !DATE_PATTERN.test(first.effectiveDate)) {
        return null;
    }
    return {
        plnPerEur: first.mid,
        date: first.effectiveDate,
        source: 'National Bank of Poland',
        fetchedAt: new Date().toISOString(),
    };
}

function parseFrankfurter(payload: unknown): ExchangeRate | null {
    // v2 shape: [{ date, base: "EUR", quote: "PLN", rate }]
    const entry = Array.isArray(payload) ? payload[0] : payload;
    if (typeof entry !== 'object' || entry === null) return null;
    const candidate = entry as {
        date?: unknown;
        rate?: unknown;
        quote?: unknown;
        // v1 shape: { date, base, rates: { PLN } }
        rates?: { PLN?: unknown };
    };
    const rate = isPlausibleRate(candidate.rate)
        ? candidate.rate
        : isPlausibleRate(candidate.rates?.PLN)
          ? candidate.rates.PLN
          : null;
    if (rate === null) return null;
    if (candidate.quote !== undefined && candidate.quote !== 'PLN') return null;
    if (typeof candidate.date !== 'string' || !DATE_PATTERN.test(candidate.date)) return null;
    return {
        plnPerEur: rate,
        date: candidate.date,
        source: 'European Central Bank via Frankfurter',
        fetchedAt: new Date().toISOString(),
    };
}

/**
 * Fetch the latest EUR→PLN rate. Tries the National Bank of Poland first,
 * then the ECB rate via Frankfurter. Returns null when every source fails
 * (offline or blocked) so callers can keep the last stored rate.
 */
export async function fetchLatestExchangeRate(
    // Arrow wrapper keeps the global `fetch` bound to `window` in browsers.
    fetchImpl: FetchLike = async (input, init) => fetch(input, init)
): Promise<ExchangeRate | null> {
    try {
        const rate = parseNbp(await fetchJson(NBP_URL, fetchImpl));
        if (rate) return rate;
    } catch {
        // Fall through to the next source.
    }
    try {
        return parseFrankfurter(await fetchJson(FRANKFURTER_URL, fetchImpl));
    } catch {
        return null;
    }
}
