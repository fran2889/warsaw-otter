/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';
import type { Flight, Hotel, ScheduleEntry, TripDates } from '../types';
import {
    buildShareUrl,
    decodeShareTrip,
    describeShareError,
    encodeShareTrip,
    hasTripData,
    MAX_ENCODED_PAYLOAD_LENGTH,
    mergeSharedTrip,
    type SharedTripData,
    ShareError,
    type ShareErrorCode,
    type TripSnapshot,
} from './share';

const SAMPLE_SCHEDULE: ScheduleEntry[] = [
    { id: 'src-1', placeId: 'old-town-market', day: 1, time: '09:00' },
    { id: 'src-2', placeId: 'royal-castle', day: 1, time: '10:30' },
    { id: 'src-3', placeId: 'wegetarianski-bar-mleczny', day: 1, time: '12:00' },
    { id: 'src-4', placeId: 'polin', day: 1, time: '13:30' },
    { id: 'src-5', placeId: 'vistula', day: 1, time: '18:30' },
    { id: 'src-6', placeId: 'kanonia', day: 2, time: '09:00' },
    { id: 'src-7', placeId: 'saxon-garden', day: 2, time: '09:50' },
    { id: 'src-8', placeId: 'palace-of-culture', day: 2, time: '11:00' },
    { id: 'src-9', placeId: 'blikle', day: 2, time: '12:20' },
    { id: 'src-10', placeId: 'lazienki', day: 2, time: '13:40' },
    { id: 'src-11', placeId: 'fotoplastikon', day: 2, time: '16:10' },
    { id: 'src-12', placeId: 'neon-museum', day: 2, time: '17:00' },
];

const SAMPLE_DATES: TripDates = { startDate: '2027-04-10', endDate: '2027-04-13' };

const SAMPLE_HOTEL: Hotel = {
    name: 'Hotel Bristol Warsaw',
    address: 'Krakowskie Przedmieście 42/44, 00-325 Warszawa, Poland',
    lat: 52.2427,
    lng: 21.0157,
};

const SAMPLE_FLIGHTS: Flight[] = [
    {
        id: 'src-flight-1',
        direction: 'incoming',
        flightNumber: 'LO 280',
        airport: 'WAW',
        city: 'London Heathrow (LHR)',
        date: '2027-04-10',
        departureTime: '08:15',
        arrivalTime: '11:35',
        notes: 'Terminal 2',
    },
    {
        id: 'src-flight-2',
        direction: 'outgoing',
        flightNumber: 'BA 847',
        airport: 'WAW',
        city: 'London Heathrow (LHR)',
        date: '2027-04-13',
        departureTime: '18:20',
        arrivalTime: '19:50',
    },
];

function sampleTrip(): TripSnapshot {
    return {
        schedule: SAMPLE_SCHEDULE.map(entry => ({ ...entry })),
        tripDates: { ...SAMPLE_DATES },
        hotel: { ...SAMPLE_HOTEL },
        flights: SAMPLE_FLIGHTS.map(flight => ({ ...flight })),
    };
}

function toBase64Url(bytes: Uint8Array): string {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
}

function rawPayload(body: number[], header = 1): string {
    return toBase64Url(Uint8Array.from([header, ...body]));
}

function packed(day: number, minutes: number): [number, number] {
    const value = (day << 11) | minutes;
    return [(value >>> 8) & 0xff, value & 0xff];
}

async function expectShareError(promise: Promise<unknown>, code: ShareErrorCode): Promise<void> {
    await expect(promise).rejects.toMatchObject({ name: 'ShareError', code });
}

async function deflateForBomb(bytes: Uint8Array): Promise<Uint8Array> {
    const stream = new CompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    const reading = (async () => {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
        }
    })();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
    await reading;
    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.length;
    }
    return result;
}

describe('share link encoding', () => {
    it('round-trips a plan with dates, hotel and flights and regenerates ids', async () => {
        const sample = sampleTrip();
        const payload = await encodeShareTrip({
            city: warsaw,
            ...sample,
            includeHotel: true,
            includeFlights: true,
        });
        const decoded = await decodeShareTrip(payload, warsaw);

        expect(decoded.includes).toEqual({ dates: true, hotel: true, flights: true });
        expect(decoded.skippedStops).toBe(0);
        expect(decoded.tripDates).toEqual(SAMPLE_DATES);
        expect(decoded.hotel).toEqual(SAMPLE_HOTEL);
        expect(decoded.schedule.map(({ placeId, day, time }) => ({ placeId, day, time }))).toEqual(
            sample.schedule.map(({ placeId, day, time }) => ({ placeId, day, time }))
        );
        expect(decoded.schedule.every(entry => !entry.id.startsWith('src-'))).toBe(true);
        expect(decoded.flights).toHaveLength(2);
        expect(decoded.flights.map(flight => flight.flightNumber)).toEqual(['LO 280', 'BA 847']);
        expect(decoded.flights.every(flight => !flight.id.startsWith('src-'))).toBe(true);
        expect(decoded.flights[0]).toMatchObject({ notes: 'Terminal 2', arrivalTime: '11:35' });
        expect(decoded.flights[1]).toMatchObject({ direction: 'outgoing', arrivalTime: '19:50' });
        expect(decoded.flights[1]?.notes).toBeUndefined();
    });

    it('omits opt-in hotel and flights while keeping plan and dates', async () => {
        const sample = sampleTrip();
        const payload = await encodeShareTrip({
            city: warsaw,
            ...sample,
            includeHotel: false,
            includeFlights: false,
        });
        const decoded = await decodeShareTrip(payload, warsaw);

        expect(decoded.includes).toEqual({ dates: true, hotel: false, flights: false });
        expect(decoded.hotel).toBeNull();
        expect(decoded.flights).toEqual([]);
        expect(decoded.tripDates).toEqual(SAMPLE_DATES);
        expect(decoded.schedule).toHaveLength(12);
    });

    it('uses deflate only when it shrinks the payload', async () => {
        const fullPayload = await encodeShareTrip({
            city: warsaw,
            ...sampleTrip(),
            includeHotel: true,
            includeFlights: true,
        });
        const fullHeader = fromBase64Url(fullPayload)[0] ?? 0;
        expect(fullHeader & 0x80).toBe(0x80);

        const tinyPayload = await encodeShareTrip({
            city: warsaw,
            schedule: [{ id: 'e', placeId: 'royal-castle', day: 1, time: '10:00' }],
            tripDates: null,
            hotel: null,
            flights: [],
            includeHotel: false,
            includeFlights: false,
        });
        const tinyHeader = fromBase64Url(tinyPayload)[0] ?? 0;
        expect(tinyHeader & 0x80).toBe(0);
        expect((await decodeShareTrip(tinyPayload, warsaw)).schedule).toMatchObject([
            { placeId: 'royal-castle', day: 1, time: '10:00' },
        ]);
    });

    it('keeps the 12-stop plan payload compact', async () => {
        const payload = await encodeShareTrip({
            city: warsaw,
            schedule: SAMPLE_SCHEDULE,
            tripDates: null,
            hotel: null,
            flights: [],
            includeHotel: false,
            includeFlights: false,
        });
        const url = buildShareUrl('https://example.com/travel-otter/', 'warsaw', payload);
        expect(payload.length).toBeLessThanOrEqual(60);
        expect(url.length).toBeLessThanOrEqual(130);
        expect(url).toContain('#/warsaw/share/');
    });

    it('skips invalid or unknown entries when encoding', async () => {
        const payload = await encodeShareTrip({
            city: warsaw,
            schedule: [
                { id: 'ok', placeId: 'royal-castle', day: 1, time: '10:00' },
                { id: 'dup', placeId: 'royal-castle', day: 2, time: '11:00' },
                { id: 'unknown', placeId: 'missing-place', day: 1, time: '09:00' },
                { id: 'bad-time', placeId: 'kanonia', day: 1, time: '99:99' },
                { id: 'bad-day', placeId: 'barbican', day: 99, time: '09:00' },
            ],
            tripDates: null,
            hotel: null,
            flights: [{ ...SAMPLE_FLIGHTS[0]!, airport: 'NOPE' }],
            includeHotel: false,
            includeFlights: true,
        });
        const decoded = await decodeShareTrip(payload, warsaw);
        expect(decoded.schedule).toMatchObject([{ placeId: 'royal-castle', day: 1, time: '10:00' }]);
        expect(decoded.flights).toEqual([]);
    });

    it('rejects a link with nothing to share', async () => {
        await expectShareError(
            encodeShareTrip({
                city: warsaw,
                schedule: [],
                tripDates: null,
                hotel: SAMPLE_HOTEL,
                flights: [],
                includeHotel: false,
                includeFlights: false,
            }),
            'nothing-to-share'
        );
    });
});

describe('share link decoding', () => {
    it('skips unknown and retired place codes with a notice count', async () => {
        const cityWithRetired = {
            ...warsaw,
            shareCodes: { ...warsaw.shareCodes, 'retired-place': 200 },
        };
        const body = [1, 3, 0, ...packed(1, 540), 200, ...packed(2, 600), 250, ...packed(3, 660)];
        const decoded = await decodeShareTrip(rawPayload(body), cityWithRetired);
        expect(decoded.schedule).toMatchObject([{ placeId: 'old-town-market', day: 1, time: '09:00' }]);
        expect(decoded.skippedStops).toBe(2);
    });

    it.each([
        ['empty payload', '', 'invalid'],
        ['invalid characters', 'not*base64', 'invalid'],
        ['bad base64 length', 'abcde', 'invalid'],
        ['newer version', rawPayload([0], 2), 'unsupported-version'],
        ['truncated compressed body', toBase64Url(Uint8Array.from([0x81, 1, 2, 3])), 'corrupt'],
        ['unknown section flags', rawPayload([0x80]), 'corrupt'],
        ['invalid stop day', rawPayload([1, 1, 0, 0, 0]), 'corrupt'],
        ['invalid stop time', rawPayload([1, 1, 0, ...packed(1, 1440)]), 'corrupt'],
        ['invalid date length', rawPayload([2, 0, 0, 0]), 'corrupt'],
        ['invalid hotel name', rawPayload([4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 'corrupt'],
        ['invalid utf-8 text', rawPayload([4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0xff, 0, 0]), 'corrupt'],
        ['invalid flight flags', rawPayload([8, 1, 8]), 'corrupt'],
        ['unknown airport', rawPayload([8, 1, 0, 9]), 'corrupt'],
        ['invalid flight time', rawPayload([8, 1, 0, 0, 0, 0, 0x05, 0xa0, 0, 0]), 'corrupt'],
        ['too many flights', rawPayload([8, 51]), 'too-large'],
        ['oversized encoded payload', 'A'.repeat(MAX_ENCODED_PAYLOAD_LENGTH + 1), 'too-large'],
        ['oversized raw body', toBase64Url(Uint8Array.from([1, ...new Array(4097).fill(0)])), 'too-large'],
    ])('rejects %s', async (_label, payload, code) => {
        await expectShareError(decodeShareTrip(payload, warsaw), code as ShareErrorCode);
    });

    it('rejects a compressed payload that expands past the cap', async () => {
        const compressed = await deflateForBomb(new Uint8Array(5000));
        const bytes = new Uint8Array(1 + compressed.length);
        bytes[0] = 0x81;
        bytes.set(compressed, 1);
        await expectShareError(decodeShareTrip(toBase64Url(bytes), warsaw), 'too-large');
    });
});

describe('shared trip merging', () => {
    const shared: SharedTripData = {
        schedule: [
            { id: 'shared-1', placeId: 'royal-castle', day: 2, time: '10:00' },
            { id: 'shared-2', placeId: 'kanonia', day: 1, time: '09:00' },
        ],
        tripDates: { startDate: '2027-06-01', endDate: '2027-06-04' },
        hotel: { name: 'Shared Hotel', address: 'Shared Street 1', lat: 52.23, lng: 21.01 },
        flights: [
            { ...SAMPLE_FLIGHTS[0]!, id: 'shared-flight-1' },
            { ...SAMPLE_FLIGHTS[1]!, id: 'shared-flight-2' },
        ],
        includes: { dates: true, hotel: true, flights: true },
        skippedStops: 0,
    };

    const local: TripSnapshot = {
        schedule: [{ id: 'local-1', placeId: 'royal-castle', day: 1, time: '13:30' }],
        tripDates: { startDate: '2027-05-01', endDate: '2027-05-03' },
        hotel: { name: 'Local Hotel', address: 'Local Street 1', lat: 52.24, lng: 21.02 },
        flights: [{ ...SAMPLE_FLIGHTS[0]!, id: 'local-flight-1' }],
    };

    it('adds only missing stops, fills gaps and skips duplicate flights', () => {
        const result = mergeSharedTrip(local, shared, 'add');
        expect(result.schedule).toHaveLength(2);
        expect(result.schedule).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ placeId: 'royal-castle', day: 1, time: '13:30' }),
                expect.objectContaining({ placeId: 'kanonia', day: 1, time: '09:00' }),
            ])
        );
        expect(result.tripDates).toEqual(local.tripDates);
        expect(result.hotel).toEqual(local.hotel);
        expect(result.flights).toHaveLength(2);
        expect(result.flights.map(flight => flight.flightNumber)).toEqual(['LO 280', 'BA 847']);
        expect(result.flights[0]?.id).toBe('local-flight-1');
        expect(result.flights[1]?.id).not.toBe('shared-flight-2');
    });

    it('fills missing local dates and hotel when adding', () => {
        const empty: TripSnapshot = { schedule: [], tripDates: null, hotel: null, flights: [] };
        const result = mergeSharedTrip(empty, shared, 'add');
        expect(result.schedule.map(({ placeId, day, time }) => ({ placeId, day, time }))).toEqual(
            shared.schedule
                .map(({ placeId, day, time }) => ({ placeId, day, time }))
                .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
        );
        expect(result.tripDates).toEqual(shared.tripDates);
        expect(result.hotel).toEqual(shared.hotel);
        expect(result.flights).toHaveLength(2);
        expect(result.flights.map(flight => flight.flightNumber)).toEqual(['LO 280', 'BA 847']);
        const omitted = { ...shared, includes: { dates: false, hotel: false, flights: false }, hotel: null };
        expect(mergeSharedTrip(empty, omitted, 'add').hotel).toBeNull();
    });

    it('replaces plan, dates, hotel and flights when included', () => {
        const result = mergeSharedTrip(local, shared, 'replace');
        expect(result.schedule).toEqual(shared.schedule);
        expect(result.tripDates).toEqual(shared.tripDates);
        expect(result.hotel).toEqual(shared.hotel);
        expect(result.flights).toEqual(shared.flights);
    });

    it('keeps local hotel and flights when replace omits them', () => {
        const omitted = { ...shared, hotel: null, includes: { dates: false, hotel: false, flights: false } };
        const result = mergeSharedTrip(local, omitted, 'replace');
        expect(result.schedule).toEqual(shared.schedule);
        expect(result.tripDates).toEqual(shared.tripDates);
        expect(result.hotel).toEqual(local.hotel);
        expect(result.flights).toEqual(local.flights);
    });

    it('reports whether local trip data exists', () => {
        expect(hasTripData({ schedule: [], tripDates: null, hotel: null, flights: [] })).toBe(false);
        expect(hasTripData({ ...local, schedule: [] })).toBe(true);
        expect(hasTripData({ ...local, tripDates: null })).toBe(true);
        expect(hasTripData({ ...local, hotel: null })).toBe(true);
        expect(hasTripData({ ...local, flights: [] })).toBe(true);
    });
});

describe('share helpers', () => {
    it('builds an absolute URL under a root or sub-path base', () => {
        expect(buildShareUrl('https://example.com/', 'warsaw', 'abc')).toBe('https://example.com/#/warsaw/share/abc');
        expect(buildShareUrl('https://example.com/travel-otter', 'warsaw', 'abc')).toBe(
            'https://example.com/travel-otter/#/warsaw/share/abc'
        );
    });

    it('describes each share error code', () => {
        expect(describeShareError(new ShareError('unsupported-version', 'x'))).toContain('newer version');
        expect(describeShareError(new ShareError('too-large', 'x'))).toContain('too large');
        expect(describeShareError(new ShareError('unsupported-browser', 'No support'))).toBe('No support');
        expect(describeShareError(new ShareError('nothing-to-share', 'x'))).toContain('anything to show');
        expect(describeShareError(new ShareError('corrupt', 'x'))).toContain('damaged or incomplete');
        expect(describeShareError(new Error('surprise'))).toBe('This shared link could not be opened.');
    });
});
