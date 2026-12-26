import type { CityAirport } from '../cities/types';
import type { Flight, FlightDirection, TripDates } from '../types';
import { formatFlightDate, formatTripDateRange, isValidFlightDate, isValidIsoDate, isValidTripDates } from './dates';
import { isValidTime } from './schedule';

export { formatFlightDate, isValidFlightDate };

export function airportCodes(airports: CityAirport[]): string[] {
    return airports.map(airport => airport.code);
}

export function getAirport(airports: CityAirport[], code: string): CityAirport | undefined {
    return airports.find(airport => airport.code === code);
}
export const FLIGHT_DIRECTIONS: FlightDirection[] = ['incoming', 'outgoing'];

export const DIRECTION_LABELS: Record<FlightDirection, string> = {
    incoming: 'Incoming',
    outgoing: 'Outgoing',
};

export type FlightDraft = Omit<Flight, 'id'>;

/** Validate flight data coming from localStorage. Returns null if the value is not a list. */
export function sanitizeFlights(value: unknown, airports: CityAirport[]): Flight[] | null {
    if (!Array.isArray(value)) return null;
    const seen = new Set<string>();
    const cleaned: Flight[] = [];

    for (const item of value) {
        if (typeof item !== 'object' || item === null) continue;
        const candidate = item as Partial<Flight>;
        if (typeof candidate.id !== 'string' || candidate.id === '' || seen.has(candidate.id)) continue;
        if (candidate.direction !== 'incoming' && candidate.direction !== 'outgoing') continue;
        if (typeof candidate.flightNumber !== 'string' || candidate.flightNumber.trim() === '') continue;
        if (typeof candidate.airport !== 'string' || !airports.some(airport => airport.code === candidate.airport))
            continue;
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

export function formatFlightRoute(
    flight: Pick<Flight, 'direction' | 'airport' | 'city'>,
    airports: CityAirport[]
): string {
    const airport = getAirport(airports, flight.airport);
    const airportName = airport?.name ?? flight.airport;
    return flight.direction === 'incoming' ? `${flight.city} → ${airportName}` : `${airportName} → ${flight.city}`;
}

export function formatFlightTimes(flight: Pick<Flight, 'departureTime' | 'arrivalTime'>): string {
    return flight.arrivalTime
        ? `Departs ${flight.departureTime} · Arrives ${flight.arrivalTime}`
        : `Departs ${flight.departureTime}`;
}

/** Suggested date for a new flight: arrival day for incoming, departure day for outgoing. */
export function defaultFlightDate(direction: FlightDirection, tripDates: TripDates | null): string {
    if (!tripDates || !isValidTripDates(tripDates)) return '';
    return direction === 'incoming' ? tripDates.startDate : tripDates.endDate;
}

export interface FlightDateTripNote {
    status: 'warning' | 'aligned' | 'inside';
    message: string;
}

/** Gentle, non-blocking note comparing a flight date with the trip range. */
export function flightDateTripNote(
    direction: FlightDirection,
    date: string,
    tripDates: TripDates | null
): FlightDateTripNote | null {
    if (!tripDates || !isValidTripDates(tripDates) || !isValidIsoDate(date)) return null;

    const range = formatTripDateRange(tripDates.startDate, tripDates.endDate);
    if (date < tripDates.startDate || date > tripDates.endDate) {
        return {
            status: 'warning',
            message: `This date is outside your trip dates (${range}). You can still save the flight.`,
        };
    }
    if (date === tripDates.startDate) {
        return {
            status: 'aligned',
            message:
                direction === 'incoming'
                    ? `Matches your trip start date (${range}) — arrival day.`
                    : `Matches your trip start date (${range}).`,
        };
    }
    if (date === tripDates.endDate) {
        return {
            status: 'aligned',
            message:
                direction === 'outgoing'
                    ? `Matches your trip end date (${range}) — departure day.`
                    : `Matches your trip end date (${range}).`,
        };
    }
    return { status: 'inside', message: `Falls within your trip dates (${range}).` };
}
