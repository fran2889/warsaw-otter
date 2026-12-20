import type { CityBounds } from '../cities/types';

export interface GeocodeResult {
    name: string;
    address: string;
    lat: number;
    lng: number;
}

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

interface NominatimPlace {
    lat: string;
    lon: string;
    display_name?: string;
    name?: string;
    namedetails?: Record<string, string>;
    address?: Record<string, string>;
}

function parseCoordinate(value: string): number | null {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function pickName(item: NominatimPlace, lat: number, lng: number, fallback: string): string {
    const named = item.namedetails?.name ?? item.name;
    if (typeof named === 'string' && named.trim() !== '') return named.trim();
    const address = item.address ?? {};
    const addressName =
        address.hotel ?? address.tourism ?? address.building ?? address.amenity ?? address.shop ?? address.road;
    if (addressName && addressName.trim() !== '') return addressName.trim();
    const firstPart = item.display_name?.split(',')[0]?.trim();
    if (firstPart) return firstPart;
    return `${fallback} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

function toResult(item: NominatimPlace, fallbackName: string): GeocodeResult | null {
    const lat = parseCoordinate(item.lat);
    const lng = parseCoordinate(item.lon);
    if (lat === null || lng === null) return null;
    const name = pickName(item, lat, lng, fallbackName);
    let address = item.display_name?.trim();
    if (address === undefined || address.length === 0) {
        address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
    return { name, address, lat, lng };
}

/**
 * Search for hotels, addresses and landmarks inside a city's bounding box.
 * Nominatim asks that requests are user-triggered (no autocomplete), so call this on submit.
 */
export async function searchCity(query: string, bounds: CityBounds, signal?: AbortSignal): Promise<GeocodeResult[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    const params = new URLSearchParams({
        q: trimmed,
        format: 'jsonv2',
        limit: '5',
        addressdetails: '1',
        namedetails: '1',
        viewbox: `${bounds.west},${bounds.north},${bounds.east},${bounds.south}`,
        bounded: '1',
        'accept-language': 'en',
    });

    const response = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
        signal,
        headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
        throw new Error(`Address lookup failed (${response.status})`);
    }

    const data = (await response.json()) as unknown;
    if (!Array.isArray(data)) return [];
    return data
        .map(item => toResult(item as NominatimPlace, 'Hotel'))
        .filter((item): item is GeocodeResult => item !== null);
}

/** Turn map coordinates into a human-friendly hotel name/address. */
export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal): Promise<GeocodeResult> {
    const params = new URLSearchParams({
        lat: String(lat),
        lon: String(lng),
        format: 'jsonv2',
        zoom: '18',
        addressdetails: '1',
        namedetails: '1',
        'accept-language': 'en',
    });

    const response = await fetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, {
        signal,
        headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
        throw new Error(`Reverse lookup failed (${response.status})`);
    }
    const item = (await response.json()) as NominatimPlace;
    const result = toResult(item, 'Dropped pin');
    return (
        result ?? {
            name: 'Dropped pin',
            address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            lat,
            lng,
        }
    );
}
