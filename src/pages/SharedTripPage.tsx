/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarRange, Download, Info, LoaderCircle, MapPin, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { useCity } from '../cities/CityContext';
import type { City } from '../cities/types';
import { DayPlanColumn } from '../components/DayPlanColumn';
import { FlightGroup } from '../components/FlightGroup';
import { HotelCard } from '../components/HotelCard';
import { Modal } from '../components/Modal';
import { PlaceDetailDialog } from '../components/PlaceDetailDialog';
import { PlanStatCards } from '../components/PlanStatCards';
import { formatTripDateRange, formatTripLength, getDayDate, getDayIds } from '../lib/dates';
import { getFlightPlanDate, sortFlights } from '../lib/flights';
import { pluralize } from '../lib/format';
import type { DaySummary } from '../lib/itinerary';
import { summarizeDay, summarizePlan } from '../lib/itinerary';
import { findOverlappingEntryIds, sortSchedule } from '../lib/schedule';
import {
    decodeShareTrip,
    describeShareError,
    hasTripData,
    type SharedTripData,
    type ShareMergeMode,
    type TripSnapshot,
} from '../lib/share';
import type { Currency, DayId, ExchangeRate, Flight, Place, ScheduleEntry, TabId } from '../types';

interface SharedTripPageProps {
    payload: string;
    localTrip: TripSnapshot;
    currency: Currency;
    exchangeRate: ExchangeRate;
    navigate: (tab: TabId) => void;
    onImport: (shared: SharedTripData, mode: ShareMergeMode) => void;
}

type DecodeState =
    { status: 'loading' } | { status: 'ready'; data: SharedTripData } | { status: 'error'; message: string };

function noop(): void {
    return undefined;
}

function describeDates(dates: SharedTripData['tripDates']): string {
    return dates ? `${formatTripDateRange(dates.startDate, dates.endDate)} · ${formatTripLength(dates)}` : 'No dates';
}

function describeSharedDates(data: SharedTripData): string {
    if (!data.includes.dates || !data.tripDates) return 'Not included';
    return describeDates(data.tripDates);
}

function describeHotel(name: string | null): string {
    return name ?? 'Not included';
}

function describeFlights(count: number, included: boolean): string {
    if (!included) return 'Not included';
    return pluralize(count, 'flight', 'flights');
}

function sharedPerDayHint(
    dayIds: DayId[],
    summary: { perDay: Record<number, DaySummary> },
    outsideCount: number
): string {
    const parts =
        dayIds.length <= 4
            ? dayIds.map(day => `Day ${day}: ${summary.perDay[day]?.stopCount ?? 0}`)
            : [`${pluralize(dayIds.length, 'day', 'days')} in this trip`];
    if (outsideCount > 0) parts.push(`${outsideCount} outside dates`);
    return parts.join(' · ');
}

function flightsByPlanDate(flights: Flight[]): Map<string, Flight[]> {
    const byDate = new Map<string, Flight[]>();
    for (const flight of sortFlights(flights)) {
        const date = getFlightPlanDate(flight);
        const existing = byDate.get(date);
        if (existing) existing.push(flight);
        else byDate.set(date, [flight]);
    }
    return byDate;
}

function overlapMap(
    schedule: ScheduleEntry[],
    dayIds: DayId[],
    placesById: Record<string, Place>
): Record<DayId, Set<string>> {
    const result: Record<DayId, Set<string>> = {};
    const allDays = new Set<DayId>([...dayIds, ...schedule.map(entry => entry.day)]);
    for (const day of allDays) {
        result[day] = findOverlappingEntryIds(schedule, day, placesById);
    }
    return result;
}

interface SharedBannerProps {
    city: City;
    data: SharedTripData;
    onImport: () => void;
}

function SharedBanner({ city, data, onImport }: SharedBannerProps): ReactNode {
    const dates = data.tripDates ? ` · ${formatTripDateRange(data.tripDates.startDate, data.tripDates.endDate)}` : '';
    return (
        <header className="page-head shared-head">
            <p className="eyebrow">
                <MapPin size={14} aria-hidden="true" />
                Shared trip
            </p>
            <h1>Shared trip</h1>
            <p className="page-head__lede">
                A read-only {city.name} itinerary{dates}, opened from a link. Nothing is saved on this device until you
                import it.
            </p>
            <div className="shared-banner">
                <button type="button" className="btn btn--primary btn--lg" onClick={onImport}>
                    <Download size={18} aria-hidden="true" />
                    Import to my trip
                </button>
                <p className="shared-banner__note">
                    <Info size={15} aria-hidden="true" />
                    Read-only — nothing is saved on this device yet
                </p>
            </div>
        </header>
    );
}

function SharedOutsideStops({
    entries,
    tripDates,
    placesById,
}: {
    entries: ScheduleEntry[];
    tripDates: SharedTripData['tripDates'];
    placesById: Record<string, Place>;
}): ReactNode {
    if (!tripDates || entries.length === 0) return null;
    return (
        <section className="outside-stops shared-outside" aria-labelledby="shared-outside-heading">
            <div className="section-head section-head--compact">
                <p className="eyebrow">Also in this plan</p>
                <h2 id="shared-outside-heading">Outside the shared trip dates</h2>
                <p className="section-head__lede">
                    These stops are in the link but fall outside{' '}
                    {formatTripDateRange(tripDates.startDate, tripDates.endDate)}.
                </p>
            </div>
            <ul className="outside-stops__list">
                {entries.map(entry => {
                    const place = placesById[entry.placeId];
                    if (!place) return null;
                    return (
                        <li key={entry.id} className="outside-stop">
                            <div className="outside-stop__text">
                                <strong>{place.name}</strong>
                                <span>
                                    <MapPin size={13} aria-hidden="true" />
                                    {place.area} · Day {entry.day} at {entry.time}
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

function hasSharedMeta(data: SharedTripData): boolean {
    if (data.includes.dates && data.tripDates) return true;
    if (data.includes.hotel && data.hotel) return true;
    return data.includes.flights && data.flights.length > 0;
}

function SharedMetaSection({ data }: { data: SharedTripData }): ReactNode {
    if (!hasSharedMeta(data)) return null;
    return (
        <section className="shared-meta" aria-labelledby="shared-meta-heading">
            <div className="section-head section-head--compact">
                <p className="eyebrow">Included with this trip</p>
                <h2 id="shared-meta-heading">Trip details</h2>
            </div>
            <div className="shared-meta__grid">
                {data.includes.dates && data.tripDates ? (
                    <div className="base-link-card shared-meta__card">
                        <span className="base-link-card__icon base-link-card__icon--dates" aria-hidden="true">
                            <CalendarRange size={20} />
                        </span>
                        <div className="base-link-card__text">
                            <p className="eyebrow">Trip dates</p>
                            <p className="base-link-card__title">{describeDates(data.tripDates)}</p>
                            <p className="base-link-card__sub">
                                Days below use these calendar dates, with closures and free days checked per stop.
                            </p>
                        </div>
                    </div>
                ) : null}
                {data.includes.hotel && data.hotel ? (
                    <HotelCard hotel={data.hotel} readOnly onOpenDialog={noop} onPickOnMap={noop} />
                ) : null}
                {data.includes.flights && data.flights.length > 0 ? (
                    <div className="shared-meta__flights">
                        <FlightGroup direction="incoming" flights={data.flights} readOnly />
                        <FlightGroup direction="outgoing" flights={data.flights} readOnly />
                    </div>
                ) : null}
            </div>
        </section>
    );
}

interface SharedImportDialogProps {
    local: TripSnapshot;
    shared: SharedTripData;
    onAdd: () => void;
    onReplace: () => void;
    onCancel: () => void;
}

function SharedImportDialog({ local, shared, onAdd, onReplace, onCancel }: SharedImportDialogProps): ReactNode {
    return (
        <Modal open onClose={onCancel} labelledBy="shared-import-title">
            <div className="modal__head">
                <div>
                    <p className="eyebrow">Shared trip</p>
                    <h2 id="shared-import-title" className="modal__title">
                        Import shared trip
                    </h2>
                </div>
                <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close import dialog">
                    <X size={19} aria-hidden="true" />
                </button>
            </div>
            <p className="modal__lede">
                This device already has a trip. Choose how to combine it with the shared plan — you can undo right after
                importing.
            </p>
            <div className="shared-compare">
                <div className="shared-compare__card">
                    <p className="eyebrow">On this device</p>
                    <ul>
                        <li>{pluralize(local.schedule.length, 'stop', 'stops')}</li>
                        <li>{describeDates(local.tripDates)}</li>
                        <li>Hotel: {local.hotel ? local.hotel.name : 'none'}</li>
                        <li>{pluralize(local.flights.length, 'flight', 'flights')}</li>
                    </ul>
                </div>
                <div className="shared-compare__card">
                    <p className="eyebrow">Shared trip</p>
                    <ul>
                        <li>{pluralize(shared.schedule.length, 'stop', 'stops')}</li>
                        <li>{describeSharedDates(shared)}</li>
                        <li>Hotel: {describeHotel(shared.hotel?.name ?? null)}</li>
                        <li>{describeFlights(shared.flights.length, shared.includes.flights)}</li>
                    </ul>
                </div>
            </div>
            <p className="form-hint">
                <strong>Add missing stops</strong> keeps your current stops and only fills gaps.{' '}
                <strong>Replace my trip</strong> uses the shared plan and dates, and replaces hotel or flights only when
                the link includes them.
            </p>
            <div className="modal__footer">
                <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={onReplace}>
                    Replace my trip
                </button>
                <div className="modal__footer-right">
                    <button type="button" className="btn btn--secondary" onClick={onCancel}>
                        Cancel
                    </button>
                    <button type="button" className="btn btn--primary" onClick={onAdd}>
                        Add missing stops
                    </button>
                </div>
            </div>
        </Modal>
    );
}

interface SharedTripReadyProps {
    data: SharedTripData;
    localTrip: TripSnapshot;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onImport: (shared: SharedTripData, mode: ShareMergeMode) => void;
}

function SharedTripReady({ data, localTrip, currency, exchangeRate, onImport }: SharedTripReadyProps): ReactNode {
    const city = useCity();
    const [detailPlaceId, setDetailPlaceId] = useState<string | null>(null);
    const [conflictOpen, setConflictOpen] = useState(false);

    const dayIds = useMemo(
        () => getDayIds(data.tripDates, data.schedule, city.defaultDayCount),
        [data.tripDates, data.schedule, city.defaultDayCount]
    );
    const summary = useMemo(
        () => summarizePlan(data.schedule, city.placesById, data.hotel, dayIds),
        [data.schedule, city.placesById, data.hotel, dayIds]
    );
    const sortedEntries = useMemo(() => sortSchedule(data.schedule), [data.schedule]);
    const overlaps = useMemo(
        () => overlapMap(data.schedule, dayIds, city.placesById),
        [data.schedule, dayIds, city.placesById]
    );
    const byDate = useMemo(() => flightsByPlanDate(data.flights), [data.flights]);
    const outsideEntries = useMemo(
        () => (data.tripDates ? sortedEntries.filter(entry => !dayIds.includes(entry.day)) : []),
        [data.tripDates, sortedEntries, dayIds]
    );
    const detailPlace = detailPlaceId ? city.placesById[detailPlaceId] : undefined;
    const detailEntry = detailPlace ? (data.schedule.find(entry => entry.placeId === detailPlace.id) ?? null) : null;

    const requestImport = (): void => {
        if (hasTripData(localTrip)) setConflictOpen(true);
        else onImport(data, 'replace');
    };
    const closeConflict = (): void => setConflictOpen(false);
    const importShared = (mode: ShareMergeMode): void => {
        setConflictOpen(false);
        onImport(data, mode);
    };
    const perDayHint = sharedPerDayHint(dayIds, summary, outsideEntries.length);

    return (
        <div className="page shared-page">
            <SharedBanner city={city} data={data} onImport={requestImport} />

            {data.skippedStops > 0 ? (
                <p className="shared-skipped-note" role="status">
                    <Info size={16} aria-hidden="true" />
                    {pluralize(data.skippedStops, 'stop', 'stops')} from this link{' '}
                    {data.skippedStops === 1 ? 'is' : 'are'} not available in this guide and{' '}
                    {data.skippedStops === 1 ? 'was' : 'were'} skipped.
                </p>
            ) : null}

            <PlanStatCards
                summary={summary}
                perDayHint={perDayHint}
                currency={currency}
                exchangeRate={exchangeRate}
                hotel={data.hotel}
            />

            <div className="plan-days">
                {dayIds.map(day => {
                    const date = getDayDate(data.tripDates, day);
                    return (
                        <DayPlanColumn
                            key={day}
                            day={day}
                            date={date}
                            summary={
                                summary.perDay[day] ?? summarizeDay(data.schedule, day, city.placesById, data.hotel)
                            }
                            entries={sortedEntries.filter(entry => entry.day === day)}
                            placesById={city.placesById}
                            hotel={data.hotel}
                            flights={date ? (byDate.get(date) ?? []) : []}
                            currency={currency}
                            exchangeRate={exchangeRate}
                            overlapIds={overlaps[day] ?? EMPTY_OVERLAP_IDS}
                            readOnly
                            onOpenSchedule={noop}
                            onRemoveEntry={noop}
                            onOpenDetails={setDetailPlaceId}
                            onExplore={noop}
                        />
                    );
                })}
            </div>

            <SharedOutsideStops entries={outsideEntries} tripDates={data.tripDates} placesById={city.placesById} />

            <SharedMetaSection data={data} />

            {detailPlace ? (
                <PlaceDetailDialog
                    key={detailPlace.id}
                    place={detailPlace}
                    isFavourite={false}
                    scheduleEntry={detailEntry}
                    tripDates={data.tripDates}
                    hotel={data.hotel}
                    currency={currency}
                    exchangeRate={exchangeRate}
                    readOnly
                    onClose={() => setDetailPlaceId(null)}
                    onToggleFavourite={noop}
                    onQuickAdd={noop}
                    onSchedule={noop}
                    onShowOnMap={noop}
                />
            ) : null}

            {conflictOpen ? (
                <SharedImportDialog
                    local={localTrip}
                    shared={data}
                    onAdd={() => importShared('add')}
                    onReplace={() => importShared('replace')}
                    onCancel={closeConflict}
                />
            ) : null}
        </div>
    );
}

const EMPTY_OVERLAP_IDS = new Set<string>();

export function SharedTripPage({
    payload,
    localTrip,
    currency,
    exchangeRate,
    navigate,
    onImport,
}: SharedTripPageProps): ReactNode {
    const city = useCity();
    const [state, setState] = useState<DecodeState>({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        setState({ status: 'loading' });
        decodeShareTrip(payload, city)
            .then(data => {
                if (!cancelled) setState({ status: 'ready', data });
            })
            .catch((error: unknown) => {
                if (!cancelled) setState({ status: 'error', message: describeShareError(error) });
            });
        return (): void => {
            cancelled = true;
        };
    }, [payload, city]);

    if (state.status === 'loading') {
        return (
            <div className="page shared-page">
                <div className="page-loading" role="status">
                    <LoaderCircle size={20} className="spin" aria-hidden="true" />
                    Opening shared trip…
                </div>
            </div>
        );
    }

    if (state.status === 'error') {
        return (
            <div className="page shared-page">
                <header className="page-head shared-head">
                    <p className="eyebrow">
                        <MapPin size={14} aria-hidden="true" />
                        Shared trip
                    </p>
                    <h1>This shared link can’t be opened</h1>
                    <p className="page-head__lede" role="alert">
                        {state.message}
                    </p>
                    <div className="shared-banner">
                        <button type="button" className="btn btn--primary" onClick={() => navigate('plan')}>
                            Open my plan
                        </button>
                    </div>
                </header>
            </div>
        );
    }

    return (
        <SharedTripReady
            data={state.data}
            localTrip={localTrip}
            currency={currency}
            exchangeRate={exchangeRate}
            onImport={onImport}
        />
    );
}
