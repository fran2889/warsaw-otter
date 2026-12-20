import { afterEach, describe, expect, it, vi } from 'vitest';

import { warsaw } from '../cities/warsaw';
import { reverseGeocode, searchCity } from './geocoding';

const BOUNDS = warsaw.map.bounds;

function jsonResponse(payload: unknown, status = 200): Response {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('searchCity', () => {
    it('returns nothing for very short queries without calling the network', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        expect(await searchCity(' ', BOUNDS)).toEqual([]);
        expect(await searchCity('a', BOUNDS)).toEqual([]);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('maps Nominatim results and keeps the lookup bounded to Warsaw', async () => {
        const fetchMock = vi.fn(async () =>
            jsonResponse([
                {
                    lat: '52.2419',
                    lon: '21.0155',
                    display_name: 'Hotel Bristol, Krakowskie Przedmieście 42/44, Warszawa, Polska',
                    namedetails: { name: 'Hotel Bristol' },
                },
                { lat: 'not-a-number', lon: '21.0', display_name: 'Broken result' },
            ])
        );
        vi.stubGlobal('fetch', fetchMock);

        const results = await searchCity('Hotel Bristol', BOUNDS);
        expect(results).toEqual([
            {
                name: 'Hotel Bristol',
                address: 'Hotel Bristol, Krakowskie Przedmieście 42/44, Warszawa, Polska',
                lat: 52.2419,
                lng: 21.0155,
            },
        ]);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const requestedUrl = String((fetchMock.mock.calls[0] as unknown[])[0]);
        expect(requestedUrl).toContain('nominatim.openstreetmap.org/search');
        expect(requestedUrl).toContain('bounded=1');
        expect(requestedUrl).toContain('viewbox=20.85%2C52.36%2C21.32%2C52.09');
        expect(requestedUrl).toContain('viewbox=');
        expect(requestedUrl).toContain('q=Hotel+Bristol');
    });

    it('throws when the service responds with an error', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => jsonResponse({}, 503))
        );
        await expect(searchCity('Hotel Bristol', BOUNDS)).rejects.toThrow(/Address lookup failed/);
    });
});

describe('reverseGeocode', () => {
    it('turns coordinates into a named place', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                jsonResponse({
                    lat: '52.2479',
                    lon: '21.0153',
                    display_name: 'Zamek Królewski, Plac Zamkowy 4, Warszawa, Polska',
                    namedetails: { name: 'Zamek Królewski' },
                })
            )
        );

        await expect(reverseGeocode(52.2479, 21.0153)).resolves.toEqual({
            name: 'Zamek Królewski',
            address: 'Zamek Królewski, Plac Zamkowy 4, Warszawa, Polska',
            lat: 52.2479,
            lng: 21.0153,
        });
    });

    it('falls back to a dropped pin when the response has no usable coordinates', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => jsonResponse({ error: 'nope' }))
        );
        const fallback = await reverseGeocode(52.25, 21.01);
        expect(fallback.name).toBe('Dropped pin');
        expect(fallback.address).toBe('52.25000, 21.01000');
        expect(fallback.lat).toBe(52.25);
    });
});
