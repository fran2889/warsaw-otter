export type Category = 'sights' | 'museums' | 'events' | 'food' | 'outdoors' | 'offbeat';

export type CostKind = 'free' | 'free-day' | 'paid' | 'tip';

export type TabId = 'explore' | 'map' | 'trip' | 'plan' | 'essentials';

/** Trip days are numbered from 1; calendar dates are derived from the trip range. */
export type DayId = number;

export type Weekday = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

/** Inclusive calendar date range for a trip, stored as YYYY-MM-DD. */
export interface TripDates {
    startDate: string;
    endDate: string;
}

/** A closed calendar span, both ends inclusive, stored as YYYY-MM-DD. */
export interface ClosedRange {
    from: string;
    to: string;
    note?: string;
}

export type FlightDirection = 'incoming' | 'outgoing';

/** Display currency for prices. Canonical amounts in the data stay PLN. */
export type Currency = 'PLN' | 'EUR';

/**
 * The single stored EUR→PLN rate used to convert PLN amounts for display.
 * Amounts are never duplicated per place — only this rate is persisted.
 */
export interface ExchangeRate {
    /** Polish złoty per €1, e.g. 4.447 means €1 = 4.4470 zł. */
    plnPerEur: number;
    /** Effective date of the rate, YYYY-MM-DD (publisher's business day). */
    date: string;
    /** Human-readable source, e.g. "National Bank of Poland". */
    source: string;
    /** ISO timestamp of when this rate was fetched, for the daily refresh check. */
    fetchedAt: string;
}

export interface Flight {
    id: string;
    direction: FlightDirection;
    /** Airline + number as typed, e.g. "LO 280". */
    flightNumber: string;
    /** City-side airport code: arrival airport for incoming flights, departure airport for outgoing. */
    airport: string;
    /** City or airport at the other end of the route, e.g. "London Heathrow (LHR)". */
    city: string;
    /** Local date at the origin airport, YYYY-MM-DD. */
    date: string;
    /** Local departure time, HH:MM. */
    departureTime: string;
    /** Local arrival time, HH:MM (optional). */
    arrivalTime?: string;
    notes?: string;
}

export interface Place {
    id: string;
    name: string;
    category: Category;
    area: string;
    costKind: CostKind;
    /** Short badge shown on cards, e.g. "Free", "Free Wed", "10 zł · free Thu". */
    costLabel: string;
    /** Full, plain-language price explanation. */
    priceNote: string;
    /**
     * Minimum realistic spend per person in PLN (0 when free or free on some days).
     * PLN is the single canonical currency — EUR display converts from these
     * numbers with the stored exchange rate, so amounts are never duplicated.
     */
    minCost: number;
    /** Typical upper-end spend per person in PLN (0 for always-free places). */
    maxCost: number;
    durationMin: number;
    summary: string;
    why: string;
    tip: string;
    address: string;
    /** Optional explicit search query for map links, when the name/address are not a clean POI. */
    mapQuery?: string;
    hours: string;
    freeDay?: string;
    /** Fixed calendar date for one-off events, e.g. "Wed 6 Jan 2027". */
    eventDate?: string;
    /** Machine-readable fixed date (YYYY-MM-DD) for date-aware scheduling. */
    eventIsoDate?: string;
    /** Weekdays when the place is closed (or its ticketed buildings are closed). */
    closedWeekdays?: Weekday[];
    /** Optional wording for the closed-weekday warning, e.g. gardens staying open. */
    closedNote?: string;
    /** Weekdays when entry is free. */
    freeWeekdays?: Weekday[];
    /** Specific dates or date spans when the place is closed. */
    closedRanges?: ClosedRange[];
    /** Timed programme for an event, shown on cards and in the detail dialog. */
    eventSchedule?: Array<{
        time: string;
        label: string;
    }>;
    /** Extra practical note shown under an event schedule, e.g. ticket coverage or doors. */
    eventNote?: string;
    /** Preferred start time when adding to the plan (defaults to the next free slot). */
    suggestedTime?: string;
    lat: number;
    lng: number;
    tags: string[];
    website?: {
        label: string;
        url: string;
    };
}

export interface ScheduleEntry {
    id: string;
    placeId: string;
    day: DayId;
    /** Local time in 24-hour "HH:MM" format. */
    time: string;
}

export interface Hotel {
    name: string;
    address: string;
    lat: number;
    lng: number;
}

export interface Coordinates {
    lat: number;
    lng: number;
}

export interface ToastAction {
    label: string;
    onClick: () => void;
}

export interface ToastMessage {
    id: number;
    text: string;
    /** Single action kept for existing callers. */
    action?: ToastAction;
    /** Multiple actions; takes precedence over `action` when present. */
    actions?: ToastAction[];
    /** Keep the toast visible until the user acts or dismisses it. */
    persistent?: boolean;
    /** Optional auto-dismiss override in milliseconds. */
    durationMs?: number;
}

export interface DayMeta {
    id: DayId;
    label: string;
    title: string;
    kicker: string;
    summary: string;
}

export interface ExploreFilters {
    category: 'all' | Category;
    freeOnly: boolean;
    favouritesOnly: boolean;
    query: string;
}
