/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import {
    ArrowRight,
    BedDouble,
    CalendarDays,
    CalendarPlus,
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
import { type ReactNode, useMemo } from 'react';

import { useCity } from '../cities/CityContext';
import type { City } from '../cities/types';
import { DayPlanColumn } from '../components/DayPlanColumn';
import { convertMoneyText, formatCostRange, formatExchangeRateDescription } from '../lib/currency';
import { formatFlightDate, formatTripDateRange, formatTripLength, getDayDate, getDayIds } from '../lib/dates';
import { getFlightPlanDate, sortFlights } from '../lib/flights';
import { formatDuration, pluralize } from '../lib/format';
import type { DaySummary, PlanSummary } from '../lib/itinerary';
import { summarizeDay, summarizePlan } from '../lib/itinerary';
import { findOverlappingEntryIds, matchedRecommendedDays, recommendedDayIds, sortSchedule } from '../lib/schedule';
import type {
    Currency,
    DayId,
    DayMeta,
    ExchangeRate,
    Flight,
    Hotel,
    Place,
    ScheduleEntry,
    TabId,
    TripDates,
} from '../types';

interface PlanPageProps {
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    flights: Flight[];
    currency: Currency;
    exchangeRate: ExchangeRate;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onApplyRecommendedDays: (days: number) => void;
    onResetPlan: () => void;
    onOpenDetails: (placeId: string) => void;
    onExploreSearch: () => void;
    navigate: (tab: TabId) => void;
}

const EMPTY_OVERLAP_IDS = new Set<string>();

interface PlanHeaderActionsProps {
    hasPlan: boolean;
    matchedDays: number;
    recommendedDays: DayId[];
    nextRecommendedDay: DayId | undefined;
    defaultDayCount: number;
    defaultScheduleLength: number;
    onApplyRecommendedDays: (days: number) => void;
    onResetPlan: () => void;
}

function PlanHeaderActions({
    hasPlan,
    matchedDays,
    recommendedDays,
    nextRecommendedDay,
    defaultDayCount,
    defaultScheduleLength,
    onApplyRecommendedDays,
    onResetPlan,
}: PlanHeaderActionsProps): ReactNode {
    if (!hasPlan) return null;
    if (matchedDays === recommendedDays.length && matchedDays > 0) {
        return (
            <p className="plan-curated-note">
                <CheckCircle2 size={16} aria-hidden="true" />
                Using the recommended {recommendedDays.length === 1 ? 'Day 1' : `${defaultDayCount}-day`} plan
            </p>
        );
    }
    if (matchedDays > 0 && nextRecommendedDay !== undefined) {
        return (
            <>
                <p className="plan-curated-note">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    Recommended Day {matchedDays} added
                </p>
                <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => onApplyRecommendedDays(nextRecommendedDay)}
                >
                    <Plus size={16} aria-hidden="true" />
                    Add Day {nextRecommendedDay}
                </button>
            </>
        );
    }
    return (
        <button
            type="button"
            className="btn btn--secondary"
            onClick={onResetPlan}
            title={`Restore the ${defaultScheduleLength}-stop recommended plan`}
        >
            <RotateCcw size={16} aria-hidden="true" />
            Restore recommended plan
        </button>
    );
}

interface PlanStatCardsProps {
    summary: PlanSummary;
    perDayHint: string;
    currency: Currency;
    exchangeRate: ExchangeRate;
    hotel: Hotel | null;
}

function PlanStatCards({ summary, perDayHint, currency, exchangeRate, hotel }: PlanStatCardsProps): ReactNode {
    return (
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
                <p className="stat-card__value">{summary.stopCount > 0 ? `≈ ${summary.walkKm.toFixed(1)} km` : '—'}</p>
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
    );
}

function PlanBaseCards({
    tripDates,
    hotel,
    navigate,
}: {
    tripDates: TripDates | null;
    hotel: Hotel | null;
    navigate: (tab: TabId) => void;
}): ReactNode {
    return (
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
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => navigate('trip')}>
                    <CalendarRange size={15} aria-hidden="true" />
                    {tripDates ? 'Edit dates in Trip' : 'Set dates in Trip'}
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
                    {hotel ? 'Edit in Trip' : 'Open Trip'}
                </button>
            </div>
        </div>
    );
}

interface RecommendedDay {
    day: DayId;
    meta: DayMeta;
    stats: DaySummary;
}

interface StarterPlanSectionProps {
    hasPlan: boolean;
    recommendedDays: DayId[];
    recommended: RecommendedDay[];
    onApplyRecommendedDays: (days: number) => void;
}

function StarterPlanSection({
    hasPlan,
    recommendedDays,
    recommended,
    onApplyRecommendedDays,
}: StarterPlanSectionProps): ReactNode {
    if (hasPlan) return null;
    return (
        <section className="starter-plan" aria-labelledby="starter-plan-heading">
            <div className="section-head section-head--compact">
                <p className="eyebrow">Start here</p>
                <h2 id="starter-plan-heading">Your plan is blank</h2>
                <p className="section-head__lede">
                    Add the recommended{' '}
                    {recommendedDays.length === 1 ? 'first day' : `first ${recommendedDays.length} days`} as a starting
                    point, or build your own from the shortlist. Every stop stays editable.
                </p>
            </div>
            <div className="starter-plan__grid">
                {recommended.map(({ day, meta, stats }) => (
                    <article key={day} className={`starter-day starter-day--${day}`}>
                        <p className="eyebrow">{meta.label} · recommended</p>
                        <h3>{meta.title}</h3>
                        <p className="starter-day__kicker">{meta.kicker}</p>
                        <p className="starter-day__summary">{meta.summary}</p>
                        <ul className="day-card__stats" aria-label={`${meta.label} recommended plan at a glance`}>
                            <li>
                                <CalendarRange size={15} aria-hidden="true" />
                                {pluralize(stats.stopCount, 'stop', 'stops')}
                            </li>
                            <li>
                                <Footprints size={15} aria-hidden="true" />≈ {stats.walkKm.toFixed(1)} km on foot
                            </li>
                        </ul>
                    </article>
                ))}
            </div>
            <div className="starter-plan__actions">
                <button type="button" className="btn btn--primary" onClick={() => onApplyRecommendedDays(1)}>
                    <CalendarPlus size={16} aria-hidden="true" />
                    Add one day
                </button>
                {recommendedDays.length > 1 ? (
                    <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => onApplyRecommendedDays(recommendedDays.length)}
                    >
                        <CalendarPlus size={16} aria-hidden="true" />
                        Add {pluralize(recommendedDays.length, 'day', 'days')}
                    </button>
                ) : null}
            </div>
        </section>
    );
}

function PlanFlightsHint({
    flightCount,
    tripDates,
    navigate,
}: {
    flightCount: number;
    tripDates: TripDates | null;
    navigate: (tab: TabId) => void;
}): ReactNode {
    if (flightCount === 0 || tripDates) return null;
    return (
        <div className="plan-flights-hint">
            <PlaneLanding size={16} aria-hidden="true" />
            <span>
                You have {pluralize(flightCount, 'saved flight', 'saved flights')}. Set your trip dates to see arrivals
                and departures on the matching day.
            </span>
            <button type="button" className="text-link" onClick={() => navigate('trip')}>
                Set dates in Trip
            </button>
        </div>
    );
}

function FlightsOutsideNotice({
    flightsOutsideRange,
    tripDates,
    navigate,
}: {
    flightsOutsideRange: Flight[];
    tripDates: TripDates | null;
    navigate: (tab: TabId) => void;
}): ReactNode {
    if (!tripDates || flightsOutsideRange.length === 0) return null;
    return (
        <div className="plan-flights-hint plan-flights-hint--outside">
            <PlaneLanding size={16} aria-hidden="true" />
            <span>
                {pluralize(flightsOutsideRange.length, 'flight is', 'flights are')} outside your trip dates:{' '}
                {flightsOutsideRange
                    .map(flight => `${flight.flightNumber} (${formatFlightDate(getFlightPlanDate(flight))})`)
                    .join(', ')}
                . {flightsOutsideRange.length === 1 ? 'It won’t' : 'They won’t'} appear on a day column until the dates
                overlap.
            </span>
            <button type="button" className="text-link" onClick={() => navigate('trip')}>
                Review flights
            </button>
        </div>
    );
}

interface OutOfRangeStopsProps {
    outOfRangeEntries: ScheduleEntry[];
    tripDates: TripDates | null;
    placesById: Record<string, Place>;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
}

function OutOfRangeStops({
    outOfRangeEntries,
    tripDates,
    placesById,
    onOpenSchedule,
    onRemoveEntry,
}: OutOfRangeStopsProps): ReactNode {
    if (!tripDates || outOfRangeEntries.length === 0) return null;
    return (
        <section className="outside-stops" aria-labelledby="outside-stops-heading">
            <div className="section-head section-head--compact">
                <p className="eyebrow">Saved beyond your dates</p>
                <h2 id="outside-stops-heading">Outside your trip dates</h2>
                <p className="section-head__lede">
                    These stops are still saved but fall outside{' '}
                    {formatTripDateRange(tripDates.startDate, tripDates.endDate)}. Move them to a day in your trip or
                    remove them.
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
    );
}

interface ExtraIdeasSectionProps {
    extraIdeas: Place[];
    scheduledPlaceIds: Set<string>;
    currency: Currency;
    exchangeRate: ExchangeRate;
    defaultDayCount: number;
    onOpenSchedule: (placeId: string) => void;
}

function ExtraIdeasSection({
    extraIdeas,
    scheduledPlaceIds,
    currency,
    exchangeRate,
    defaultDayCount,
    onOpenSchedule,
}: ExtraIdeasSectionProps): ReactNode {
    return (
        <section className="extra-ideas" aria-labelledby="extra-ideas-heading">
            <div className="section-head section-head--compact">
                <p className="eyebrow">For a longer stay</p>
                <h2 id="extra-ideas-heading">Extra ideas for Day {defaultDayCount + 1} and beyond</h2>
                <p className="section-head__lede">
                    The recommended route covers {pluralize(defaultDayCount, 'day', 'days')}. If you’re staying longer,
                    add these to any date in your trip — or any day if you haven’t set dates yet.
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
    );
}

function PlanNotesSection({ city, navigate }: { city: City; navigate: (tab: TabId) => void }): ReactNode {
    return (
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
    );
}

export function PlanPage({
    schedule,
    tripDates,
    hotel,
    flights,
    currency,
    exchangeRate,
    onOpenSchedule,
    onRemoveEntry,
    onApplyRecommendedDays,
    onResetPlan,
    onOpenDetails,
    onExploreSearch,
    navigate,
}: PlanPageProps): ReactNode {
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
    const recommendedDays = useMemo(() => recommendedDayIds(city.defaultSchedule), [city.defaultSchedule]);
    const matchedDays = matchedRecommendedDays(schedule, city.defaultSchedule);
    const nextRecommendedDay = recommendedDays[matchedDays];
    const hasPlan = schedule.length > 0;
    const recommended = useMemo(
        () =>
            recommendedDays.map(day => ({
                day,
                meta: city.getDayMeta(day),
                stats: summarizeDay(city.defaultSchedule, day, placesById),
            })),
        [city, placesById, recommendedDays]
    );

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
    const sortedFlights = useMemo(() => sortFlights(flights), [flights]);
    const flightsByDate = useMemo(() => {
        const map = new Map<string, Flight[]>();
        for (const flight of sortedFlights) {
            const date = getFlightPlanDate(flight);
            const dateFlights = map.get(date);
            if (dateFlights) dateFlights.push(flight);
            else map.set(date, [flight]);
        }
        return map;
    }, [sortedFlights]);
    const flightsOutsideRange = useMemo(
        () =>
            tripDates
                ? sortedFlights.filter(flight => {
                      const date = getFlightPlanDate(flight);
                      return date < tripDates.startDate || date > tripDates.endDate;
                  })
                : [],
        [sortedFlights, tripDates]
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
                        Start blank or add the city’s recommended route, a day at a time, then shape the rest of your
                        stay. Set your dates in Trip to see every day by calendar date, with weekday closures and free
                        days flagged — or leave dates unset and plan by day. Everything saves automatically on this
                        device, even offline.
                    </p>
                </div>
                <div className="plan-head__actions">
                    <PlanHeaderActions
                        hasPlan={hasPlan}
                        matchedDays={matchedDays}
                        recommendedDays={recommendedDays}
                        nextRecommendedDay={nextRecommendedDay}
                        defaultDayCount={city.defaultDayCount}
                        defaultScheduleLength={city.defaultSchedule.length}
                        onApplyRecommendedDays={onApplyRecommendedDays}
                        onResetPlan={onResetPlan}
                    />
                </div>
            </header>

            <PlanStatCards
                summary={summary}
                perDayHint={perDayHint}
                currency={currency}
                exchangeRate={exchangeRate}
                hotel={hotel}
            />

            <p className="plan-disclaimer">
                <Info size={15} aria-hidden="true" />
                <span>
                    Estimates use listed adult prices and assume free-day entry where available, so free-day picks can
                    cost more on other days. Walking totals cover legs up to 2 km and leave out longer transit hops and
                    park wandering.
                </span>
            </p>

            <PlanFlightsHint flightCount={flights.length} tripDates={tripDates} navigate={navigate} />

            <PlanBaseCards tripDates={tripDates} hotel={hotel} navigate={navigate} />

            <StarterPlanSection
                hasPlan={hasPlan}
                recommendedDays={recommendedDays}
                recommended={recommended}
                onApplyRecommendedDays={onApplyRecommendedDays}
            />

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

            <FlightsOutsideNotice flightsOutsideRange={flightsOutsideRange} tripDates={tripDates} navigate={navigate} />

            <OutOfRangeStops
                outOfRangeEntries={outOfRangeEntries}
                tripDates={tripDates}
                placesById={placesById}
                onOpenSchedule={onOpenSchedule}
                onRemoveEntry={onRemoveEntry}
            />

            <ExtraIdeasSection
                extraIdeas={extraIdeas}
                scheduledPlaceIds={scheduledPlaceIds}
                currency={currency}
                exchangeRate={exchangeRate}
                defaultDayCount={city.defaultDayCount}
                onOpenSchedule={onOpenSchedule}
            />

            <PlanNotesSection city={city} navigate={navigate} />
        </div>
    );
}
