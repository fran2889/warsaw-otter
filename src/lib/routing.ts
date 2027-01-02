/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { DEFAULT_CITY_ID, isKnownCityId } from '../cities/registry';
import type { TabId } from '../types';
import { isTabId } from './tabs';

export interface TabRoute {
    cityId: string;
    tab: TabId;
}

export interface ShareRoute {
    cityId: string;
    sharePayload: string;
}

export type AppRoute = TabRoute | ShareRoute;

export function isShareRoute(route: AppRoute): route is ShareRoute {
    return 'sharePayload' in route;
}

/** Parse `#/<cityId>/<tab>` or `#/<cityId>/share/<payload>`; unknown tab falls back to explore. */
export function parseRoute(hash: string): AppRoute {
    const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const [rawCity, rawTab, ...rest] = parts;
    if (rawCity && rawTab === 'share') {
        return { cityId: rawCity, sharePayload: rest.join('/') };
    }
    if (!rawCity || !isKnownCityId(rawCity)) return { cityId: DEFAULT_CITY_ID, tab: 'explore' };
    const tab = rawTab && isTabId(rawTab) ? rawTab : 'explore';
    return { cityId: rawCity, tab };
}

export function formatRoute(cityId: string, tab: TabId): string {
    return `#/${cityId}/${tab}`;
}

export function formatShareRoute(cityId: string, payload: string): string {
    return `#/${cityId}/share/${payload}`;
}
