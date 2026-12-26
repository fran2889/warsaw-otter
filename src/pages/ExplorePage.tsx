import {
    ArrowRight,
    BusFront,
    CalendarRange,
    Coins,
    Footprints,
    Heart,
    Info,
    Luggage,
    MapPin,
    Search,
    SearchX,
    X,
} from 'lucide-react';
import { type CSSProperties, type FormEvent, type MouseEvent, useEffect, useMemo } from 'react';

import { useCity } from '../cities/CityContext';
import { PlaceCard } from '../components/PlaceCard';
import { CATEGORY_LABELS, CATEGORY_LIST } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { normalizeSearchText, pluralize } from '../lib/format';
import { summarizeDay, summarizePlan } from '../lib/itinerary';
import type { Currency, ExchangeRate, ExploreFilters, Hotel, ScheduleEntry, TabId, TripDates } from '../types';

interface ExplorePageProps {
    favourites: string[];
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    filters: ExploreFilters;
    onFiltersChange: (next: ExploreFilters) => void;
    focusSearchRequest: number;
    onFocusSearchHandled: () => void;
    onToggleFavourite: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onOpenDetails: (placeId: string) => void;
    navigate: (tab: TabId) => void;
}

function showShortlist(focusSearch = false) {
    const target = document.querySelector('.explore-page .filter-bar');
    if (!target) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    if (focusSearch) {
        document.getElementById('place-search')?.focus({ preventScroll: true });
    }
}

export function ExplorePage({
    favourites,
    schedule,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    filters,
    onFiltersChange,
    focusSearchRequest,
    onFocusSearchHandled,
    onToggleFavourite,
    onSchedule,
    onOpenDetails,
    navigate,
}: ExplorePageProps) {
    const city = useCity();
    const { places, defaultSchedule, optionalIdeas, placesById } = city;
    const sightsAndMuseumsCount = useMemo(
        () => places.filter(place => place.category === 'sights' || place.category === 'museums').length,
        [places]
    );
    const curated = useMemo(() => summarizePlan(defaultSchedule, placesById), [defaultSchedule, placesById]);
    const HeroArt = city.heroArt;
    const favouriteSet = useMemo(() => new Set(favourites), [favourites]);
    const scheduleByPlace = useMemo(() => new Map(schedule.map(entry => [entry.placeId, entry])), [schedule]);

    const filteredPlaces = useMemo(() => {
        const query = normalizeSearchText(filters.query.trim());
        return places.filter(place => {
            if (filters.category !== 'all' && place.category !== filters.category) return false;
            if (filters.freeOnly && place.minCost !== 0) return false;
            if (filters.favouritesOnly && !favouriteSet.has(place.id)) return false;
            if (query) {
                const haystack = normalizeSearchText(
                    [
                        place.name,
                        place.area,
                        place.summary,
                        place.why,
                        place.tip,
                        place.tags.join(' '),
                        place.address,
                        place.hours,
                        place.eventDate ?? '',
                        place.eventSchedule?.map(slot => `${slot.time} ${slot.label}`).join(' ') ?? '',
                        CATEGORY_LABELS[place.category],
                        place.costLabel,
                        convertMoneyText(place.costLabel, currency, exchangeRate),
                    ].join(' ')
                );
                if (!haystack.includes(query)) return false;
            }
            return true;
        });
    }, [filters, favouriteSet, currency, exchangeRate, places]);

    const activeFilterCount =
        (filters.category !== 'all' ? 1 : 0) +
        (filters.freeOnly ? 1 : 0) +
        (filters.favouritesOnly ? 1 : 0) +
        (filters.query.trim() ? 1 : 0);

    const patchFilters = (patch: Partial<ExploreFilters>) => {
        onFiltersChange({ ...filters, ...patch });
    };

    const clearFilters = () => {
        onFiltersChange({ category: 'all', freeOnly: false, favouritesOnly: false, query: '' });
    };

    const handleHeroSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        showShortlist(true);
    };

    useEffect(() => {
        if (focusSearchRequest === 0) return undefined;
        const timer = window.setTimeout(() => {
            showShortlist(true);
            onFocusSearchHandled();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [focusSearchRequest, onFocusSearchHandled]);

    const goToPlan = (event: MouseEvent<HTMLAnchorElement>) => {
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
                        <div className="search-field">
                            <Search size={18} aria-hidden="true" />
                            <input
                                id="hero-search-input"
                                type="search"
                                value={filters.query}
                                onChange={event => patchFilters({ query: event.target.value })}
                                placeholder="Search places, food, free days…"
                                aria-label="Search the guide"
                                autoComplete="off"
                            />
                            {filters.query ? (
                                <button
                                    type="button"
                                    className="search-field__clear"
                                    onClick={() => patchFilters({ query: '' })}
                                    aria-label="Clear guide search"
                                >
                                    <X size={15} aria-hidden="true" />
                                </button>
                            ) : null}
                        </div>
                        <button type="submit" className="btn btn--primary">
                            Search
                        </button>
                    </form>
                    <div className="hero__actions">
                        <a className="btn btn--primary btn--lg" href={`#/${city.id}/plan`} onClick={goToPlan}>
                            <CalendarRange size={18} aria-hidden="true" />
                            Open my plan
                        </a>
                        <button type="button" className="btn btn--secondary btn--lg" onClick={() => navigate('trip')}>
                            <Luggage size={18} aria-hidden="true" />
                            Stay &amp; flights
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
                            <strong>City</strong>
                            <span>field guide</span>
                        </div>
                    </div>
                </div>
            </section>

            <section className="section" aria-labelledby="shape-heading">
                <div className="section-head">
                    <p className="eyebrow">The shape of your stay</p>
                    <h2 id="shape-heading">Two starter days, room for more</h2>
                    <p className="section-head__lede">{city.copy.shapeLede}</p>
                </div>

                <div className="day-grid">
                    {([1, 2] as const).map(day => {
                        const meta = city.getDayMeta(day);
                        const stats = curated.perDay[day] ?? summarizeDay(defaultSchedule, day, placesById);
                        return (
                            <article key={day} className={`day-card day-card--${day}`}>
                                <span className="day-card__number" aria-hidden="true" />
                                <p className="eyebrow">{meta.label} · starter plan</p>
                                <h3>{meta.title}</h3>
                                <p className="day-card__kicker">{meta.kicker}</p>
                                <p className="day-card__summary">{meta.summary}</p>
                                <ul className="day-card__stats" aria-label={`${meta.label} starter plan at a glance`}>
                                    <li>
                                        <CalendarRange size={15} aria-hidden="true" />
                                        {pluralize(stats.stopCount, 'stop', 'stops')}
                                    </li>
                                    <li>
                                        <Footprints size={15} aria-hidden="true" />≈ {stats.walkKm.toFixed(1)} km on
                                        foot
                                    </li>
                                    {stats.transitHops > 0 ? (
                                        <li>
                                            <BusFront size={15} aria-hidden="true" />
                                            {pluralize(stats.transitHops, 'transit hop', 'transit hops')}
                                        </li>
                                    ) : null}
                                </ul>
                                <a className="day-card__link" href={`#/${city.id}/plan`} onClick={goToPlan}>
                                    Open the day-by-day plan
                                    <ArrowRight size={16} aria-hidden="true" />
                                </a>
                            </article>
                        );
                    })}
                    <article className="day-card day-card--extra">
                        <span className="day-card__number" aria-hidden="true" />
                        <p className="eyebrow">Day 3 and beyond · optional</p>
                        <h3>Extra days, more {city.name}</h3>
                        <p className="day-card__kicker">{city.copy.extraDaysKicker}</p>
                        <p className="day-card__summary">
                            Staying longer? Pick from {optionalIdeas.length} extra ideas and add them to whichever date
                            suits — or keep the two starter days exactly as they are.
                        </p>
                        <ul className="day-card__stats" aria-label="Extra day ideas at a glance">
                            <li>
                                <CalendarRange size={15} aria-hidden="true" />
                                {pluralize(optionalIdeas.length, 'extra idea', 'extra ideas')}
                            </li>
                            <li>
                                <Luggage size={15} aria-hidden="true" />
                                Fits any trip length
                            </li>
                        </ul>
                        <a className="day-card__link" href={`#/${city.id}/plan`} onClick={goToPlan}>
                            See extra ideas in my plan
                            <ArrowRight size={16} aria-hidden="true" />
                        </a>
                    </article>
                </div>
            </section>

            <section className="section" id="shortlist" aria-labelledby="shortlist-heading">
                <div className="section-head">
                    <p className="eyebrow">The shortlist</p>
                    <h2 id="shortlist-heading">The places we’d send a friend to</h2>
                    <p className="section-head__lede">
                        {places.length} {city.copy.shortlistLede}
                    </p>
                </div>

                <div className="filter-bar" role="search" aria-label="Filter places">
                    <div className="filter-bar__row">
                        <div className="search-field">
                            <Search size={18} aria-hidden="true" />
                            <input
                                id="place-search"
                                type="search"
                                value={filters.query}
                                onChange={event => patchFilters({ query: event.target.value })}
                                placeholder="Search places, food, free days…"
                                aria-label="Search places"
                                autoComplete="off"
                            />
                            {filters.query ? (
                                <button
                                    type="button"
                                    className="search-field__clear"
                                    onClick={() => patchFilters({ query: '' })}
                                    aria-label="Clear search"
                                >
                                    <X size={15} aria-hidden="true" />
                                </button>
                            ) : null}
                        </div>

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
                                <Heart
                                    size={15}
                                    fill={filters.favouritesOnly ? 'currentColor' : 'none'}
                                    aria-hidden="true"
                                />
                                Favourites
                                <span className="chip__count">{favourites.length}</span>
                            </button>
                        </div>
                    </div>

                    <div className="filter-bar__row filter-bar__row--bottom">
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
                                const style = { '--chip-color': meta.color } as CSSProperties;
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
                        <p className="filter-count" role="status" aria-live="polite">
                            Showing <strong>{filteredPlaces.length}</strong> of {places.length} places
                        </p>
                    </div>
                </div>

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
                                onSchedule={onSchedule}
                                onOpenDetails={onOpenDetails}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="empty-state">
                        <div className="empty-state__icon" aria-hidden="true">
                            <SearchX size={26} />
                        </div>
                        <h3>
                            {filters.favouritesOnly && favourites.length === 0
                                ? 'No favourites saved yet'
                                : 'Nothing matches — yet'}
                        </h3>
                        <p>
                            {filters.favouritesOnly && favourites.length === 0
                                ? 'Tap the heart on any place to keep it here. Your favourites stay on this device, even offline.'
                                : 'Try a different search or loosen a filter. The whole shortlist is only a tap away.'}
                        </p>
                        <button type="button" className="btn btn--primary" onClick={clearFilters}>
                            Clear filters
                        </button>
                    </div>
                )}

                {activeFilterCount > 0 && filteredPlaces.length > 0 ? (
                    <div className="filter-footer">
                        <button type="button" className="text-link" onClick={clearFilters}>
                            <X size={15} aria-hidden="true" />
                            Clear {pluralize(activeFilterCount, 'filter', 'filters')}
                        </button>
                    </div>
                ) : null}
            </section>
        </div>
    );
}
