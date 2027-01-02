/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { useCallback, useEffect, useState } from 'react';

import { getModalStateId } from '../lib/modalHistory';
import { type AppRoute, formatRoute, parseRoute } from '../lib/routing';
import type { TabId } from '../types';

function routeFromLocation(): AppRoute {
    if (typeof window === 'undefined') return parseRoute('');
    return parseRoute(window.location.hash);
}

interface UseAppRouteResult extends AppRoute {
    navigate: (tab: TabId) => void;
    selectCity: (cityId: string) => void;
}

/**
 * Hash router: #/<cityId>/<tab> (e.g. #/warsaw/plan).
 * Hash routing keeps deep links working on static hosts and inside the installed PWA.
 */
export function useAppRoute(): UseAppRouteResult {
    const [route, setRoute] = useState<AppRoute>(routeFromLocation);

    useEffect(() => {
        const handleHashChange = (): void => setRoute(routeFromLocation());
        window.addEventListener('hashchange', handleHashChange);
        return (): void => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const navigate = useCallback(
        (tab: TabId) => {
            const nextHash = formatRoute(route.cityId, tab);
            if (window.location.hash === nextHash) {
                setRoute({ cityId: route.cityId, tab });
                window.scrollTo({ top: 0, behavior: 'auto' });
                return;
            }
            if (getModalStateId(window.history.state) !== null) {
                // Leave an open dialog's history entry by replacing it, so Back does not
                // land on a duplicate of the page the dialog was opened from.
                window.history.replaceState(null, '', nextHash);
                setRoute({ cityId: route.cityId, tab });
                return;
            }
            window.location.hash = nextHash;
        },
        [route.cityId]
    );

    const selectCity = useCallback(
        (cityId: string) => {
            const nextHash = formatRoute(cityId, route.tab);
            if (window.location.hash === nextHash) return;
            window.location.hash = nextHash;
        },
        [route.tab]
    );

    return { ...route, navigate, selectCity };
}
