/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { ArrowLeft, BedDouble, CalendarCheck, Heart, Info, MapPin, Navigation } from 'lucide-react';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { MapView } from '../components/MapView';
import { PlaceFilterBar } from '../components/PlaceFilterBar';
import { CategoryBadge, CostBadge, FavouriteButton, PlanActions } from '../components/PlacePrimitives';
import { usePlaceFilters } from '../hooks/usePlaceFilters';
import type { CategoryMeta } from '../lib/categories';
import { CATEGORY_META, categoryStyle } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayReference } from '../lib/dates';
import { formatDuration, pluralize } from '../lib/format';
import { distanceFromHotel, formatHotelDistance } from '../lib/itinerary';
import { prefersReducedMotion } from '../lib/motion';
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
    pendingPick: { lat: number; lng: number } | null;
    pinning: boolean;
    initialPlaceId: string | null;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onOpenDetails: (placeId: string) => void;
    onOpenTrip: () => void;
    onOpenHotelDialog: () => void;
    onCancelPick: () => void;
    onPickCoordinate: (lat: number, lng: number) => void;
    onConfirmPick: () => void;
    onChooseAnotherSpot: () => void;
}

function HotelMapNote({
    hotel,
    onOpenTrip,
    onOpenHotelDialog,
}: {
    hotel: Hotel | null;
    onOpenTrip: () => void;
    onOpenHotelDialog: () => void;
}): ReactNode {
    if (!hotel) {
        return (
            <div className="map-hotel-note map-hotel-note--empty">
                <span className="map-hotel-note__icon" aria-hidden="true">
                    <BedDouble size={17} />
                </span>
                <div className="map-hotel-note__text">
                    <span className="eyebrow">Your base</span>
                    <strong>No hotel pinned yet</strong>
                </div>
                <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenHotelDialog}>
                    Pin your hotel
                </button>
            </div>
        );
    }
    return (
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
    );
}

interface SelectedPlacePanelProps {
    place: Place;
    meta: CategoryMeta;
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    favouriteSet: Set<string>;
    scheduleByPlace: Map<string, ScheduleEntry>;
    panelRef: RefObject<HTMLElement | null>;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onOpenDetails: (placeId: string) => void;
    onBack: () => void;
}

function SelectedPlacePanel({
    place,
    meta,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    favouriteSet,
    scheduleByPlace,
    panelRef,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onOpenDetails,
    onBack,
}: SelectedPlacePanelProps): ReactNode {
    const entry = scheduleByPlace.get(place.id);
    const fromHotel = distanceFromHotel(hotel, place);
    const style = categoryStyle(meta);
    return (
        <article className="map-selected" style={style} ref={panelRef}>
            <div className="map-selected__top">
                <div className="map-selected__badges">
                    <CategoryBadge meta={meta} />
                    <CostBadge place={place} currency={currency} exchangeRate={exchangeRate} />
                </div>
                <FavouriteButton
                    place={place}
                    isFavourite={favouriteSet.has(place.id)}
                    onToggle={onToggleFavourite}
                    size={18}
                />
            </div>

            <h2 className="map-selected__title">{place.name}</h2>
            <p className="map-selected__meta">
                {place.area} · {place.eventDate ?? formatDuration(place.durationMin)} ·{' '}
                {convertMoneyText(place.costLabel, currency, exchangeRate)}
            </p>
            <p className="map-selected__summary">{place.summary}</p>

            {fromHotel ? (
                <p className="map-selected__note">
                    <Navigation size={14} aria-hidden="true" />
                    {formatHotelDistance(fromHotel, {
                        fromLabel: 'your hotel',
                        includeWalkDistance: true,
                    })}
                </p>
            ) : null}

            {entry ? (
                <p className="map-selected__planned">
                    <CalendarCheck size={15} aria-hidden="true" />
                    Planned for {formatDayReference(entry.day, tripDates)} at {entry.time}
                </p>
            ) : null}

            <div className="map-selected__actions">
                <PlanActions
                    variant="map"
                    place={place}
                    scheduleEntry={entry}
                    tripDates={tripDates}
                    onQuickAdd={onQuickAdd}
                    onSchedule={onSchedule}
                />
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => onOpenDetails(place.id)}>
                    <Info size={15} aria-hidden="true" />
                    Full details
                </button>
            </div>

            <button type="button" className="text-link map-selected__back" onClick={onBack}>
                <ArrowLeft size={14} aria-hidden="true" />
                Back to all places
            </button>
        </article>
    );
}

interface MapListCardProps {
    visiblePlaces: Place[];
    scheduleByPlace: Map<string, ScheduleEntry>;
    favouriteSet: Set<string>;
    tripDates: TripDates | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onSelect: (placeId: string) => void;
    onClearFilters: () => void;
}

function MapListCard({
    visiblePlaces,
    scheduleByPlace,
    favouriteSet,
    tripDates,
    currency,
    exchangeRate,
    onSelect,
    onClearFilters,
}: MapListCardProps): ReactNode {
    return (
        <section className="map-list-card" aria-labelledby="map-list-heading">
            <div className="map-list-card__head">
                <div>
                    <p className="eyebrow">On the map</p>
                    <h2 id="map-list-heading">Places to explore</h2>
                </div>
                <span className="map-list-card__count">{pluralize(visiblePlaces.length, 'place', 'places')}</span>
            </div>

            {visiblePlaces.length > 0 ? (
                <ul className="map-list">
                    {visiblePlaces.map(place => {
                        const meta = CATEGORY_META[place.category];
                        const Icon = meta.icon;
                        const entry = scheduleByPlace.get(place.id);
                        const favourite = favouriteSet.has(place.id);
                        return (
                            <li key={place.id}>
                                <button type="button" className="map-list-item" onClick={() => onSelect(place.id)}>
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
                                            {place.area} · {place.eventDate ? `${place.eventDate} · ` : ''}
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
                    <button type="button" className="btn btn--secondary btn--sm" onClick={onClearFilters}>
                        Clear map filters
                    </button>
                </div>
            )}
        </section>
    );
}

interface MapSidePanelProps {
    selectedPlace: Place | null;
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    favouriteSet: Set<string>;
    scheduleByPlace: Map<string, ScheduleEntry>;
    visiblePlaces: Place[];
    panelRef: RefObject<HTMLElement | null>;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onOpenDetails: (placeId: string) => void;
    onSelect: (placeId: string | null) => void;
    onClearFilters: () => void;
}

function MapSidePanel({
    selectedPlace,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    favouriteSet,
    scheduleByPlace,
    visiblePlaces,
    panelRef,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onOpenDetails,
    onSelect,
    onClearFilters,
}: MapSidePanelProps): ReactNode {
    if (selectedPlace) {
        return (
            <SelectedPlacePanel
                place={selectedPlace}
                meta={CATEGORY_META[selectedPlace.category]}
                tripDates={tripDates}
                hotel={hotel}
                currency={currency}
                exchangeRate={exchangeRate}
                favouriteSet={favouriteSet}
                scheduleByPlace={scheduleByPlace}
                panelRef={panelRef}
                onToggleFavourite={onToggleFavourite}
                onQuickAdd={onQuickAdd}
                onSchedule={onSchedule}
                onOpenDetails={onOpenDetails}
                onBack={() => onSelect(null)}
            />
        );
    }
    return (
        <MapListCard
            visiblePlaces={visiblePlaces}
            scheduleByPlace={scheduleByPlace}
            favouriteSet={favouriteSet}
            tripDates={tripDates}
            currency={currency}
            exchangeRate={exchangeRate}
            onSelect={onSelect}
            onClearFilters={onClearFilters}
        />
    );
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
    pendingPick,
    pinning,
    initialPlaceId,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onOpenDetails,
    onOpenTrip,
    onOpenHotelDialog,
    onCancelPick,
    onPickCoordinate,
    onConfirmPick,
    onChooseAnotherSpot,
}: MapPageProps): ReactNode {
    const city = useCity();
    const places = city.places;
    const [selectedId, setSelectedId] = useState<string | null>(initialPlaceId);
    const selectedPanelRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (initialPlaceId) setSelectedId(initialPlaceId);
    }, [initialPlaceId]);

    useEffect(() => {
        if (pickMode) setSelectedId(null);
    }, [pickMode]);

    const {
        favouriteSet,
        scheduleByPlace,
        plannedIds,
        filteredPlaces: visiblePlaces,
        activeFilterCount,
        patchFilters,
        clearFilters: clearMapFilters,
    } = usePlaceFilters({
        places,
        favourites,
        schedule,
        filters,
        currency,
        exchangeRate,
        onFiltersChange,
    });

    useEffect(() => {
        if (selectedId && !visiblePlaces.some(place => place.id === selectedId)) {
            setSelectedId(null);
        }
    }, [visiblePlaces, selectedId]);

    const selectedPlace = useMemo(
        () => visiblePlaces.find(place => place.id === selectedId) ?? null,
        [visiblePlaces, selectedId]
    );

    useEffect(() => {
        if (!selectedId) return;
        if (!window.matchMedia('(max-width: 1000px)').matches) return;
        const panel = selectedPanelRef.current;
        if (!panel) return;
        const rect = panel.getBoundingClientRect();
        const offscreen = rect.top < 0 || rect.bottom > window.innerHeight;
        if (!offscreen) return;
        panel.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }, [selectedId]);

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

            <PlaceFilterBar
                variant="map"
                searchId="map-search"
                searchAriaLabel="Search places on the map"
                searchClearLabel="Clear map search"
                filters={filters}
                places={places}
                filteredCount={visiblePlaces.length}
                favouritesCount={favourites.length}
                plannedCount={plannedIds.size}
                activeFilterCount={activeFilterCount}
                patchFilters={patchFilters}
                onClearFilters={clearMapFilters}
            />

            <div className="map-layout">
                <MapView
                    places={visiblePlaces}
                    selectedId={selectedId}
                    favouriteIds={favourites}
                    hotel={hotel}
                    pickMode={pickMode}
                    pendingPick={pendingPick}
                    pinning={pinning}
                    onSelect={setSelectedId}
                    onPickCoordinate={onPickCoordinate}
                    onConfirmPick={onConfirmPick}
                    onChooseAnotherSpot={onChooseAnotherSpot}
                    onCancelPick={onCancelPick}
                    onHotelClick={onOpenHotelDialog}
                />

                <aside className="map-side" aria-label="Places on the map">
                    <HotelMapNote hotel={hotel} onOpenTrip={onOpenTrip} onOpenHotelDialog={onOpenHotelDialog} />
                    <MapSidePanel
                        selectedPlace={selectedPlace}
                        tripDates={tripDates}
                        hotel={hotel}
                        currency={currency}
                        exchangeRate={exchangeRate}
                        favouriteSet={favouriteSet}
                        scheduleByPlace={scheduleByPlace}
                        visiblePlaces={visiblePlaces}
                        panelRef={selectedPanelRef}
                        onToggleFavourite={onToggleFavourite}
                        onQuickAdd={onQuickAdd}
                        onSchedule={onSchedule}
                        onOpenDetails={onOpenDetails}
                        onSelect={setSelectedId}
                        onClearFilters={clearMapFilters}
                    />
                </aside>
            </div>
        </div>
    );
}
