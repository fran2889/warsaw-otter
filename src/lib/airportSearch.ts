import { EUROPEAN_AIRPORTS } from '../data/airports';
import { normalizeSearchText } from './format';

export interface AirportOption {
    iata: string;
    name: string;
    city: string;
    country: string;
    large: boolean;
    /** Value written into the free-text city/airport field, e.g. "London Heathrow Airport (LHR)". */
    label: string;
}

const AIRPORTS: AirportOption[] = EUROPEAN_AIRPORTS.map(([iata, name, city, country, large]) => ({
    iata,
    name,
    city,
    country,
    large: large === 1,
    label: `${name} (${iata})`,
}));

const BY_IATA = new Map(AIRPORTS.map(airport => [airport.iata, airport]));

/** Curated shortlist used for empty-query suggestions and as a tie-breaker for common queries. */
const POPULAR_IATA = [
    'LHR',
    'CDG',
    'AMS',
    'FRA',
    'MAD',
    'BCN',
    'FCO',
    'MUC',
    'ZRH',
    'VIE',
    'CPH',
    'DUB',
    'LIS',
    'WAW',
    'WMI',
    'KRK',
    'GDN',
    'PRG',
    'BUD',
    'BER',
    'BRU',
    'ARN',
    'OSL',
    'HEL',
    'ATH',
    'IST',
    'MXP',
    'VCE',
    'PMI',
    'AGP',
    'MAN',
    'STN',
    'LGW',
    'LTN',
    'LCY',
    'DUS',
    'HAM',
    'EDI',
    'NAP',
    'OTP',
    'SOF',
];

const POPULARITY = new Map(POPULAR_IATA.map((code, index) => [code, index]));

interface IndexedAirport {
    airport: AirportOption;
    iata: string;
    name: string;
    city: string;
    country: string;
    nameWords: string[];
}

const INDEX: IndexedAirport[] = AIRPORTS.map(airport => {
    const name = normalizeSearchText(airport.name);
    return {
        airport,
        iata: normalizeSearchText(airport.iata),
        name,
        city: normalizeSearchText(airport.city),
        country: normalizeSearchText(airport.country),
        nameWords: name.split(/[\s\-/]+/).filter(Boolean),
    };
});

function normalizeQuery(query: string): string {
    return normalizeSearchText(query)
        .replace(/[(),.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Major airports shown when the field is focused with an empty query. */
export function popularAirports(limit = 8): AirportOption[] {
    const options: AirportOption[] = [];
    for (const code of POPULAR_IATA) {
        const airport = BY_IATA.get(code);
        if (airport) options.push(airport);
        if (options.length >= limit) break;
    }
    return options;
}

function matchScore(entry: IndexedAirport, query: string): number {
    if (entry.iata === query) return 0;
    if (entry.iata.startsWith(query)) return 1;
    if (entry.city === query) return 2;
    if (entry.city.startsWith(query)) return 3;
    if (entry.name.startsWith(query)) return 4;
    if (entry.nameWords.some(word => word.startsWith(query))) return 5;
    if (entry.city.includes(query) || entry.name.includes(query)) return 6;
    if (entry.country.startsWith(query)) return 7;
    return -1;
}

/**
 * Rank European airports by IATA code, city, airport name and country.
 * Exact/prefix code matches win, then city/name prefixes, then substring matches;
 * popular hubs break ties and larger airports rank above smaller ones.
 */
export function searchAirports(query: string, limit = 8): AirportOption[] {
    const normalized = normalizeQuery(query);
    if (normalized === '') return popularAirports(limit);

    const matches: Array<{ airport: AirportOption; score: number; popularity: number }> = [];

    for (const entry of INDEX) {
        const score = matchScore(entry, normalized);
        if (score < 0) continue;
        matches.push({
            airport: entry.airport,
            score,
            popularity: POPULARITY.get(entry.airport.iata) ?? 999,
        });
    }

    matches.sort(
        (a, b) =>
            a.score - b.score ||
            a.popularity - b.popularity ||
            Number(b.airport.large) - Number(a.airport.large) ||
            a.airport.name.localeCompare(b.airport.name, 'en')
    );

    return matches.slice(0, limit).map(match => match.airport);
}

export function getAirportByIata(iata: string): AirportOption | undefined {
    return BY_IATA.get(iata.toUpperCase());
}
