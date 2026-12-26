import type { Hotel } from '../types';

export interface CityStorageKeys {
    favourites: string;
    schedule: string;
    hotel: string;
    flights: string;
    tripDates: string;
    setupDismissed: string;
}

/** Per-city storage namespace so favourites, plans and trip details never collide across cities. */
export function cityStorageKeys(cityId: string): CityStorageKeys {
    const prefix = `warsaw-otter:v1:${cityId}`;
    return {
        favourites: `${prefix}:favourites`,
        schedule: `${prefix}:schedule`,
        hotel: `${prefix}:hotel`,
        flights: `${prefix}:flights`,
        tripDates: `${prefix}:trip-dates`,
        setupDismissed: `${prefix}:setup-dismissed`,
    };
}

/** App-wide preferences shared across cities. */
export const GLOBAL_STORAGE_KEYS = {
    currency: 'warsaw-otter:v1:currency',
    exchangeRate: 'warsaw-otter:v1:exchange-rate',
} as const;

function getStorage(): Storage | null {
    try {
        if (typeof window === 'undefined') return null;
        return window.localStorage;
    } catch {
        return null;
    }
}

/** Read JSON from localStorage, returning the fallback on any error or validation failure. */
export function readStore<T>(key: string, fallback: T, validate?: (value: unknown) => T | null): T {
    const storage = getStorage();
    if (!storage) return fallback;
    try {
        const raw = storage.getItem(key);
        if (raw === null) return fallback;
        const parsed: unknown = JSON.parse(raw);
        if (!validate) return parsed as T;
        const validated = validate(parsed);
        return validated === null ? fallback : validated;
    } catch {
        return fallback;
    }
}

/** Write JSON to localStorage. Silently ignores quota or private-mode failures. */
export function writeStore(key: string, value: unknown): boolean {
    const storage = getStorage();
    if (!storage) return false;
    try {
        storage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
}

export function sanitizeHotel(value: unknown): Hotel | null {
    if (typeof value !== 'object' || value === null) return null;
    const candidate = value as Partial<Hotel>;
    if (typeof candidate.name !== 'string' || candidate.name.trim() === '') return null;
    if (typeof candidate.address !== 'string') return null;
    if (typeof candidate.lat !== 'number' || !Number.isFinite(candidate.lat)) return null;
    if (typeof candidate.lng !== 'number' || !Number.isFinite(candidate.lng)) return null;
    if (candidate.lat < -90 || candidate.lat > 90 || candidate.lng < -180 || candidate.lng > 180) {
        return null;
    }
    return {
        name: candidate.name.slice(0, 120),
        address: candidate.address.slice(0, 240),
        lat: candidate.lat,
        lng: candidate.lng,
    };
}
