import type { DayMeta, Place } from '../types';
import type { City, CityData } from './types';

const FALLBACK_DAY_META = (day: number): DayMeta => ({
    id: day,
    label: `Day ${day}`,
    title: 'Your day, your way',
    kicker: 'Build it from the shortlist',
    summary:
        'A blank page for longer stays — add stops from the shortlist, pick one of the extra day ideas, or move something over from another day.',
});

function buildPlacesById(places: Place[]): Record<string, Place> {
    return Object.fromEntries(places.map(place => [place.id, place]));
}

/** Add derived lookups and validate the invariants every city pack must satisfy. */
export function defineCity(data: CityData): City {
    const placesById = buildPlacesById(data.places);

    for (const entry of [...data.defaultSchedule, ...data.optionalIdeas.map(id => ({ placeId: id }))]) {
        if (!placesById[entry.placeId]) {
            throw new Error(`City "${data.id}" references unknown place id "${entry.placeId}"`);
        }
    }

    const defaultDayCount = Math.max(2, ...data.defaultSchedule.map(entry => entry.day));

    return {
        ...data,
        placesById,
        defaultDayCount,
        getDayMeta: (day: number) => data.dayMeta[day] ?? FALLBACK_DAY_META(day),
    };
}
