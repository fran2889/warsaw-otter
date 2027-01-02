/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import {
    BedDouble,
    BusFront,
    CalendarCheck,
    CalendarDays,
    CalendarRange,
    Clock,
    Footprints,
    Pencil,
    PlaneLanding,
    PlaneTakeoff,
    Plus,
    TriangleAlert,
    Wallet,
    X,
} from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import { useCity } from '../cities/CityContext';
import type { CityAirport } from '../cities/types';
import { CATEGORY_META, categoryStyle } from '../lib/categories';
import { formatCostRange } from '../lib/currency';
import { formatDayDate } from '../lib/dates';
import type { PlaceDateAdvice } from '../lib/dateStatus';
import { getPlaceDateStatus } from '../lib/dateStatus';
import { formatFlightRoute, formatFlightTimes } from '../lib/flights';
import { formatDuration, pluralize } from '../lib/format';
import { formatKm, type LegInfo } from '../lib/geo';
import type { DaySummary } from '../lib/itinerary';
import { entryEndMinutes, formatTimeRange, minutesToTime } from '../lib/schedule';
import type { Currency, DayId, DayMeta, ExchangeRate, Flight, Hotel, Place, ScheduleEntry } from '../types';
import { CostBadge } from './PlacePrimitives';

interface DayPlanColumnProps {
    day: DayId;
    date: string | null;
    summary: DaySummary;
    entries: ScheduleEntry[];
    placesById: Record<string, Place>;
    hotel: Hotel | null;
    flights: Flight[];
    currency: Currency;
    exchangeRate: ExchangeRate;
    overlapIds: Set<string>;
    readOnly?: boolean;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onOpenDetails: (placeId: string) => void;
    onExplore: () => void;
}

interface HotelLegConnectorProps {
    label: string;
    leg: LegInfo;
}

function HotelLegConnector({ label, leg }: HotelLegConnectorProps): ReactNode {
    return (
        <li className="timeline__connector-item">
            <div className="timeline__connector">
                <BedDouble size={14} aria-hidden="true" />
                <span>
                    {label} ·{' '}
                    {leg.walkable
                        ? `≈ ${leg.minutes} min walk (${formatKm(leg.routeKm)})`
                        : `${formatKm(leg.straightKm)} away — take transit or a ride`}
                </span>
            </div>
        </li>
    );
}

interface DayStatsProps {
    summary: DaySummary;
    currency: Currency;
    exchangeRate: ExchangeRate;
    label: string;
}

function DayStats({ summary, currency, exchangeRate, label }: DayStatsProps): ReactNode {
    return (
        <ul className="day-plan__stats" aria-label={label}>
            <li>
                <CalendarRange size={15} aria-hidden="true" />
                {pluralize(summary.stopCount, 'stop', 'stops')}
            </li>
            <li>
                <Wallet size={15} aria-hidden="true" />
                {formatCostRange(summary.minCost, summary.maxCost, currency, exchangeRate)}
            </li>
            {summary.stopCount > 0 ? (
                <li>
                    <Footprints size={15} aria-hidden="true" />≈ {summary.walkKm.toFixed(1)} km on foot
                </li>
            ) : null}
            {summary.transitHops > 0 ? (
                <li>
                    <BusFront size={15} aria-hidden="true" />
                    {pluralize(summary.transitHops, 'transit hop', 'transit hops')}
                </li>
            ) : null}
        </ul>
    );
}

interface DayPlanHeaderProps {
    day: DayId;
    date: string | null;
    meta: DayMeta;
    compact: boolean;
    summary: DaySummary;
    currency: Currency;
    exchangeRate: ExchangeRate;
}

function DayPlanHeader({ day, date, meta, compact, summary, currency, exchangeRate }: DayPlanHeaderProps): ReactNode {
    const dateLabel = date ? `${meta.label} · ${formatDayDate(date)}` : meta.label;
    const stats = (
        <DayStats summary={summary} currency={currency} exchangeRate={exchangeRate} label={`${meta.label} totals`} />
    );
    if (compact) {
        return (
            <header className="day-plan__head day-plan__head--compact">
                <h2 id={`day-${day}-heading`}>{dateLabel}</h2>
                {stats}
            </header>
        );
    }
    return (
        <header className="day-plan__head">
            <p className="eyebrow">{dateLabel}</p>
            <h2 id={`day-${day}-heading`}>{meta.title}</h2>
            <p className="day-plan__kicker">{meta.kicker}</p>
            <p className="day-plan__summary">{meta.summary}</p>
            {stats}
        </header>
    );
}

interface DayFlightsProps {
    day: DayId;
    date: string | null;
    flights: Flight[];
    airports: CityAirport[];
}

function DayFlights({ day, date, flights, airports }: DayFlightsProps): ReactNode {
    if (flights.length === 0) return null;
    const flightDayLabel = date ? formatDayDate(date) : `Day ${day}`;
    return (
        <div className="day-flights" role="group" aria-label={`Flights on ${flightDayLabel}`}>
            {flights.map(flight => {
                const FlightIcon = flight.direction === 'incoming' ? PlaneLanding : PlaneTakeoff;
                return (
                    <p key={flight.id} className={`day-flight day-flight--${flight.direction}`}>
                        <FlightIcon size={15} aria-hidden="true" />
                        <span className="day-flight__text">
                            <strong>
                                {flight.direction === 'incoming' ? 'Arrival' : 'Departure'} · {flight.flightNumber}
                            </strong>{' '}
                            <span>{formatFlightTimes(flight)}</span>
                            <small>{formatFlightRoute(flight, airports)}</small>
                        </span>
                    </p>
                );
            })}
        </div>
    );
}

function TimelineLeg({ leg }: { leg: LegInfo }): ReactNode {
    return (
        <div className={`timeline__connector${leg.walkable ? '' : ' timeline__connector--transit'}`}>
            {leg.walkable ? <Footprints size={14} aria-hidden="true" /> : <BusFront size={14} aria-hidden="true" />}
            <span>
                {leg.walkable
                    ? `≈ ${leg.minutes} min walk · ${formatKm(leg.routeKm)}`
                    : `${formatKm(leg.straightKm)} apart — hop on a tram or bus, or grab a Bolt`}
            </span>
        </div>
    );
}

function DateAdviceMessages({ advice }: { advice: PlaceDateAdvice }): ReactNode {
    return (
        <>
            {advice.messages.map(message => (
                <p key={message} className={`timeline__date-note timeline__date-note--${advice.status}`}>
                    {advice.status === 'good' ? (
                        <CalendarCheck size={13} aria-hidden="true" />
                    ) : (
                        <TriangleAlert size={13} aria-hidden="true" />
                    )}
                    {message}
                </p>
            ))}
        </>
    );
}

interface TimelineEntryProps {
    entry: ScheduleEntry;
    place: Place;
    leg: LegInfo | undefined;
    isOverlap: boolean;
    readOnly?: boolean;
    date: string | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onOpenDetails: (placeId: string) => void;
}

function TimelineEntry({
    entry,
    place,
    leg,
    isOverlap,
    readOnly = false,
    date,
    currency,
    exchangeRate,
    onOpenSchedule,
    onRemoveEntry,
    onOpenDetails,
}: TimelineEntryProps): ReactNode {
    const catMeta = CATEGORY_META[place.category];
    const CatIcon = catMeta.icon;
    const style = categoryStyle(catMeta);
    const end = entryEndMinutes(entry, place);
    const dateAdvice = getPlaceDateStatus(place, date);

    return (
        <li className="timeline__group" style={style}>
            {leg ? <TimelineLeg leg={leg} /> : null}

            <div className="timeline__item">
                <div className="timeline__time" aria-hidden="true">
                    <span className="timeline__start">{entry.time}</span>
                    <span className="timeline__end">
                        to {minutesToTime(end)}
                        {end >= 1440 ? ' +1' : ''}
                    </span>
                </div>

                <div className={`timeline__card${isOverlap ? ' has-overlap' : ''}`}>
                    <div className="timeline__card-top">
                        <span className="timeline__area">
                            <CatIcon size={13} strokeWidth={2.2} aria-hidden="true" />
                            {catMeta.label} · {place.area}
                        </span>
                        {readOnly ? null : (
                            <div className="timeline__tools">
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => onOpenSchedule(place.id)}
                                    aria-label={`Edit day and time for ${place.name}`}
                                    title="Edit day & time"
                                >
                                    <Pencil size={15} aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => onRemoveEntry(entry.id)}
                                    aria-label={`Remove ${place.name} from your plan`}
                                    title="Remove from plan"
                                >
                                    <X size={16} aria-hidden="true" />
                                </button>
                            </div>
                        )}
                    </div>

                    <h3 className="timeline__title">
                        <button type="button" className="timeline__title-btn" onClick={() => onOpenDetails(place.id)}>
                            {place.name}
                        </button>
                    </h3>

                    <p className="timeline__meta">
                        <span className="timeline__meta-item">
                            <Clock size={13} aria-hidden="true" />
                            {formatDuration(place.durationMin)}
                        </span>
                        <span className="timeline__meta-item">{formatTimeRange(entry, place)}</span>
                        <CostBadge place={place} currency={currency} exchangeRate={exchangeRate} small />
                    </p>

                    {place.eventDate ? (
                        <p className="timeline__event">
                            <CalendarDays size={13} aria-hidden="true" />
                            Fixed date: {place.eventDate}
                        </p>
                    ) : null}

                    <DateAdviceMessages advice={dateAdvice} />

                    {isOverlap ? (
                        <p className="timeline__warning">
                            <TriangleAlert size={13} aria-hidden="true" />
                            {readOnly ? 'Overlaps another stop.' : 'Overlaps another stop — tap the pencil to move it.'}
                        </p>
                    ) : null}
                </div>
            </div>
        </li>
    );
}

function DayEmptyState({
    day,
    date,
    readOnly = false,
    onExplore,
}: {
    day: DayId;
    date: string | null;
    readOnly?: boolean;
    onExplore: () => void;
}): ReactNode {
    const title = date ? `${formatDayDate(date)} is wide open` : `Day ${day} is wide open`;
    if (readOnly) {
        return (
            <div className="day-empty day-empty--readonly">
                <h3>{title}</h3>
                <p>Nothing is planned for this day in the shared trip.</p>
            </div>
        );
    }
    return (
        <div className="day-empty">
            <div className="day-empty__icon" aria-hidden="true">
                <Plus size={22} />
            </div>
            <h3>{title}</h3>
            <p>Add a stop from the shortlist or move something over from another day.</p>
            <button type="button" className="btn btn--primary btn--sm" onClick={onExplore}>
                Find places to add
            </button>
        </div>
    );
}

export function DayPlanColumn({
    day,
    date,
    summary,
    entries,
    placesById,
    hotel,
    flights,
    currency,
    exchangeRate,
    overlapIds,
    readOnly = false,
    onOpenSchedule,
    onRemoveEntry,
    onOpenDetails,
    onExplore,
}: DayPlanColumnProps): ReactNode {
    const city = useCity();
    const meta = city.getDayMeta(day);
    const isExtraDay = day > city.defaultDayCount;
    const dayEntries = entries.filter(entry => placesById[entry.placeId]);
    const compactHead = isExtraDay || dayEntries.length === 0;
    const legByTarget = new Map(summary.betweenLegs.map(item => [item.toPlaceId, item.leg]));

    const extraDayStyle: CSSProperties & { '--day-accent': string; '--day-soft': string } = {
        '--day-accent': 'var(--amber-ink)',
        '--day-soft': 'var(--amber-soft)',
    };

    return (
        <section
            className={`day-plan day-plan--${day}`}
            aria-labelledby={`day-${day}-heading`}
            style={isExtraDay ? extraDayStyle : undefined}
        >
            <DayPlanHeader
                day={day}
                date={date}
                meta={meta}
                compact={compactHead}
                summary={summary}
                currency={currency}
                exchangeRate={exchangeRate}
            />

            <DayFlights day={day} date={date} flights={flights} airports={city.airports} />

            {dayEntries.length === 0 ? (
                <DayEmptyState day={day} date={date} readOnly={readOnly} onExplore={onExplore} />
            ) : (
                <ol className="timeline">
                    {hotel && summary.startLeg ? (
                        <HotelLegConnector label="From your hotel" leg={summary.startLeg} />
                    ) : null}

                    {dayEntries.map(entry => {
                        const place = placesById[entry.placeId];
                        if (!place) return null;
                        return (
                            <TimelineEntry
                                key={entry.id}
                                entry={entry}
                                place={place}
                                leg={legByTarget.get(place.id)}
                                isOverlap={overlapIds.has(entry.id)}
                                readOnly={readOnly}
                                date={date}
                                currency={currency}
                                exchangeRate={exchangeRate}
                                onOpenSchedule={onOpenSchedule}
                                onRemoveEntry={onRemoveEntry}
                                onOpenDetails={onOpenDetails}
                            />
                        );
                    })}

                    {hotel && summary.endLeg ? (
                        <HotelLegConnector label="Back to your hotel" leg={summary.endLeg} />
                    ) : null}
                </ol>
            )}
        </section>
    );
}
