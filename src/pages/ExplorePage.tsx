/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import {
    ArrowRight,
    BedDouble,
    BusFront,
    CalendarPlus,
    CalendarRange,
    Check,
    Circle,
    Footprints,
    Info,
    Luggage,
    MapPin,
    Plane,
    SearchX,
    X,
} from 'lucide-react';
import { type FormEvent, type MouseEvent, type ReactNode, useEffect, useMemo } from 'react';

import { useCity } from '../cities/CityContext';
import type { City } from '../cities/types';
import { PlaceCard } from '../components/PlaceCard';
import { PlaceFilterBar } from '../components/PlaceFilterBar';
import { SearchField } from '../components/SearchField';
import { usePersistentState } from '../hooks/usePersistentState';
import { usePlaceFilters } from '../hooks/usePlaceFilters';
import { pluralize } from '../lib/format';
import type { PlanSummary } from '../lib/itinerary';
import { summarizeDay, summarizePlan } from '../lib/itinerary';
import { prefersReducedMotion } from '../lib/motion';
import { cityStorageKeys } from '../lib/storage';
import type { Currency, ExchangeRate, ExploreFilters, Hotel, ScheduleEntry, TabId, TripDates } from '../types';

interface ExplorePageProps {
    favourites: string[];
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    flightCount: number;
    currency: Currency;
    exchangeRate: ExchangeRate;
    filters: ExploreFilters;
    onFiltersChange: (next: ExploreFilters) => void;
    focusSearchRequest: number;
    onFocusSearchHandled: () => void;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onApplyRecommendedDays: (days: number) => void;
    onOpenDetails: (placeId: string) => void;
    onOpenTripDatesDialog: () => void;
    onOpenHotelDialog: () => void;
    navigate: (tab: TabId) => void;
}

function showShortlist(focusSearch = false): void {
    const target = document.querySelector('.explore-page .filter-bar');
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (focusSearch) {
        document.getElementById('place-search')?.focus({ preventScroll: true });
    }
}

function isTripAllSetUp(hasTripDates: boolean, hasHotel: boolean, hasFlights: boolean, hasPlan: boolean): boolean {
    return hasTripDates && hasHotel && hasFlights && hasPlan;
}

interface HeroActionProps {
    hasTripDates: boolean;
    hasHotel: boolean;
    cityId: string;
    onOpenTripDatesDialog: () => void;
    onOpenHotelDialog: () => void;
    onGoToPlan: (event: MouseEvent<HTMLAnchorElement>) => void;
}

function HeroAction({
    hasTripDates,
    hasHotel,
    cityId,
    onOpenTripDatesDialog,
    onOpenHotelDialog,
    onGoToPlan,
}: HeroActionProps): ReactNode {
    if (!hasTripDates) {
        return (
            <button type="button" className="btn btn--primary btn--lg" onClick={onOpenTripDatesDialog}>
                <CalendarRange size={18} aria-hidden="true" />
                Set your trip dates
            </button>
        );
    }
    if (!hasHotel) {
        return (
            <button type="button" className="btn btn--primary btn--lg" onClick={onOpenHotelDialog}>
                <BedDouble size={18} aria-hidden="true" />
                Pin your hotel
            </button>
        );
    }
    return (
        <a className="btn btn--primary btn--lg" href={`#/${cityId}/plan`} onClick={onGoToPlan}>
            <CalendarRange size={18} aria-hidden="true" />
            Open my plan
        </a>
    );
}

function SetupRow({ done, title, children }: { done: boolean; title: string; children: ReactNode }): ReactNode {
    return (
        <li className={`setup-item${done ? ' is-done' : ''}`}>
            <span className="setup-item__icon" aria-hidden="true">
                {done ? <Check size={16} /> : <Circle size={16} />}
            </span>
            <span className="setup-item__text">
                <strong>{title}</strong>
                <span className="setup-item__status">{done ? 'Done' : 'Not done'}</span>
            </span>
            {children}
        </li>
    );
}

interface StarterPlanActionProps {
    hasPlan: boolean;
    recommendedDayCount: number;
    navigate: (tab: TabId) => void;
    onApplyRecommendedDays: (days: number) => void;
}

function StarterPlanAction({
    hasPlan,
    recommendedDayCount,
    navigate,
    onApplyRecommendedDays,
}: StarterPlanActionProps): ReactNode {
    if (hasPlan) {
        return (
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => navigate('plan')}>
                <CalendarRange size={14} aria-hidden="true" />
                View plan
            </button>
        );
    }
    return (
        <div className="setup-item__actions">
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onApplyRecommendedDays(1)}>
                <CalendarPlus size={14} aria-hidden="true" />
                Add one day
            </button>
            {recommendedDayCount > 1 ? (
                <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onApplyRecommendedDays(recommendedDayCount)}
                >
                    <CalendarPlus size={14} aria-hidden="true" />
                    Add {pluralize(recommendedDayCount, 'day', 'days')}
                </button>
            ) : null}
        </div>
    );
}

interface SetupChecklistProps {
    allSetUp: boolean;
    setupDismissed: boolean;
    hasTripDates: boolean;
    hasHotel: boolean;
    hasFlights: boolean;
    hasPlan: boolean;
    recommendedDayCount: number;
    onDismiss: () => void;
    onOpenTripDatesDialog: () => void;
    onOpenHotelDialog: () => void;
    navigate: (tab: TabId) => void;
    onApplyRecommendedDays: (days: number) => void;
}

function SetupChecklist({
    allSetUp,
    setupDismissed,
    hasTripDates,
    hasHotel,
    hasFlights,
    hasPlan,
    recommendedDayCount,
    onDismiss,
    onOpenTripDatesDialog,
    onOpenHotelDialog,
    navigate,
    onApplyRecommendedDays,
}: SetupChecklistProps): ReactNode {
    if (allSetUp || setupDismissed) return null;
    return (
        <section className="setup-card" aria-labelledby="setup-heading">
            <div className="setup-card__head">
                <div>
                    <p className="eyebrow">First-run checklist</p>
                    <h2 id="setup-heading">Set up your trip</h2>
                    <p className="setup-card__lede">
                        Add your dates, hotel, flights and starting plan to get date-aware plans and door-to-door
                        estimates.
                    </p>
                </div>
                <button
                    type="button"
                    className="icon-btn icon-btn--sm setup-card__dismiss"
                    onClick={onDismiss}
                    aria-label="Dismiss trip setup checklist"
                >
                    <X size={16} aria-hidden="true" />
                </button>
            </div>
            <ul className="setup-list" aria-label="Trip setup steps">
                <SetupRow done={hasTripDates} title="Trip dates">
                    <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenTripDatesDialog}>
                        <CalendarRange size={14} aria-hidden="true" />
                        {hasTripDates ? 'Edit dates' : 'Set dates'}
                    </button>
                </SetupRow>
                <SetupRow done={hasHotel} title="Hotel">
                    <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenHotelDialog}>
                        <BedDouble size={14} aria-hidden="true" />
                        {hasHotel ? 'Change hotel' : 'Add hotel'}
                    </button>
                </SetupRow>
                <SetupRow done={hasFlights} title="Flights">
                    <button type="button" className="btn btn--secondary btn--sm" onClick={() => navigate('trip')}>
                        <Plane size={14} aria-hidden="true" />
                        {hasFlights ? 'View flights' : 'Add flights'}
                    </button>
                </SetupRow>
                <SetupRow done={hasPlan} title="Starter plan">
                    <StarterPlanAction
                        hasPlan={hasPlan}
                        recommendedDayCount={recommendedDayCount}
                        navigate={navigate}
                        onApplyRecommendedDays={onApplyRecommendedDays}
                    />
                </SetupRow>
            </ul>
        </section>
    );
}

interface ShapeSectionProps {
    city: City;
    starterDays: number[];
    curated: PlanSummary;
    onGoToPlan: (event: MouseEvent<HTMLAnchorElement>) => void;
}

function ShapeSection({ city, starterDays, curated, onGoToPlan }: ShapeSectionProps): ReactNode {
    return (
        <section className="section" aria-labelledby="shape-heading">
            <div className="section-head">
                <p className="eyebrow">The shape of your stay</p>
                <h2 id="shape-heading">Two starter days, room for more</h2>
                <p className="section-head__lede">{city.copy.shapeLede}</p>
            </div>

            <div className="day-grid">
                {starterDays.map(day => {
                    const meta = city.getDayMeta(day);
                    const stats = curated.perDay[day] ?? summarizeDay(city.defaultSchedule, day, city.placesById);
                    return (
                        <article key={day} className={`day-card day-card--${day}`}>
                            <span className="day-card__number" aria-hidden="true" />
                            <p className="eyebrow">{meta.label} · recommended plan</p>
                            <h3>{meta.title}</h3>
                            <p className="day-card__kicker">{meta.kicker}</p>
                            <p className="day-card__summary">{meta.summary}</p>
                            <ul className="day-card__stats" aria-label={`${meta.label} recommended plan at a glance`}>
                                <li>
                                    <CalendarRange size={15} aria-hidden="true" />
                                    {pluralize(stats.stopCount, 'stop', 'stops')}
                                </li>
                                <li>
                                    <Footprints size={15} aria-hidden="true" />≈ {stats.walkKm.toFixed(1)} km on foot
                                </li>
                                {stats.transitHops > 0 ? (
                                    <li>
                                        <BusFront size={15} aria-hidden="true" />
                                        {pluralize(stats.transitHops, 'transit hop', 'transit hops')}
                                    </li>
                                ) : null}
                            </ul>
                            <a className="day-card__link" href={`#/${city.id}/plan`} onClick={onGoToPlan}>
                                Open the day-by-day plan
                                <ArrowRight size={16} aria-hidden="true" />
                            </a>
                        </article>
                    );
                })}
                <article className="day-card day-card--extra">
                    <span className="day-card__number" aria-hidden="true" />
                    <p className="eyebrow">Day {city.defaultDayCount + 1} and beyond · optional</p>
                    <h3>Extra days, more {city.name}</h3>
                    <p className="day-card__kicker">{city.copy.extraDaysKicker}</p>
                    <p className="day-card__summary">
                        Staying longer? Pick from {city.optionalIdeas.length} extra ideas and add them to whichever date
                        suits — or keep the two recommended days exactly as they are.
                    </p>
                    <ul className="day-card__stats" aria-label="Extra day ideas at a glance">
                        <li>
                            <CalendarRange size={15} aria-hidden="true" />
                            {pluralize(city.optionalIdeas.length, 'extra idea', 'extra ideas')}
                        </li>
                        <li>
                            <Luggage size={15} aria-hidden="true" />
                            Fits any trip length
                        </li>
                    </ul>
                    <a className="day-card__link" href={`#/${city.id}/plan`} onClick={onGoToPlan}>
                        See extra ideas in my plan
                        <ArrowRight size={16} aria-hidden="true" />
                    </a>
                </article>
            </div>
        </section>
    );
}

function EmptyPlacesState({
    favouritesOnly,
    favouritesCount,
    onClearFilters,
}: {
    favouritesOnly: boolean;
    favouritesCount: number;
    onClearFilters: () => void;
}): ReactNode {
    const noFavourites = favouritesOnly && favouritesCount === 0;
    return (
        <div className="empty-state">
            <div className="empty-state__icon" aria-hidden="true">
                <SearchX size={26} />
            </div>
            <h3>{noFavourites ? 'No favourites saved yet' : 'Nothing matches — yet'}</h3>
            <p>
                {noFavourites
                    ? 'Tap the heart on any place to keep it here. Your favourites stay on this device, even offline.'
                    : 'Try a different search or loosen a filter. The whole shortlist is only a tap away.'}
            </p>
            <button type="button" className="btn btn--primary" onClick={onClearFilters}>
                Clear filters
            </button>
        </div>
    );
}

function FilterFooter({
    activeFilterCount,
    hasResults,
    onClearFilters,
}: {
    activeFilterCount: number;
    hasResults: boolean;
    onClearFilters: () => void;
}): ReactNode {
    if (activeFilterCount === 0 || !hasResults) return null;
    return (
        <div className="filter-footer">
            <button type="button" className="text-link" onClick={onClearFilters}>
                <X size={15} aria-hidden="true" />
                Clear {pluralize(activeFilterCount, 'filter', 'filters')}
            </button>
        </div>
    );
}

export function ExplorePage({
    favourites,
    schedule,
    tripDates,
    hotel,
    flightCount,
    currency,
    exchangeRate,
    filters,
    onFiltersChange,
    focusSearchRequest,
    onFocusSearchHandled,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onApplyRecommendedDays,
    onOpenDetails,
    onOpenTripDatesDialog,
    onOpenHotelDialog,
    navigate,
}: ExplorePageProps): ReactNode {
    const city = useCity();
    const keys = cityStorageKeys(city.id);
    const [setupDismissed, setSetupDismissed] = usePersistentState<boolean>(keys.setupDismissed, false, value =>
        typeof value === 'boolean' ? value : null
    );
    const { places, defaultSchedule, optionalIdeas, placesById } = city;
    const hasTripDates = tripDates !== null;
    const hasHotel = hotel !== null;
    const hasFlights = flightCount > 0;
    const hasPlan = schedule.length > 0;
    const recommendedDayCount = useMemo(() => new Set(defaultSchedule.map(entry => entry.day)).size, [defaultSchedule]);
    const allSetUp = isTripAllSetUp(hasTripDates, hasHotel, hasFlights, hasPlan);
    const sightsAndMuseumsCount = useMemo(
        () => places.filter(place => place.category === 'sights' || place.category === 'museums').length,
        [places]
    );
    const starterDays = useMemo(
        () => Array.from({ length: city.defaultDayCount }, (_, index) => index + 1),
        [city.defaultDayCount]
    );
    const curated = useMemo(() => summarizePlan(defaultSchedule, placesById), [defaultSchedule, placesById]);
    const HeroArt = city.heroArt;
    const { favouriteSet, scheduleByPlace, plannedIds, filteredPlaces, activeFilterCount, patchFilters, clearFilters } =
        usePlaceFilters({
            places,
            favourites,
            schedule,
            filters,
            currency,
            exchangeRate,
            onFiltersChange,
        });

    const handleHeroSearch = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        showShortlist(true);
    };

    useEffect(() => {
        if (focusSearchRequest === 0) return undefined;
        const timer = window.setTimeout(() => {
            showShortlist(true);
            onFocusSearchHandled();
        }, 0);
        return (): void => window.clearTimeout(timer);
    }, [focusSearchRequest, onFocusSearchHandled]);

    const goToPlan = (event: MouseEvent<HTMLAnchorElement>): void => {
        event.preventDefault();
        navigate('plan');
    };

    return (
        <div className="page explore-page">
            <section className="hero" aria-labelledby="hero-heading">
                <div className="hero__copy">
                    <p className="eyebrow">
                        <MapPin size={14} aria-hidden="true" />
                        {city.name}, {city.country} · City field guide
                    </p>
                    <h1 id="hero-heading">
                        {city.name}, <em>up close.</em>
                    </h1>
                    <p className="hero__lede">{city.copy.heroLede}</p>
                    <form
                        className="hero-search"
                        role="search"
                        aria-label="Search the guide"
                        onSubmit={handleHeroSearch}
                    >
                        <SearchField
                            id="hero-search-input"
                            value={filters.query}
                            onChange={query => patchFilters({ query })}
                            ariaLabel="Search the guide"
                            clearLabel="Clear guide search"
                        />
                        <button type="submit" className="btn btn--primary">
                            Search
                        </button>
                    </form>
                    <div className="hero__actions">
                        <HeroAction
                            hasTripDates={hasTripDates}
                            hasHotel={hasHotel}
                            cityId={city.id}
                            onOpenTripDatesDialog={onOpenTripDatesDialog}
                            onOpenHotelDialog={onOpenHotelDialog}
                            onGoToPlan={goToPlan}
                        />
                        <button type="button" className="btn btn--secondary btn--lg" onClick={() => navigate('trip')}>
                            <Luggage size={18} aria-hidden="true" />
                            Trip details
                        </button>
                    </div>
                    <dl className="hero__stats" aria-label="Guide at a glance">
                        <div className="hero__stat">
                            <dt>Handpicked places</dt>
                            <dd>{places.length}</dd>
                        </div>
                        <div className="hero__stat">
                            <dt>Sights &amp; museums</dt>
                            <dd>{sightsAndMuseumsCount}</dd>
                        </div>
                        <div className="hero__stat">
                            <dt>Extra day ideas</dt>
                            <dd>{optionalIdeas.length}</dd>
                        </div>
                    </dl>
                </div>
                <div className="hero__art">
                    <HeroArt label={city.heroArtAlt} />
                    <div className="hero__stamp" aria-hidden="true">
                        <div>
                            <strong>{city.name}</strong>
                            <span>field guide</span>
                        </div>
                    </div>
                </div>
            </section>

            <SetupChecklist
                allSetUp={allSetUp}
                setupDismissed={setupDismissed}
                hasTripDates={hasTripDates}
                hasHotel={hasHotel}
                hasFlights={hasFlights}
                hasPlan={hasPlan}
                recommendedDayCount={recommendedDayCount}
                onDismiss={() => setSetupDismissed(true)}
                onOpenTripDatesDialog={onOpenTripDatesDialog}
                onOpenHotelDialog={onOpenHotelDialog}
                navigate={navigate}
                onApplyRecommendedDays={onApplyRecommendedDays}
            />

            <ShapeSection city={city} starterDays={starterDays} curated={curated} onGoToPlan={goToPlan} />

            <section className="section" id="shortlist" aria-labelledby="shortlist-heading">
                <div className="section-head">
                    <p className="eyebrow">The shortlist</p>
                    <h2 id="shortlist-heading">The places we’d send a friend to</h2>
                    <p className="section-head__lede">
                        {places.length} {city.copy.shortlistLede}
                    </p>
                </div>

                <PlaceFilterBar
                    variant="explore"
                    searchId="place-search"
                    searchAriaLabel="Search places"
                    searchClearLabel="Clear search"
                    filters={filters}
                    places={places}
                    filteredCount={filteredPlaces.length}
                    favouritesCount={favourites.length}
                    plannedCount={plannedIds.size}
                    activeFilterCount={activeFilterCount}
                    patchFilters={patchFilters}
                />

                <p className="filter-note">
                    <Info size={14} aria-hidden="true" />
                    <span>
                        “Free or free-day” includes places that are free only on certain weekdays or pay-what-you-wish —
                        check the badge before you go.
                    </span>
                </p>

                {filteredPlaces.length > 0 ? (
                    <div className="places-grid">
                        {filteredPlaces.map(place => (
                            <PlaceCard
                                key={place.id}
                                place={place}
                                isFavourite={favouriteSet.has(place.id)}
                                scheduleEntry={scheduleByPlace.get(place.id)}
                                tripDates={tripDates}
                                hotel={hotel}
                                currency={currency}
                                exchangeRate={exchangeRate}
                                onToggleFavourite={onToggleFavourite}
                                onQuickAdd={onQuickAdd}
                                onSchedule={onSchedule}
                                onOpenDetails={onOpenDetails}
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyPlacesState
                        favouritesOnly={filters.favouritesOnly}
                        favouritesCount={favourites.length}
                        onClearFilters={clearFilters}
                    />
                )}

                <FilterFooter
                    activeFilterCount={activeFilterCount}
                    hasResults={filteredPlaces.length > 0}
                    onClearFilters={clearFilters}
                />
            </section>
        </div>
    );
}
