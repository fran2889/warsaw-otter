import { useCallback, useEffect, useState } from 'react';

import { type AppRoute, formatRoute, parseRoute } from '../lib/routing';
import type { TabId } from '../types';

function routeFromLocation(): AppRoute {
    if (typeof window === 'undefined') return parseRoute('');
    return parseRoute(window.location.hash);
}

/**
 * Hash router: #/<cityId>/<tab> (e.g. #/warsaw/plan).
 * Hash routing keeps deep links working on static hosts and inside the installed PWA.
 */
export function useAppRoute() {
    const [route, setRoute] = useState<AppRoute>(routeFromLocation);

    useEffect(() => {
        const handleHashChange = () => setRoute(routeFromLocation());
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const navigate = useCallback(
        (tab: TabId) => {
            const nextHash = formatRoute(route.cityId, tab);
            if (window.location.hash === nextHash) {
                setRoute({ cityId: route.cityId, tab });
                window.scrollTo({ top: 0, behavior: 'auto' });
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
