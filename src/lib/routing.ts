import { DEFAULT_CITY_ID, isKnownCityId } from '../cities/registry';
import type { TabId } from '../types';

const TAB_IDS: TabId[] = ['explore', 'map', 'trip', 'plan', 'essentials'];

export interface AppRoute {
    cityId: string;
    tab: TabId;
}

export function isTabId(value: string): value is TabId {
    return (TAB_IDS as string[]).includes(value);
}

/** Parse `#/<cityId>/<tab>`; unknown city falls back to the default city and tab to explore. */
export function parseRoute(hash: string): AppRoute {
    const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const [rawCity, rawTab] = parts;
    if (!rawCity || !isKnownCityId(rawCity)) return { cityId: DEFAULT_CITY_ID, tab: 'explore' };
    const tab = rawTab && isTabId(rawTab) ? rawTab : 'explore';
    return { cityId: rawCity, tab };
}

export function formatRoute(cityId: string, tab: TabId): string {
    return `#/${cityId}/${tab}`;
}
