import type { Flight, FlightDirection, WarsawAirportCode } from '../types';
import { isValidTime } from './schedule';

export const AIRPORTS: Record<
    WarsawAirportCode,
    { code: WarsawAirportCode; name: string; shortName: string; transfer: string }
> = {
    WAW: {
        code: 'WAW',
        name: 'Warsaw Chopin Airport',
        shortName: 'Chopin (WAW)',
        transfer:
            'Chopin (WAW) is about 10 km from the centre — bus 175 runs to the centre and Old Town; S2/S3 trains also head into the city.',
    },
    WMI: {
        code: 'WMI',
        name: 'Warsaw Modlin Airport',
        shortName: 'Modlin (WMI)',
        transfer:
            'Modlin (WMI) is about 35 km north-west — allow around 1h15 by shuttle bus + train, or take a licensed taxi.',
    },
};

export const AIRPORT_CODES: WarsawAirportCode[] = ['WAW', 'WMI'];
export const FLIGHT_DIRECTIONS: FlightDirection[] = ['incoming', 'outgoing'];

export const DIRECTION_LABELS: Record<FlightDirection, string> = {
    incoming: 'Incoming',
    outgoing: 'Outgoing',
};

export type FlightDraft = Omit<Flight, 'id'>;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidFlightDate(value: string): boolean {
    if (!DATE_PATTERN.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Validate flight data coming from localStorage. Returns null if the value is not a list. */
export function sanitizeFlights(value: unknown): Flight[] | null {
    if (!Array.isArray(value)) return null;
    const seen = new Set<string>();
    const cleaned: Flight[] = [];

    for (const item of value) {
        if (typeof item !== 'object' || item === null) continue;
        const candidate = item as Partial<Flight>;
        if (typeof candidate.id !== 'string' || candidate.id === '' || seen.has(candidate.id)) continue;
        if (candidate.direction !== 'incoming' && candidate.direction !== 'outgoing') continue;
        if (typeof candidate.flightNumber !== 'string' || candidate.flightNumber.trim() === '') continue;
        if (candidate.airport !== 'WAW' && candidate.airport !== 'WMI') continue;
        if (typeof candidate.city !== 'string' || candidate.city.trim() === '') continue;
        if (typeof candidate.date !== 'string' || !isValidFlightDate(candidate.date)) continue;
        if (typeof candidate.departureTime !== 'string' || !isValidTime(candidate.departureTime)) continue;

        const arrivalTime =
            typeof candidate.arrivalTime === 'string' && isValidTime(candidate.arrivalTime)
                ? candidate.arrivalTime
                : undefined;
        const notes =
            typeof candidate.notes === 'string' && candidate.notes.trim() !== ''
                ? candidate.notes.trim().slice(0, 240)
                : undefined;

        seen.add(candidate.id);
        cleaned.push({
            id: candidate.id,
            direction: candidate.direction,
            flightNumber: candidate.flightNumber.trim().slice(0, 24),
            airport: candidate.airport,
            city: candidate.city.trim().slice(0, 80),
            date: candidate.date,
            departureTime: candidate.departureTime,
            ...(arrivalTime ? { arrivalTime } : {}),
            ...(notes ? { notes } : {}),
        });
    }

    return cleaned;
}

export function nextFlightId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `flight-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sortFlights(flights: Flight[]): Flight[] {
    return [...flights].sort(
        (a, b) =>
            a.date.localeCompare(b.date) || a.departureTime.localeCompare(b.departureTime) || a.id.localeCompare(b.id)
    );
}

/** "2027-01-06" → "Wed 6 Jan 2027" (UTC, so the calendar date never shifts). */
export function formatFlightDate(date: string): string {
    if (!isValidFlightDate(date)) return date;
    const parsed = new Date(`${date}T12:00:00Z`);
    const parts = new Intl.DateTimeFormat('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    }).formatToParts(parsed);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? '';
    return `${part('weekday')} ${part('day')} ${part('month')} ${part('year')}`;
}

export function formatFlightRoute(flight: Pick<Flight, 'direction' | 'airport' | 'city'>): string {
    const airport = AIRPORTS[flight.airport];
    return flight.direction === 'incoming' ? `${flight.city} → ${airport.name}` : `${airport.name} → ${flight.city}`;
}

export function formatFlightTimes(flight: Pick<Flight, 'departureTime' | 'arrivalTime'>): string {
    return flight.arrivalTime
        ? `Departs ${flight.departureTime} · Arrives ${flight.arrivalTime}`
        : `Departs ${flight.departureTime}`;
}
