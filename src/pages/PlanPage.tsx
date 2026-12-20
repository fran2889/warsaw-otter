import {
    ArrowRight,
    BedDouble,
    CalendarDays,
    CalendarRange,
    Clock,
    Coins,
    Footprints,
    Info,
    Luggage,
    MapPin,
    Pencil,
    Plus,
    RotateCcw,
    Sparkles,
    TriangleAlert,
    Wallet,
    X,
} from 'lucide-react';
import { useMemo } from 'react';

import { DayPlanColumn } from '../components/DayPlanColumn';
import { DEFAULT_SCHEDULE, isCuratedPlan, OPTIONAL_IDEAS } from '../data/defaultPlan';
import { PLACES_BY_ID } from '../data/places';
import { convertMoneyText, formatCostRange, formatExchangeRateDescription } from '../lib/currency';
import { formatTripDateRange, formatTripLength, getDayDate, getDayIds } from '../lib/dates';
import { formatDuration, pluralize } from '../lib/format';
import { summarizeDay, summarizePlan } from '../lib/itinerary';
import { findOverlappingEntryIds, sortSchedule } from '../lib/schedule';
import type { Currency, DayId, ExchangeRate, Hotel, ScheduleEntry, TabId, TripDates } from '../types';

interface PlanPageProps {
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onResetPlan: () => void;
    onEditTripDates: () => void;
    onOpenDetails: (placeId: string) => void;
    navigate: (tab: TabId) => void;
}

const EMPTY_OVERLAP_IDS = new Set<string>();

export function PlanPage({
    schedule,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    onOpenSchedule,
    onRemoveEntry,
    onResetPlan,
    onEditTripDates,
    onOpenDetails,
    navigate,
}: PlanPageProps) {
    const dayIds = useMemo(() => getDayIds(tripDates, schedule), [tripDates, schedule]);
    const summary = useMemo(() => summarizePlan(schedule, PLACES_BY_ID, hotel, dayIds), [schedule, hotel, dayIds]);
    const curated = isCuratedPlan(schedule);

    const sortedEntries = useMemo(() => sortSchedule(schedule), [schedule]);
    const outOfRangeEntries = useMemo(
        () => (tripDates ? sortedEntries.filter(entry => !dayIds.includes(entry.day)) : []),
        [tripDates, sortedEntries, dayIds]
    );

    const overlapIdsByDay = useMemo(() => {
        const map: Record<DayId, Set<string>> = {};
        const allDays = new Set<DayId>([...dayIds, ...schedule.map(entry => entry.day)]);
        for (const day of allDays) {
            map[day] = findOverlappingEntryIds(schedule, day, PLACES_BY_ID);
        }
        return map;
    }, [schedule, dayIds]);

    const scheduledPlaceIds = useMemo(() => new Set(schedule.map(entry => entry.placeId)), [schedule]);
    const extraIdeas = OPTIONAL_IDEAS.map(id => PLACES_BY_ID[id]).filter((place): place is NonNullable<typeof place> =>
        Boolean(place)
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
                    <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={onResetPlan}
                        disabled={curated}
                        title={
                            curated
                                ? 'You’re already using the curated two-day starter plan'
                                : `Restore the original ${DEFAULT_SCHEDULE.length}-stop starter plan`
                        }
                    >
                        <RotateCcw size={16} aria-hidden="true" />
                        Reset to curated plan
                    </button>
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
                {dayIds.map(day => (
                    <DayPlanColumn
                        key={day}
                        day={day}
                        date={getDayDate(tripDates, day)}
                        summary={summary.perDay[day] ?? summarizeDay(schedule, day, PLACES_BY_ID, hotel)}
                        entries={sortedEntries.filter(entry => entry.day === day)}
                        placesById={PLACES_BY_ID}
                        hotel={hotel}
                        currency={currency}
                        exchangeRate={exchangeRate}
                        overlapIds={overlapIdsByDay[day] ?? EMPTY_OVERLAP_IDS}
                        onOpenSchedule={onOpenSchedule}
                        onRemoveEntry={onRemoveEntry}
                        onOpenDetails={onOpenDetails}
                        onExplore={() => navigate('explore')}
                    />
                ))}
            </div>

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
                            const place = PLACES_BY_ID[entry.placeId];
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
                            <li>
                                <strong>Wednesday:</strong> Royal Castle is free on a special route; last entry 16:00
                                (closed if 6 January falls on a Wednesday).
                            </li>
                            <li>
                                <strong>Thursday:</strong> POLIN and Wilanów Palace &amp; Gardens are free, as are the
                                Museum of Warsaw permanent exhibition and Fotoplastikon.
                            </li>
                            <li>
                                <strong>Friday:</strong> Łazienki’s museum buildings are free; the National Museum runs
                                half-price happy hours 17:00–20:00.
                            </li>
                            <li>
                                <strong>Tuesday:</strong> the National Museum’s permanent galleries are free all day.
                            </li>
                            <li>
                                <strong>Sunday, in season:</strong> free Chopin concerts at Łazienki, usually 12:00 and
                                16:00.
                            </li>
                        </ul>
                    </div>
                    <div className="note-card note-card--warn">
                        <h3>
                            <TriangleAlert size={17} aria-hidden="true" />
                            Closed-day traps
                        </h3>
                        <ul>
                            <li>
                                <strong>Monday:</strong> Royal Castle, the National Museum and Łazienki’s museum
                                buildings are closed.
                            </li>
                            <li>
                                <strong>Tuesday:</strong> Fotoplastikon, POLIN, Wilanów Palace and the Warsaw Rising
                                Museum are closed.
                            </li>
                            <li>
                                <strong>6 January (Epiphany):</strong> the Royal Castle and Łazienki’s museum buildings
                                are closed; Łazienki’s gardens stay open.
                            </li>
                            <li>
                                <strong>Starter-plan weekdays:</strong> Day 1 includes the Royal Castle (closed Mondays
                                and 6 Jan) and POLIN (closed Tuesdays); Day 2 includes Fotoplastikon (closed Tuesdays)
                                and Łazienki’s buildings (closed Mondays and 6 Jan). Once you set trip dates, each stop
                                is checked against its actual weekday.
                            </li>
                            <li>
                                <strong>Booking:</strong> Walkative tours need an online reservation, and free POLIN
                                Thursday slots, Copernicus and Highline tickets are best booked ahead in peak season.
                            </li>
                            <li>
                                <strong>Seasonal &amp; closures:</strong> BUW rooftop garden, Poniatówka beach bars and
                                Nocny Market run in warm months; Wilanów Palace is closed 21 Dec 2026–31 Jan 2027.
                            </li>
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
