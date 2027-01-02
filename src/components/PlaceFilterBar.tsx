/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarCheck, Coins, Heart } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import { CATEGORY_LIST } from '../lib/categories';
import type { ExploreFilters, Place } from '../types';
import { SearchField } from './SearchField';

interface PlaceFilterBarProps {
    variant?: 'explore' | 'map';
    searchId: string;
    searchAriaLabel: string;
    searchClearLabel: string;
    filters: ExploreFilters;
    places: readonly Place[];
    filteredCount: number;
    favouritesCount: number;
    plannedCount?: number;
    activeFilterCount: number;
    patchFilters: (patch: Partial<ExploreFilters>) => void;
    onClearFilters?: () => void;
}

interface FilterTogglesProps {
    filters: ExploreFilters;
    favouritesCount: number;
    plannedCount: number;
    patchFilters: (patch: Partial<ExploreFilters>) => void;
}

function FilterToggles({ filters, favouritesCount, plannedCount, patchFilters }: FilterTogglesProps): ReactNode {
    return (
        <div className="filter-bar__toggles">
            <button
                type="button"
                className={`chip chip--toggle chip--free${filters.freeOnly ? ' is-active' : ''}`}
                aria-pressed={filters.freeOnly}
                onClick={() => patchFilters({ freeOnly: !filters.freeOnly })}
            >
                <Coins size={15} aria-hidden="true" />
                Free or free-day
            </button>
            <button
                type="button"
                className={`chip chip--toggle chip--fav${filters.favouritesOnly ? ' is-active' : ''}`}
                aria-pressed={filters.favouritesOnly}
                onClick={() => patchFilters({ favouritesOnly: !filters.favouritesOnly })}
            >
                <Heart size={15} fill={filters.favouritesOnly ? 'currentColor' : 'none'} aria-hidden="true" />
                Favourites
                <span className="chip__count">{favouritesCount}</span>
            </button>
            <button
                type="button"
                className={`chip chip--toggle chip--planned${filters.hidePlanned ? ' is-active' : ''}`}
                aria-pressed={filters.hidePlanned}
                onClick={() => patchFilters({ hidePlanned: !filters.hidePlanned })}
            >
                <CalendarCheck size={15} aria-hidden="true" />
                Hide planned
                <span className="chip__count">{plannedCount}</span>
            </button>
        </div>
    );
}

interface FilterCategoryChipsProps {
    filters: ExploreFilters;
    places: readonly Place[];
    patchFilters: (patch: Partial<ExploreFilters>) => void;
}

function FilterCategoryChips({ filters, places, patchFilters }: FilterCategoryChipsProps): ReactNode {
    return (
        <div className="filter-chips" role="group" aria-label="Filter by category">
            <button
                type="button"
                className={`chip chip--category${filters.category === 'all' ? ' is-active' : ''}`}
                aria-pressed={filters.category === 'all'}
                onClick={() => patchFilters({ category: 'all' })}
            >
                All
                <span className="chip__count">{places.length}</span>
            </button>
            {CATEGORY_LIST.map(meta => {
                const Icon = meta.icon;
                const count = places.filter(place => place.category === meta.id).length;
                const active = filters.category === meta.id;
                const style: CSSProperties & { '--chip-color': string } = { '--chip-color': meta.color };
                return (
                    <button
                        key={meta.id}
                        type="button"
                        className={`chip chip--category${active ? ' is-active' : ''}`}
                        style={style}
                        aria-pressed={active}
                        onClick={() => patchFilters({ category: meta.id })}
                    >
                        <Icon size={14} aria-hidden="true" />
                        {meta.label}
                        <span className="chip__count">{count}</span>
                    </button>
                );
            })}
        </div>
    );
}

function FilterCount({
    filteredCount,
    totalCount,
    isMap,
}: {
    filteredCount: number;
    totalCount: number;
    isMap: boolean;
}): ReactNode {
    return (
        <p className="filter-count" role="status" aria-live="polite">
            Showing <strong>{filteredCount}</strong> of {totalCount} {isMap ? 'places on the map' : 'places'}
        </p>
    );
}

function ClearMapFiltersButton({
    show,
    onClearFilters,
}: {
    show: boolean;
    onClearFilters?: (() => void) | undefined;
}): ReactNode {
    if (!show || !onClearFilters) return null;
    return (
        <button type="button" className="text-link" onClick={onClearFilters}>
            Clear map filters
        </button>
    );
}

export function PlaceFilterBar({
    variant = 'explore',
    searchId,
    searchAriaLabel,
    searchClearLabel,
    filters,
    places,
    filteredCount,
    favouritesCount,
    plannedCount = 0,
    activeFilterCount,
    patchFilters,
    onClearFilters,
}: PlaceFilterBarProps): ReactNode {
    const isMap = variant === 'map';

    const search = (
        <SearchField
            id={searchId}
            value={filters.query}
            onChange={query => patchFilters({ query })}
            ariaLabel={searchAriaLabel}
            clearLabel={searchClearLabel}
        />
    );
    const toggles = (
        <FilterToggles
            filters={filters}
            favouritesCount={favouritesCount}
            plannedCount={plannedCount}
            patchFilters={patchFilters}
        />
    );
    const categories = <FilterCategoryChips filters={filters} places={places} patchFilters={patchFilters} />;
    const count = <FilterCount filteredCount={filteredCount} totalCount={places.length} isMap={isMap} />;

    if (isMap) {
        return (
            <div className="filter-bar map-toolbar" role="group" aria-label="Filter map places">
                <div className="map-toolbar__search">{search}</div>
                <div className="filter-bar__row filter-bar__row--chips">
                    {categories}
                    {toggles}
                </div>
                <div className="filter-bar__row filter-bar__row--bottom">
                    {count}
                    <ClearMapFiltersButton show={activeFilterCount > 0} onClearFilters={onClearFilters} />
                </div>
            </div>
        );
    }

    return (
        <div className="filter-bar" role="search" aria-label="Filter places">
            <div className="filter-bar__row">
                {search}
                {toggles}
            </div>
            <div className="filter-bar__row filter-bar__row--bottom">
                {categories}
                {count}
            </div>
        </div>
    );
}
