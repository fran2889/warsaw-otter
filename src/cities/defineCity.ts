/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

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

function validateShareCodes(places: Place[], shareCodes: Record<string, number>): void {
    const usedCodes = new Map<number, string>();
    for (const [placeId, code] of Object.entries(shareCodes)) {
        if (!Number.isInteger(code) || code < 0 || code > 255) {
            throw new Error(`City share code for "${placeId}" must be an integer from 0 to 255`);
        }
        const existing = usedCodes.get(code);
        if (existing !== undefined) {
            throw new Error(`City place "${placeId}" reuses share code ${code} already used by "${existing}"`);
        }
        usedCodes.set(code, placeId);
    }
    for (const place of places) {
        if (!Object.hasOwn(shareCodes, place.id)) {
            throw new Error(`City place "${place.id}" is missing a share code`);
        }
    }
}

/** Add derived lookups and validate the invariants every city pack must satisfy. */
export function defineCity(data: CityData): City {
    const placesById = buildPlacesById(data.places);

    for (const entry of [...data.defaultSchedule, ...data.optionalIdeas.map(id => ({ placeId: id }))]) {
        if (!placesById[entry.placeId]) {
            throw new Error(`City "${data.id}" references unknown place id "${entry.placeId}"`);
        }
    }

    const recommendedDays = [...new Set(data.defaultSchedule.map(entry => entry.day))].sort((a, b) => a - b);
    recommendedDays.forEach((day, index) => {
        if (day !== index + 1) {
            throw new Error(`City "${data.id}" recommended days must be contiguous starting at Day 1`);
        }
    });

    validateShareCodes(data.places, data.shareCodes);

    const defaultDayCount = Math.max(2, ...data.defaultSchedule.map(entry => entry.day));

    return {
        ...data,
        placesById,
        defaultDayCount,
        getDayMeta: (day: number) => data.dayMeta[day] ?? FALLBACK_DAY_META(day),
    };
}
