import {
    ArrowLeft,
    BedDouble,
    CalendarCheck,
    CalendarPlus,
    Coins,
    Crosshair,
    Heart,
    Info,
    MapPin,
    Navigation,
    Search,
    X,
} from 'lucide-react';
import { type CSSProperties, useEffect, useMemo, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { MapView } from '../components/MapView';
import { CATEGORY_LIST, CATEGORY_META } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayReference } from '../lib/dates';
import { formatDuration, pluralize } from '../lib/format';
import { distanceFromHotel } from '../lib/itinerary';
import { DEFAULT_EXPLORE_FILTERS, filterPlaces } from '../lib/placeFilters';
import type { Currency, ExchangeRate, ExploreFilters, Hotel, Place, ScheduleEntry, TripDates } from '../types';

interface MapPageProps {
    favourites: string[];
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    filters: ExploreFilters;
    onFiltersChange: (next: ExploreFilters) => void;
    pickMode: boolean;
    pinning: boolean;
    initialPlaceId: string | null;
    onToggleFavourite: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onOpenDetails: (placeId: string) => void;
    onOpenTrip: () => void;
    onCancelPick: () => void;
    onPickCoordinate: (lat: number, lng: number) => void;
}

export function MapPage({
    favourites,
    schedule,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    filters,
    onFiltersChange,
    pickMode,
    pinning,
    initialPlaceId,
    onToggleFavourite,
    onSchedule,
    onOpenDetails,
    onOpenTrip,
    onCancelPick,
    onPickCoordinate,
}: MapPageProps) {
    const city = useCity();
    const places = city.places;
    const [selectedId, setSelectedId] = useState<string | null>(initialPlaceId);

    useEffect(() => {
        if (initialPlaceId) setSelectedId(initialPlaceId);
    }, [initialPlaceId]);

    useEffect(() => {
        if (pickMode) setSelectedId(null);
    }, [pickMode]);

    const favouriteSet = useMemo(() => new Set(favourites), [favourites]);
    const scheduleByPlace = useMemo(() => new Map(schedule.map(entry => [entry.placeId, entry])), [schedule]);

    const visiblePlaces = useMemo(
        () => filterPlaces(places, filters, { favouriteIds: favouriteSet, currency, exchangeRate }),
        [places, filters, favouriteSet, currency, exchangeRate]
    );

    useEffect(() => {
        if (selectedId && !visiblePlaces.some(place => place.id === selectedId)) {
            setSelectedId(null);
        }
    }, [visiblePlaces, selectedId]);

    const selectedPlace = useMemo(
        () => visiblePlaces.find(place => place.id === selectedId) ?? null,
        [visiblePlaces, selectedId]
    );
    const selectedEntry = selectedPlace ? scheduleByPlace.get(selectedPlace.id) : undefined;
    const selectedMeta = selectedPlace ? CATEGORY_META[selectedPlace.category] : null;
    const SelectedIcon = selectedMeta?.icon;
    const selectedFromHotel = selectedPlace ? distanceFromHotel(hotel, selectedPlace) : null;

    const patchFilters = (patch: Partial<ExploreFilters>) => {
        onFiltersChange({ ...filters, ...patch });
    };

    const clearMapFilters = () => {
        onFiltersChange({ ...DEFAULT_EXPLORE_FILTERS });
    };

    const selectedStyle = selectedMeta
        ? ({
              '--cat-color': selectedMeta.color,
              '--cat-soft': selectedMeta.soft,
              '--cat-ink': selectedMeta.ink,
          } as CSSProperties)
        : undefined;

    return (
        <div className="page map-page">
            <header className="page-head">
                <p className="eyebrow">
                    <MapPin size={14} aria-hidden="true" />
                    Find your way
                </p>
                <h1>The map</h1>
                <p className="page-head__lede">
                    All {places.length} places on one canvas, colour-coded by mood. Pin your hotel, tap a marker for
                    details and add stops to your plan without leaving the map.
                </p>
            </header>

            {pickMode ? (
                <div className="pick-banner" role="status">
                    <span className="pick-banner__icon" aria-hidden="true">
                        <Crosshair size={19} />
                    </span>
                    <div className="pick-banner__text">
                        <strong>Drop your hotel pin</strong>
                        <span>
                            Click or tap anywhere on the map. We’ll look up the address and save it as your base.
                        </span>
                    </div>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={onCancelPick}>
                        Cancel
                    </button>
                </div>
            ) : null}

            <div className="filter-bar map-toolbar" role="search" aria-label="Search and filter map places">
                <div className="filter-bar__row">
                    <div className="search-field">
                        <Search size={18} aria-hidden="true" />
                        <input
                            id="map-place-search"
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
                            Free entry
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
                    <div className="map-toolbar__status">
                        <p className="filter-count" role="status" aria-live="polite">
                            Showing <strong>{visiblePlaces.length}</strong> of {places.length} places on the map
                        </p>
                        {visiblePlaces.length < places.length ? (
                            <button type="button" className="text-link" onClick={clearMapFilters}>
                                Clear map filters
                            </button>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="map-layout">
                <MapView
                    places={visiblePlaces}
                    selectedId={selectedId}
                    favouriteIds={favourites}
                    hotel={hotel}
                    pickMode={pickMode}
                    pinning={pinning}
                    onSelect={setSelectedId}
                    onPickCoordinate={onPickCoordinate}
                />

                <aside className="map-side" aria-label="Places on the map">
                    {hotel ? (
                        <div className="map-hotel-note">
                            <span className="map-hotel-note__icon" aria-hidden="true">
                                <BedDouble size={17} />
                            </span>
                            <div className="map-hotel-note__text">
                                <span className="eyebrow">Your hotel</span>
                                <strong>{hotel.name}</strong>
                            </div>
                            <button type="button" className="text-link" onClick={onOpenTrip}>
                                Trip
                            </button>
                        </div>
                    ) : null}

                    {selectedPlace && selectedMeta ? (
                        <article className="map-selected" style={selectedStyle}>
                            <div className="map-selected__top">
                                <div className="map-selected__badges">
                                    <span className="badge badge--category">
                                        {SelectedIcon ? (
                                            <SelectedIcon size={13} strokeWidth={2.2} aria-hidden="true" />
                                        ) : null}
                                        {selectedMeta.label}
                                    </span>
                                    <span className={`cost-badge cost-badge--${selectedPlace.costKind}`}>
                                        {convertMoneyText(selectedPlace.costLabel, currency, exchangeRate)}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    className={`icon-btn heart-btn${favouriteSet.has(selectedPlace.id) ? ' is-active' : ''}`}
                                    aria-pressed={favouriteSet.has(selectedPlace.id)}
                                    aria-label={
                                        favouriteSet.has(selectedPlace.id)
                                            ? `Remove ${selectedPlace.name} from favourites`
                                            : `Save ${selectedPlace.name} to favourites`
                                    }
                                    onClick={() => onToggleFavourite(selectedPlace.id)}
                                >
                                    <Heart
                                        size={18}
                                        fill={favouriteSet.has(selectedPlace.id) ? 'currentColor' : 'none'}
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>

                            <h2 className="map-selected__title">{selectedPlace.name}</h2>
                            <p className="map-selected__meta">
                                {selectedPlace.area} ·{' '}
                                {selectedPlace.eventDate ?? formatDuration(selectedPlace.durationMin)} ·{' '}
                                {convertMoneyText(selectedPlace.costLabel, currency, exchangeRate)}
                            </p>
                            <p className="map-selected__summary">{selectedPlace.summary}</p>

                            {selectedFromHotel ? (
                                <p className="map-selected__note">
                                    <Navigation size={14} aria-hidden="true" />
                                    {selectedFromHotel.walkable
                                        ? `${selectedFromHotel.minutes} min walk from your hotel (${selectedFromHotel.km.toFixed(1)} km)`
                                        : `${selectedFromHotel.km.toFixed(1)} km from your hotel`}
                                </p>
                            ) : null}

                            {selectedEntry ? (
                                <p className="map-selected__planned">
                                    <CalendarCheck size={15} aria-hidden="true" />
                                    Planned for {formatDayReference(selectedEntry.day, tripDates)} at{' '}
                                    {selectedEntry.time}
                                </p>
                            ) : null}

                            <div className="map-selected__actions">
                                <button
                                    type="button"
                                    className="btn btn--primary btn--sm"
                                    onClick={() => onSchedule(selectedPlace.id)}
                                >
                                    {selectedEntry ? (
                                        <CalendarCheck size={15} aria-hidden="true" />
                                    ) : (
                                        <CalendarPlus size={15} aria-hidden="true" />
                                    )}
                                    {selectedEntry ? 'Edit plan' : 'Add to plan'}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn--secondary btn--sm"
                                    onClick={() => onOpenDetails(selectedPlace.id)}
                                >
                                    <Info size={15} aria-hidden="true" />
                                    Full details
                                </button>
                            </div>

                            <button
                                type="button"
                                className="text-link map-selected__back"
                                onClick={() => setSelectedId(null)}
                            >
                                <ArrowLeft size={14} aria-hidden="true" />
                                Back to all places
                            </button>
                        </article>
                    ) : (
                        <section className="map-list-card" aria-labelledby="map-list-heading">
                            <div className="map-list-card__head">
                                <div>
                                    <p className="eyebrow">On the map</p>
                                    <h2 id="map-list-heading">Places to explore</h2>
                                </div>
                                <span className="map-list-card__count">
                                    {pluralize(visiblePlaces.length, 'place', 'places')}
                                </span>
                            </div>

                            {visiblePlaces.length > 0 ? (
                                <ul className="map-list">
                                    {visiblePlaces.map((place: Place) => {
                                        const meta = CATEGORY_META[place.category];
                                        const Icon = meta.icon;
                                        const entry = scheduleByPlace.get(place.id);
                                        const favourite = favouriteSet.has(place.id);
                                        return (
                                            <li key={place.id}>
                                                <button
                                                    type="button"
                                                    className="map-list-item"
                                                    onClick={() => setSelectedId(place.id)}
                                                >
                                                    <span
                                                        className="map-list-item__icon"
                                                        style={{ background: meta.soft, color: meta.ink }}
                                                        aria-hidden="true"
                                                    >
                                                        <Icon size={16} />
                                                    </span>
                                                    <span className="map-list-item__text">
                                                        <strong>{place.name}</strong>
                                                        <small>
                                                            {place.area} ·{' '}
                                                            {place.eventDate ? `${place.eventDate} · ` : ''}
                                                            {convertMoneyText(place.costLabel, currency, exchangeRate)}
                                                            {entry
                                                                ? ` · ${formatDayReference(entry.day, tripDates)}, ${entry.time}`
                                                                : ''}
                                                        </small>
                                                    </span>
                                                    {favourite ? (
                                                        <Heart
                                                            size={15}
                                                            className="map-list-item__heart"
                                                            fill="currentColor"
                                                            aria-label="Favourite"
                                                        />
                                                    ) : null}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <div className="map-list-empty">
                                    <p>No places match these filters.</p>
                                    <button
                                        type="button"
                                        className="btn btn--secondary btn--sm"
                                        onClick={clearMapFilters}
                                    >
                                        Clear map filters
                                    </button>
                                </div>
                            )}
                        </section>
                    )}
                </aside>
            </div>
        </div>
    );
}
