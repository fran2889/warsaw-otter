import { PLACES_BY_ID } from '../data/places';
import type { Coordinates, DayId, Hotel, Place, ScheduleEntry } from '../types';
import { getLeg, type LegInfo } from './geo';
import { entriesForDay } from './schedule';

export interface DaySummary {
    day: DayId;
    stopCount: number;
    minCost: number;
    maxCost: number;
    freeAlwaysCount: number;
    freeDayCount: number;
    tipCount: number;
    walkKm: number;
    walkMin: number;
    transitHops: number;
    startLeg: LegInfo | null;
    endLeg: LegInfo | null;
    betweenLegs: Array<{ fromPlaceId: string; toPlaceId: string; leg: LegInfo }>;
}

export interface PlanSummary extends Omit<DaySummary, 'day' | 'startLeg' | 'endLeg' | 'betweenLegs'> {
    perDay: Record<number, DaySummary>;
}

function emptyDay(day: DayId): DaySummary {
    return {
        day,
        stopCount: 0,
        minCost: 0,
        maxCost: 0,
        freeAlwaysCount: 0,
        freeDayCount: 0,
        tipCount: 0,
        walkKm: 0,
        walkMin: 0,
        transitHops: 0,
        startLeg: null,
        endLeg: null,
        betweenLegs: [],
    };
}

/**
 * Cost and walking estimates for one day.
 * Walking totals only include legs that are reasonable on foot (straight-line ≤ 2 km);
 * longer hops are counted as "transitHops" and left out of the walking total.
 */
export function summarizeDay(
    entries: ScheduleEntry[],
    day: DayId,
    placesById: Record<string, Place> = PLACES_BY_ID,
    hotel: Hotel | null = null
): DaySummary {
    const summary = emptyDay(day);
    const dayEntries = entriesForDay(entries, day);
    const points: Place[] = [];

    for (const entry of dayEntries) {
        const place = placesById[entry.placeId];
        if (!place) continue;
        points.push(place);
        summary.stopCount += 1;
        summary.minCost += place.minCost;
        summary.maxCost += place.maxCost;
        if (place.minCost === 0 && place.maxCost === 0) summary.freeAlwaysCount += 1;
        if (place.costKind === 'free-day') summary.freeDayCount += 1;
        if (place.costKind === 'tip') summary.tipCount += 1;
    }

    if (points.length === 0) return summary;

    const first = points[0];
    const last = points[points.length - 1];
    if (hotel && first && last) {
        const startLeg = getLeg(hotel, first);
        const endLeg = getLeg(last, hotel);
        summary.startLeg = startLeg;
        summary.endLeg = endLeg;
        if (startLeg.walkable) {
            summary.walkKm += startLeg.routeKm;
            summary.walkMin += startLeg.minutes;
        }
        if (endLeg.walkable) {
            summary.walkKm += endLeg.routeKm;
            summary.walkMin += endLeg.minutes;
        }
    }

    for (let index = 1; index < points.length; index += 1) {
        const from = points[index - 1];
        const to = points[index];
        if (!from || !to) continue;
        const leg = getLeg(from, to);
        summary.betweenLegs.push({ fromPlaceId: from.id, toPlaceId: to.id, leg });
        if (leg.walkable) {
            summary.walkKm += leg.routeKm;
            summary.walkMin += leg.minutes;
        } else {
            summary.transitHops += 1;
        }
    }

    return summary;
}

export function summarizePlan(
    entries: ScheduleEntry[],
    placesById: Record<string, Place> = PLACES_BY_ID,
    hotel: Hotel | null = null,
    dayIds: DayId[] = [1, 2]
): PlanSummary {
    const ids = new Set<DayId>([1, 2, ...dayIds, ...entries.map(entry => entry.day)]);
    const perDay: Record<number, DaySummary> = {};
    for (const day of [...ids].sort((a, b) => a - b)) {
        perDay[day] = summarizeDay(entries, day, placesById, hotel);
    }

    const days = Object.values(perDay);
    return {
        stopCount: days.reduce((sum, day) => sum + day.stopCount, 0),
        minCost: days.reduce((sum, day) => sum + day.minCost, 0),
        maxCost: days.reduce((sum, day) => sum + day.maxCost, 0),
        freeAlwaysCount: days.reduce((sum, day) => sum + day.freeAlwaysCount, 0),
        freeDayCount: days.reduce((sum, day) => sum + day.freeDayCount, 0),
        tipCount: days.reduce((sum, day) => sum + day.tipCount, 0),
        walkKm: days.reduce((sum, day) => sum + day.walkKm, 0),
        walkMin: days.reduce((sum, day) => sum + day.walkMin, 0),
        transitHops: days.reduce((sum, day) => sum + day.transitHops, 0),
        perDay,
    };
}

/** Distance from the hotel to a place, with a walking estimate when it is close enough. */
export function distanceFromHotel(
    hotel: Hotel | null,
    place: Coordinates
): { km: number; minutes: number; walkable: boolean } | null {
    if (!hotel) return null;
    const leg = getLeg(hotel, place);
    return { km: leg.straightKm, minutes: leg.minutes, walkable: leg.walkable };
}
