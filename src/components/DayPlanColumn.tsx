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
import type { CSSProperties } from 'react';

import { useCity } from '../cities/CityContext';
import { CATEGORY_META } from '../lib/categories';
import { convertMoneyText, formatCostRange } from '../lib/currency';
import { formatDayDate } from '../lib/dates';
import { getPlaceDateStatus } from '../lib/dateStatus';
import { formatFlightRoute, formatFlightTimes } from '../lib/flights';
import { formatDuration, pluralize } from '../lib/format';
import { formatKm } from '../lib/geo';
import type { DaySummary } from '../lib/itinerary';
import { entryEndMinutes, formatTimeRange, minutesToTime } from '../lib/schedule';
import type { Currency, DayId, ExchangeRate, Flight, Hotel, Place, ScheduleEntry } from '../types';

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
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onOpenDetails: (placeId: string) => void;
    onExplore: () => void;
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
    onOpenSchedule,
    onRemoveEntry,
    onOpenDetails,
    onExplore,
}: DayPlanColumnProps) {
    const city = useCity();
    const meta = city.getDayMeta(day);
    const dayEntries = entries.filter(entry => placesById[entry.placeId]);
    const legByTarget = new Map(summary.betweenLegs.map(item => [item.toPlaceId, item.leg]));

    return (
        <section
            className={`day-plan day-plan--${day}`}
            aria-labelledby={`day-${day}-heading`}
            style={
                day > 2
                    ? ({
                          '--day-accent': 'var(--amber-ink)',
                          '--day-soft': 'var(--amber-soft)',
                      } as CSSProperties)
                    : undefined
            }
        >
            <header className="day-plan__head">
                <p className="eyebrow">{date ? `${meta.label} · ${formatDayDate(date)}` : meta.label}</p>
                <h2 id={`day-${day}-heading`}>{meta.title}</h2>
                <p className="day-plan__kicker">{meta.kicker}</p>
                <p className="day-plan__summary">{meta.summary}</p>
                <ul className="day-plan__stats" aria-label={`${meta.label} totals`}>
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
            </header>

            {flights.length > 0 ? (
                <div
                    className="day-flights"
                    role="group"
                    aria-label={`Flights on ${date ? formatDayDate(date) : `Day ${day}`}`}
                >
                    {flights.map(flight => {
                        const FlightIcon = flight.direction === 'incoming' ? PlaneLanding : PlaneTakeoff;
                        return (
                            <p key={flight.id} className={`day-flight day-flight--${flight.direction}`}>
                                <FlightIcon size={15} aria-hidden="true" />
                                <span className="day-flight__text">
                                    <strong>
                                        {flight.direction === 'incoming' ? 'Arrival' : 'Departure'} ·{' '}
                                        {flight.flightNumber}
                                    </strong>{' '}
                                    <span>{formatFlightTimes(flight)}</span>
                                    <small>{formatFlightRoute(flight, city.airports)}</small>
                                </span>
                            </p>
                        );
                    })}
                </div>
            ) : null}

            {dayEntries.length === 0 ? (
                <div className="day-empty">
                    <div className="day-empty__icon" aria-hidden="true">
                        <Plus size={22} />
                    </div>
                    <h3>{date ? `${formatDayDate(date)} is wide open` : `Day ${day} is wide open`}</h3>
                    <p>Add a stop from the shortlist or move something over from another day.</p>
                    <button type="button" className="btn btn--primary btn--sm" onClick={onExplore}>
                        Find places to add
                    </button>
                </div>
            ) : (
                <ol className="timeline">
                    {hotel && summary.startLeg ? (
                        <li className="timeline__connector-item">
                            <div className="timeline__connector">
                                <BedDouble size={14} aria-hidden="true" />
                                <span>
                                    From your hotel ·{' '}
                                    {summary.startLeg.walkable
                                        ? `≈ ${summary.startLeg.minutes} min walk (${formatKm(summary.startLeg.routeKm)})`
                                        : `${formatKm(summary.startLeg.straightKm)} away — take transit or a ride`}
                                </span>
                            </div>
                        </li>
                    ) : null}

                    {dayEntries.map(entry => {
                        const place = placesById[entry.placeId];
                        if (!place) return null;
                        const catMeta = CATEGORY_META[place.category];
                        const CatIcon = catMeta.icon;
                        const style = {
                            '--cat-color': catMeta.color,
                            '--cat-soft': catMeta.soft,
                            '--cat-ink': catMeta.ink,
                        } as CSSProperties;
                        const leg = legByTarget.get(place.id);
                        const end = entryEndMinutes(entry, place);
                        const isOverlap = overlapIds.has(entry.id);
                        const dateAdvice = getPlaceDateStatus(place, date);

                        return (
                            <li key={entry.id} className="timeline__group" style={style}>
                                {leg ? (
                                    <div
                                        className={`timeline__connector${leg.walkable ? '' : ' timeline__connector--transit'}`}
                                    >
                                        {leg.walkable ? (
                                            <Footprints size={14} aria-hidden="true" />
                                        ) : (
                                            <BusFront size={14} aria-hidden="true" />
                                        )}
                                        <span>
                                            {leg.walkable
                                                ? `≈ ${leg.minutes} min walk · ${formatKm(leg.routeKm)}`
                                                : `${formatKm(leg.straightKm)} apart — hop on a tram or bus, or grab a Bolt`}
                                        </span>
                                    </div>
                                ) : null}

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
                                        </div>

                                        <h3 className="timeline__title">
                                            <button
                                                type="button"
                                                className="timeline__title-btn"
                                                onClick={() => onOpenDetails(place.id)}
                                            >
                                                {place.name}
                                            </button>
                                        </h3>

                                        <p className="timeline__meta">
                                            <span className="timeline__meta-item">
                                                <Clock size={13} aria-hidden="true" />
                                                {formatDuration(place.durationMin)}
                                            </span>
                                            <span className="timeline__meta-item">{formatTimeRange(entry, place)}</span>
                                            <span
                                                className={`cost-badge cost-badge--${place.costKind} cost-badge--small`}
                                            >
                                                {convertMoneyText(place.costLabel, currency, exchangeRate)}
                                            </span>
                                        </p>

                                        {place.eventDate ? (
                                            <p className="timeline__event">
                                                <CalendarDays size={13} aria-hidden="true" />
                                                Fixed date: {place.eventDate}
                                            </p>
                                        ) : null}

                                        {dateAdvice.messages.map(message => (
                                            <p
                                                key={message}
                                                className={`timeline__date-note timeline__date-note--${dateAdvice.status}`}
                                            >
                                                {dateAdvice.status === 'good' ? (
                                                    <CalendarCheck size={13} aria-hidden="true" />
                                                ) : (
                                                    <TriangleAlert size={13} aria-hidden="true" />
                                                )}
                                                {message}
                                            </p>
                                        ))}

                                        {isOverlap ? (
                                            <p className="timeline__warning">
                                                <TriangleAlert size={13} aria-hidden="true" />
                                                Overlaps another stop — tap the pencil to move it.
                                            </p>
                                        ) : null}
                                    </div>
                                </div>
                            </li>
                        );
                    })}

                    {hotel && summary.endLeg ? (
                        <li className="timeline__connector-item">
                            <div className="timeline__connector">
                                <BedDouble size={14} aria-hidden="true" />
                                <span>
                                    Back to your hotel ·{' '}
                                    {summary.endLeg.walkable
                                        ? `≈ ${summary.endLeg.minutes} min walk (${formatKm(summary.endLeg.routeKm)})`
                                        : `${formatKm(summary.endLeg.straightKm)} away — take transit or a ride`}
                                </span>
                            </div>
                        </li>
                    ) : null}
                </ol>
            )}
        </section>
    );
}
