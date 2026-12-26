import {
    ArrowRight,
    BedDouble,
    CalendarDays,
    CalendarRange,
    CheckCircle2,
    Clock,
    Coins,
    Footprints,
    Info,
    Luggage,
    MapPin,
    Pencil,
    PlaneLanding,
    Plus,
    RotateCcw,
    Sparkles,
    TriangleAlert,
    Wallet,
    X,
} from 'lucide-react';
import { useMemo } from 'react';

import { useCity } from '../cities/CityContext';
import { DayPlanColumn } from '../components/DayPlanColumn';
import { convertMoneyText, formatCostRange, formatExchangeRateDescription } from '../lib/currency';
import { formatTripDateRange, formatTripLength, getDayDate, getDayIds } from '../lib/dates';
import { formatFlightDate, sortFlights } from '../lib/flights';
import { formatDuration, pluralize } from '../lib/format';
import { summarizeDay, summarizePlan } from '../lib/itinerary';
import { findOverlappingEntryIds, isCuratedPlan, sortSchedule } from '../lib/schedule';
import type { Currency, DayId, ExchangeRate, Flight, Hotel, ScheduleEntry, TabId, TripDates } from '../types';

interface PlanPageProps {
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    flights: Flight[];
    currency: Currency;
    exchangeRate: ExchangeRate;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onResetPlan: () => void;
    onEditTripDates: () => void;
    onOpenDetails: (placeId: string) => void;
    onExploreSearch: () => void;
    navigate: (tab: TabId) => void;
}

const EMPTY_OVERLAP_IDS = new Set<string>();

export function PlanPage({
    schedule,
    tripDates,
    hotel,
    flights,
    currency,
    exchangeRate,
    onOpenSchedule,
    onRemoveEntry,
    onResetPlan,
    onEditTripDates,
    onOpenDetails,
    onExploreSearch,
    navigate,
}: PlanPageProps) {
    const city = useCity();
    const placesById = city.placesById;
    const dayIds = useMemo(
        () => getDayIds(tripDates, schedule, city.defaultDayCount),
        [tripDates, schedule, city.defaultDayCount]
    );
    const summary = useMemo(
        () => summarizePlan(schedule, placesById, hotel, dayIds),
        [schedule, placesById, hotel, dayIds]
    );
    const curated = isCuratedPlan(schedule, city.defaultSchedule);

    const sortedEntries = useMemo(() => sortSchedule(schedule), [schedule]);
    const outOfRangeEntries = useMemo(
        () => (tripDates ? sortedEntries.filter(entry => !dayIds.includes(entry.day)) : []),
        [tripDates, sortedEntries, dayIds]
    );

    const overlapIdsByDay = useMemo(() => {
        const map: Record<DayId, Set<string>> = {};
        const allDays = new Set<DayId>([...dayIds, ...schedule.map(entry => entry.day)]);
        for (const day of allDays) {
            map[day] = findOverlappingEntryIds(schedule, day, placesById);
        }
        return map;
    }, [schedule, dayIds, placesById]);

    const scheduledPlaceIds = useMemo(() => new Set(schedule.map(entry => entry.placeId)), [schedule]);
    const extraIdeas = city.optionalIdeas
        .map(id => placesById[id])
        .filter((place): place is NonNullable<typeof place> => Boolean(place));
    const flightsByDate = useMemo(() => {
        const map = new Map<string, Flight[]>();
        for (const flight of sortFlights(flights)) {
            const dateFlights = map.get(flight.date);
            if (dateFlights) dateFlights.push(flight);
            else map.set(flight.date, [flight]);
        }
        return map;
    }, [flights]);
    const flightsOutsideRange = useMemo(
        () =>
            tripDates
                ? flights.filter(flight => flight.date < tripDates.startDate || flight.date > tripDates.endDate)
                : [],
        [flights, tripDates]
    );

    const perDayHint = useMemo(() => {
        const parts =
            dayIds.length <= 4
                ? dayIds.map(day => `Day ${day}: ${summary.perDay[day]?.stopCount ?? 0}`)
                : [`${pluralize(dayIds.length, 'day', 'days')} in your trip`];
        if (outOfRangeEntries.length > 0) {
            parts.push(`${outOfRangeEntries.length} outside dates`);
        }
        return parts.join(' · ');
    }, [dayIds, summary, outOfRangeEntries.length]);

    return (
        <div className="page plan-page">
            <header className="page-head plan-head">
                <div className="plan-head__copy">
                    <p className="eyebrow">
                        <CalendarDays size={14} aria-hidden="true" />
                        Your itinerary
                    </p>
                    <h1>Your days, your way</h1>
                    <p className="page-head__lede">
                        Start from the curated two-day route, then shape the rest of your stay. Set your dates to see
                        every day by calendar date, with weekday closures and free days flagged — or leave dates unset
                        and plan by day. Everything saves automatically on this device, even offline.
                    </p>
                </div>
                <div className="plan-head__actions">
                    {curated ? (
                        <p className="plan-curated-note">
                            <CheckCircle2 size={16} aria-hidden="true" />
                            Using the curated starter plan
                        </p>
                    ) : (
                        <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={onResetPlan}
                            title={`Restore the original ${city.defaultSchedule.length}-stop starter plan`}
                        >
                            <RotateCcw size={16} aria-hidden="true" />
                            Reset to curated plan
                        </button>
                    )}
                </div>
            </header>

            <section className="plan-overview" aria-label="Plan summary">
                <div className="stat-card">
                    <p className="stat-card__label">
                        <CalendarDays size={15} aria-hidden="true" />
                        Stops planned
                    </p>
                    <p className="stat-card__value">{summary.stopCount}</p>
                    <p className="stat-card__hint">{perDayHint}</p>
                </div>
                <div className="stat-card">
                    <p className="stat-card__label">
                        <Wallet size={15} aria-hidden="true" />
                        Food &amp; entries
                    </p>
                    <p className="stat-card__value">
                        {formatCostRange(summary.minCost, summary.maxCost, currency, exchangeRate)}
                    </p>
                    <p className="stat-card__hint">
                        per person · excludes transport
                        {currency === 'EUR' ? ` · converted at ${formatExchangeRateDescription(exchangeRate)}` : ''}
                    </p>
                </div>
                <div className="stat-card">
                    <p className="stat-card__label">
                        <Footprints size={15} aria-hidden="true" />
                        On foot
                    </p>
                    <p className="stat-card__value">
                        {summary.stopCount > 0 ? `≈ ${summary.walkKm.toFixed(1)} km` : '—'}
                    </p>
                    <p className="stat-card__hint">
                        {summary.walkMin > 0 ? `≈ ${formatDuration(summary.walkMin)} ` : ''}
                        nearby legs{hotel ? ' + hotel' : ''}
                    </p>
                </div>
                <div className="stat-card">
                    <p className="stat-card__label">
                        <Coins size={15} aria-hidden="true" />
                        Free stops
                    </p>
                    <p className="stat-card__value">{summary.freeAlwaysCount}</p>
                    <p className="stat-card__hint">
                        of {summary.stopCount} stops · {summary.freeDayCount} free-day{' '}
                        {summary.freeDayCount === 1 ? 'pick' : 'picks'}
                    </p>
                </div>
            </section>

            <p className="plan-disclaimer">
                <Info size={15} aria-hidden="true" />
                <span>
                    Estimates use listed adult prices and assume free-day entry where available, so free-day picks can
                    cost more on other days. Walking totals cover legs up to 2 km and leave out longer transit hops and
                    park wandering.
                </span>
            </p>

            {flights.length > 0 && !tripDates ? (
                <div className="plan-flights-hint">
                    <PlaneLanding size={16} aria-hidden="true" />
                    <span>
                        You have {pluralize(flights.length, 'saved flight', 'saved flights')}. Set your trip dates to
                        see arrivals and departures on the matching day.
                    </span>
                    <button type="button" className="text-link" onClick={onEditTripDates}>
                        Set dates
                    </button>
                </div>
            ) : null}

            <div className="plan-base">
                <div className="trip-date-card">
                    <span className="base-link-card__icon base-link-card__icon--dates" aria-hidden="true">
                        <CalendarRange size={20} />
                    </span>
                    <div className="base-link-card__text">
                        <p className="eyebrow">Trip dates</p>
                        <p className="trip-date-card__title">
                            {tripDates
                                ? `${formatTripDateRange(tripDates.startDate, tripDates.endDate)} · ${formatTripLength(tripDates)}`
                                : 'No trip dates set yet'}
                        </p>
                        <p className="base-link-card__sub">
                            {tripDates
                                ? 'Days below use these calendar dates, with closures and free days checked per stop.'
                                : 'Set your first and last day to schedule by date and unlock weekday closure and free-day hints.'}
                        </p>
                    </div>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={onEditTripDates}>
                        <CalendarRange size={15} aria-hidden="true" />
                        {tripDates ? 'Edit dates' : 'Set dates'}
                    </button>
                </div>

                <div className="base-link-card">
                    <span className="base-link-card__icon" aria-hidden="true">
                        <BedDouble size={20} />
                    </span>
                    <div className="base-link-card__text">
                        <p className="eyebrow">Your base</p>
                        <p className="base-link-card__title">{hotel ? hotel.name : 'No hotel pinned yet'}</p>
                        <p className="base-link-card__sub">
                            {hotel
                                ? 'Walking estimates include door-to-door legs from your hotel.'
                                : 'Add your hotel and flights in Trip to include door-to-door walking and keep travel details together.'}
                        </p>
                    </div>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={() => navigate('trip')}>
                        <Luggage size={15} aria-hidden="true" />
                        {hotel ? 'Manage in Trip' : 'Open Trip'}
                    </button>
                </div>
            </div>

            <div className="plan-days">
                {dayIds.map(day => {
                    const date = getDayDate(tripDates, day);
                    return (
                        <DayPlanColumn
                            key={day}
                            day={day}
                            date={date}
                            summary={summary.perDay[day] ?? summarizeDay(schedule, day, placesById, hotel)}
                            entries={sortedEntries.filter(entry => entry.day === day)}
                            placesById={placesById}
                            hotel={hotel}
                            flights={date ? (flightsByDate.get(date) ?? []) : []}
                            currency={currency}
                            exchangeRate={exchangeRate}
                            overlapIds={overlapIdsByDay[day] ?? EMPTY_OVERLAP_IDS}
                            onOpenSchedule={onOpenSchedule}
                            onRemoveEntry={onRemoveEntry}
                            onOpenDetails={onOpenDetails}
                            onExplore={onExploreSearch}
                        />
                    );
                })}
            </div>

            {flightsOutsideRange.length > 0 && tripDates ? (
                <div className="plan-flights-hint plan-flights-hint--outside">
                    <PlaneLanding size={16} aria-hidden="true" />
                    <span>
                        {pluralize(flightsOutsideRange.length, 'flight is', 'flights are')} outside your trip dates:{' '}
                        {flightsOutsideRange
                            .map(flight => `${flight.flightNumber} (${formatFlightDate(flight.date)})`)
                            .join(', ')}
                        . {flightsOutsideRange.length === 1 ? 'It won’t' : 'They won’t'} appear on a day column until
                        the dates overlap.
                    </span>
                    <button type="button" className="text-link" onClick={() => navigate('trip')}>
                        Review flights
                    </button>
                </div>
            ) : null}

            {outOfRangeEntries.length > 0 && tripDates ? (
                <section className="outside-stops" aria-labelledby="outside-stops-heading">
                    <div className="section-head section-head--compact">
                        <p className="eyebrow">Saved beyond your dates</p>
                        <h2 id="outside-stops-heading">Outside your trip dates</h2>
                        <p className="section-head__lede">
                            These stops are still saved but fall outside{' '}
                            {formatTripDateRange(tripDates.startDate, tripDates.endDate)}. Move them to a day in your
                            trip or remove them.
                        </p>
                    </div>
                    <ul className="outside-stops__list">
                        {outOfRangeEntries.map(entry => {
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
                                    <div className="outside-stop__actions">
                                        <button
                                            type="button"
                                            className="btn btn--secondary btn--sm"
                                            onClick={() => onOpenSchedule(place.id)}
                                            aria-label={`Move ${place.name} from Day ${entry.day}`}
                                        >
                                            <Pencil size={14} aria-hidden="true" />
                                            Move
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn--ghost btn--sm btn--danger"
                                            onClick={() => onRemoveEntry(entry.id)}
                                            aria-label={`Remove ${place.name} from your plan`}
                                        >
                                            <X size={15} aria-hidden="true" />
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ) : null}

            <section className="extra-ideas" aria-labelledby="extra-ideas-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">For a longer stay</p>
                    <h2 id="extra-ideas-heading">Extra ideas for Day 3 and beyond</h2>
                    <p className="section-head__lede">
                        The starter route covers two days. If you’re staying longer, add these to any date in your trip
                        — or any day if you haven’t set dates yet.
                    </p>
                </div>
                <div className="extra-ideas__grid">
                    {extraIdeas.map(place => {
                        const scheduled = scheduledPlaceIds.has(place.id);
                        return (
                            <article key={place.id} className="extra-idea">
                                <div className="extra-idea__body">
                                    <p className="extra-idea__area">
                                        <MapPin size={13} aria-hidden="true" />
                                        {place.area}
                                    </p>
                                    <h3>{place.name}</h3>
                                    <p className="extra-idea__meta">
                                        <Clock size={13} aria-hidden="true" />
                                        {formatDuration(place.durationMin)} ·{' '}
                                        {convertMoneyText(place.costLabel, currency, exchangeRate)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn--secondary btn--sm"
                                    onClick={() => onOpenSchedule(place.id)}
                                    aria-label={
                                        scheduled ? `Edit schedule for ${place.name}` : `Add ${place.name} to your plan`
                                    }
                                >
                                    {scheduled ? (
                                        <Pencil size={14} aria-hidden="true" />
                                    ) : (
                                        <Plus size={14} aria-hidden="true" />
                                    )}
                                    {scheduled ? 'Edit in plan' : 'Add to plan'}
                                </button>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="plan-notes" aria-labelledby="plan-notes-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">Make the timing work</p>
                    <h2 id="plan-notes-heading">Free days &amp; closure traps</h2>
                </div>
                <div className="plan-notes__grid">
                    <div className="note-card note-card--good">
                        <h3>
                            <Sparkles size={17} aria-hidden="true" />
                            Free-day wins
                        </h3>
                        <ul>
                            {city.copy.planNotes.freeWins.map(item => (
                                <li key={item.lead}>
                                    <strong>{item.lead}</strong> {item.text}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="note-card note-card--warn">
                        <h3>
                            <TriangleAlert size={17} aria-hidden="true" />
                            Closed-day traps
                        </h3>
                        <ul>
                            {city.copy.planNotes.closedTraps.map(item => (
                                <li key={item.lead}>
                                    <strong>{item.lead}</strong> {item.text}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
                <button type="button" className="text-link" onClick={() => navigate('essentials')}>
                    See the full free-day cheat sheet &amp; transit guide
                    <ArrowRight size={15} aria-hidden="true" />
                </button>
            </section>
        </div>
    );
}
