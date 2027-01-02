/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { ComponentType } from 'react';

import type { Currency, DayMeta, Place, ScheduleEntry } from '../types';

export interface CityBounds {
    north: number;
    south: number;
    east: number;
    west: number;
}

export interface CityMapConfig {
    center: [number, number];
    zoom: number;
    minZoom: number;
    bounds: CityBounds;
}

export interface CityAirport {
    code: string;
    name: string;
    shortName: string;
    transfer: string;
    /** Short phrase used in the Trip tab note, e.g. "is about 10 km from the centre". */
    blurb: string;
}

export interface TicketRow {
    ticket: string;
    /** Standard fare in the city's canonical currency (PLN for Warsaw). */
    pricePln: number;
    /** Reduced fare in the city's canonical currency. */
    reducedPln: number;
    note: string;
}

export interface FreeDayRow {
    when: string;
    what: string;
    detail: string;
}

export interface InfoCard {
    id: string;
    icon:
        | 'footprints'
        | 'tram'
        | 'metro'
        | 'bike'
        | 'phone'
        | 'wallet'
        | 'calendar'
        | 'wine'
        | 'shield'
        | 'droplets'
        | 'plug';
    title: string;
    points: string[];
}

export interface AirportArrival {
    id: string;
    name: string;
    distance: string;
    lines: string[];
}

export interface Phrase {
    polish: string;
    say: string;
    english: string;
}

export interface CitySource {
    label: string;
    url: string;
}

export interface PlanNoteItem {
    lead: string;
    text: string;
}

export interface CityEssentials {
    tickets: TicketRow[];
    freeDays: FreeDayRow[];
    gettingAround: InfoCard[];
    arrivals: AirportArrival[];
    phrases: Phrase[];
    touristInfo: InfoCard[];
    sources: CitySource[];
}

export interface CityCopy {
    tagline: string;
    footer: string;
    heroLede: string;
    shapeLede: string;
    extraDaysKicker: string;
    shortlistLede: string;
    hotelTip: string;
    hotelSearchPlaceholder: string;
    hotelQuickSearches: string[];
    planNotes: {
        freeWins: PlanNoteItem[];
        closedTraps: PlanNoteItem[];
    };
    essentials: {
        title: string;
        lede: string;
        gettingAroundLede: string;
        ticketsLede: string;
        ticketsCaption: string;
        ticketsCallout: string;
        arrivalsHeading: string;
        freeDaysLede: string;
        closureTraps: string;
        phrasesLede: string;
        sourcesCheckedOn: string;
        sourcesNote: string;
    };
}

export interface City {
    id: string;
    name: string;
    country: string;
    map: CityMapConfig;
    currency: {
        code: Currency;
        symbol: string;
    };
    heroArt: ComponentType<{ label: string }>;
    heroArtAlt: string;
    places: Place[];
    placesById: Record<string, Place>;
    /** Stable one-byte codes for shared links, including retired places. */
    shareCodes: Record<string, number>;
    dayMeta: Record<number, DayMeta>;
    getDayMeta: (day: number) => DayMeta;
    defaultSchedule: ScheduleEntry[];
    defaultDayCount: number;
    optionalIdeas: string[];
    airports: CityAirport[];
    essentials: CityEssentials;
    copy: CityCopy;
}

/** Raw data accepted by defineCity; derived fields are added by the helper. */
export type CityData = Omit<City, 'placesById' | 'getDayMeta' | 'defaultDayCount'>;

export interface CityMeta {
    id: string;
    name: string;
    country: string;
}
