import {
    ArrowRight,
    BedDouble,
    CalendarDays,
    Coins,
    Footprints,
    Info,
    Luggage,
    RotateCcw,
    Sparkles,
    TriangleAlert,
    Wallet,
} from 'lucide-react';
import { useMemo } from 'react';

import { DayPlanColumn } from '../components/DayPlanColumn';
import { isCuratedPlan } from '../data/defaultPlan';
import { PLACES_BY_ID } from '../data/places';
import { formatCostRange, formatExchangeRateDescription } from '../lib/currency';
import { formatDuration } from '../lib/format';
import { summarizePlan } from '../lib/itinerary';
import { DAY_IDS, findOverlappingEntryIds, sortSchedule } from '../lib/schedule';
import type { Currency, DayId, ExchangeRate, Hotel, ScheduleEntry, TabId } from '../types';

interface PlanPageProps {
    schedule: ScheduleEntry[];
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onOpenSchedule: (placeId: string) => void;
    onRemoveEntry: (entryId: string) => void;
    onResetPlan: () => void;
    onOpenDetails: (placeId: string) => void;
    navigate: (tab: TabId) => void;
}

export function PlanPage({
    schedule,
    hotel,
    currency,
    exchangeRate,
    onOpenSchedule,
    onRemoveEntry,
    onResetPlan,
    onOpenDetails,
    navigate,
}: PlanPageProps) {
    const summary = useMemo(() => summarizePlan(schedule, PLACES_BY_ID, hotel), [schedule, hotel]);
    const curated = isCuratedPlan(schedule);

    const overlapIdsByDay = useMemo(() => {
        const map: Record<DayId, Set<string>> = {
            1: findOverlappingEntryIds(schedule, 1, PLACES_BY_ID),
            2: findOverlappingEntryIds(schedule, 2, PLACES_BY_ID),
        };
        return map;
    }, [schedule]);

    const sortedEntries = useMemo(() => sortSchedule(schedule), [schedule]);

    return (
        <div className="page plan-page">
            <header className="page-head plan-head">
                <div className="plan-head__copy">
                    <p className="eyebrow">
                        <CalendarDays size={14} aria-hidden="true" />
                        Your itinerary
                    </p>
                    <h1>Two days, your way</h1>
                    <p className="page-head__lede">
                        Start from the curated route, then swap, move or delete anything. Everything saves automatically
                        on this device — even offline.
                    </p>
                </div>
                <div className="plan-head__actions">
                    <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={onResetPlan}
                        disabled={curated}
                        title={
                            curated ? 'You’re already using the curated two-day plan' : 'Restore the original 12 stops'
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
                    <p className="stat-card__hint">
                        Day 1: {summary.perDay[1].stopCount} · Day 2: {summary.perDay[2].stopCount}
                    </p>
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
                {DAY_IDS.map(day => (
                    <DayPlanColumn
                        key={day}
                        day={day}
                        summary={summary.perDay[day]}
                        entries={sortedEntries.filter(entry => entry.day === day)}
                        placesById={PLACES_BY_ID}
                        hotel={hotel}
                        currency={currency}
                        exchangeRate={exchangeRate}
                        overlapIds={overlapIdsByDay[day]}
                        onOpenSchedule={onOpenSchedule}
                        onRemoveEntry={onRemoveEntry}
                        onOpenDetails={onOpenDetails}
                        onExplore={() => navigate('explore')}
                    />
                ))}
            </div>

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
                                and Łazienki’s buildings (closed Mondays and 6 Jan). Swap stops or shift days if your
                                dates hit those closures.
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
