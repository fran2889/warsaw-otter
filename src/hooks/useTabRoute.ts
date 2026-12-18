import { useCallback, useEffect, useState } from 'react';

import type { TabId } from '../types';

const TAB_IDS: TabId[] = ['explore', 'map', 'trip', 'plan', 'essentials'];

function isTabId(value: string): value is TabId {
    return (TAB_IDS as string[]).includes(value);
}

function tabFromLocation(): TabId {
    if (typeof window === 'undefined') return 'explore';
    const fromHash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    return isTabId(fromHash) ? fromHash : 'explore';
}

/**
 * Tiny hash router: #explore, #map, #trip, #plan, #essentials.
 * Hash routing keeps deep links working on static hosts and inside the installed PWA.
 */
export function useTabRoute() {
    const [tab, setTab] = useState<TabId>(tabFromLocation);

    useEffect(() => {
        const handleHashChange = () => setTab(tabFromLocation());
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const navigate = useCallback((next: TabId) => {
        if (tabFromLocation() === next) {
            setTab(next);
            window.scrollTo({ top: 0, behavior: 'auto' });
            return;
        }
        window.location.hash = next;
    }, []);

    return { tab, navigate };
}
