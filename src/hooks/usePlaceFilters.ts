/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { useMemo } from 'react';

import { countActiveFilters, DEFAULT_EXPLORE_FILTERS, filterPlaces } from '../lib/placeFilters';
import type { Currency, ExchangeRate, ExploreFilters, Place, ScheduleEntry } from '../types';

interface UsePlaceFiltersOptions {
    places: readonly Place[];
    favourites: string[];
    schedule: ScheduleEntry[];
    filters: ExploreFilters;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onFiltersChange: (next: ExploreFilters) => void;
}

interface UsePlaceFiltersResult {
    favouriteSet: Set<string>;
    scheduleByPlace: Map<string, ScheduleEntry>;
    plannedIds: Set<string>;
    filteredPlaces: Place[];
    activeFilterCount: number;
    patchFilters: (patch: Partial<ExploreFilters>) => void;
    clearFilters: () => void;
}

export function usePlaceFilters({
    places,
    favourites,
    schedule,
    filters,
    currency,
    exchangeRate,
    onFiltersChange,
}: UsePlaceFiltersOptions): UsePlaceFiltersResult {
    const favouriteSet = useMemo(() => new Set(favourites), [favourites]);
    const scheduleByPlace = useMemo(() => new Map(schedule.map(entry => [entry.placeId, entry])), [schedule]);
    const plannedIds = useMemo(() => new Set(scheduleByPlace.keys()), [scheduleByPlace]);
    const filteredPlaces = useMemo(
        () => filterPlaces(places, filters, { favouriteIds: favouriteSet, plannedIds, currency, exchangeRate }),
        [places, filters, favouriteSet, plannedIds, currency, exchangeRate]
    );
    const activeFilterCount = countActiveFilters(filters);

    const patchFilters = (patch: Partial<ExploreFilters>): void => {
        onFiltersChange({ ...filters, ...patch });
    };

    const clearFilters = (): void => {
        onFiltersChange({ ...DEFAULT_EXPLORE_FILTERS });
    };

    return { favouriteSet, scheduleByPlace, plannedIds, filteredPlaces, activeFilterCount, patchFilters, clearFilters };
}
