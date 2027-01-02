/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { useCallback, useEffect, useState } from 'react';

import { DEFAULT_CITY_ID, isKnownCityId } from '../cities/registry';
import { getModalStateId } from '../lib/modalHistory';
import { type AppRoute, formatRoute, isShareRoute, parseRoute } from '../lib/routing';
import type { TabId } from '../types';

function routeFromLocation(): AppRoute {
    if (typeof window === 'undefined') return parseRoute('');
    return parseRoute(window.location.hash);
}

interface UseAppRouteResult {
    cityId: string;
    tab: TabId | null;
    sharePayload: string | null;
    navigate: (tab: TabId) => void;
    selectCity: (cityId: string) => void;
}

function routeTab(route: AppRoute): TabId | null {
    return isShareRoute(route) ? null : route.tab;
}

function routeSharePayload(route: AppRoute): string | null {
    return isShareRoute(route) ? route.sharePayload : null;
}

/**
 * Hash router: #/<cityId>/<tab> (e.g. #/warsaw/plan) and #/<cityId>/share/<payload>.
 * Hash routing keeps deep links working on static hosts and inside the installed PWA.
 */
export function useAppRoute(): UseAppRouteResult {
    const [route, setRoute] = useState<AppRoute>(routeFromLocation);
    const tab = routeTab(route);

    useEffect(() => {
        const handleHashChange = (): void => setRoute(routeFromLocation());
        window.addEventListener('hashchange', handleHashChange);
        return (): void => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const navigate = useCallback(
        (nextTab: TabId) => {
            const cityId = isKnownCityId(route.cityId) ? route.cityId : DEFAULT_CITY_ID;
            const nextHash = formatRoute(cityId, nextTab);
            if (window.location.hash === nextHash) {
                setRoute({ cityId, tab: nextTab });
                window.scrollTo({ top: 0, behavior: 'auto' });
                return;
            }
            if (getModalStateId(window.history.state) !== null) {
                // Leave an open dialog's history entry by replacing it, so Back does not
                // land on a duplicate of the page the dialog was opened from.
                window.history.replaceState(null, '', nextHash);
                setRoute({ cityId, tab: nextTab });
                return;
            }
            window.location.hash = nextHash;
        },
        [route.cityId]
    );

    const selectCity = useCallback(
        (cityId: string) => {
            const nextHash = formatRoute(cityId, tab ?? 'explore');
            if (window.location.hash === nextHash) return;
            window.location.hash = nextHash;
        },
        [tab]
    );

    return {
        cityId: route.cityId,
        tab,
        sharePayload: routeSharePayload(route),
        navigate,
        selectCity,
    };
}
