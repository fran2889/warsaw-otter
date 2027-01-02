/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import type { City } from '../cities/types';
import type { Flight, FlightDirection, Hotel, ScheduleEntry, TripDates } from '../types';
import { addDays, daysBetweenInclusive, isValidTripDates, MAX_TRIP_DAYS } from './dates';
import { nextFlightId, sanitizeFlights, sortFlights } from './flights';
import { formatShareRoute } from './routing';
import { isValidTime, minutesToTime, nextEntryId, sortSchedule, timeToMinutes } from './schedule';
import { sanitizeHotel } from './storage';

const SHARE_VERSION = 1;
const HEADER_VERSION_MASK = 0x7f;
const COMPRESSED_FLAG = 0x80;

const FLAG_STOPS = 1 << 0;
const FLAG_DATES = 1 << 1;
const FLAG_HOTEL = 1 << 2;
const FLAG_FLIGHTS = 1 << 3;
const KNOWN_FLAGS = FLAG_STOPS | FLAG_DATES | FLAG_HOTEL | FLAG_FLIGHTS;

const EPOCH_DATE = '1970-01-01';
const MAX_SHARED_FLIGHTS = 50;
const MAX_STRING_BYTES = 1024;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder('utf-8', { fatal: true });

/** Hard caps for untrusted share payloads. */
export const MAX_ENCODED_PAYLOAD_LENGTH = 6144;
export const MAX_DECODED_BYTES = 4096;
/** Warn in the share dialog once the full URL grows past this length. */
export const SHARE_URL_WARNING_LENGTH = 1800;

export type ShareErrorCode =
    'invalid' | 'corrupt' | 'unsupported-version' | 'unsupported-browser' | 'too-large' | 'nothing-to-share';

export class ShareError extends Error {
    readonly code: ShareErrorCode;

    constructor(code: ShareErrorCode, message: string) {
        super(message);
        this.name = 'ShareError';
        this.code = code;
    }
}

export interface SharedTripIncludes {
    dates: boolean;
    hotel: boolean;
    flights: boolean;
}

export interface TripSnapshot {
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    flights: Flight[];
}

export interface SharedTripData extends TripSnapshot {
    includes: SharedTripIncludes;
    skippedStops: number;
}

export interface ShareEncodeInput extends TripSnapshot {
    city: City;
    includeHotel: boolean;
    includeFlights: boolean;
}

export type ShareMergeMode = 'replace' | 'add';

interface StopRecord {
    code: number;
    day: number;
    minutes: number;
}

interface EncodedDates {
    startDay: number;
    length: number;
}

interface EncodedFlight {
    flight: Flight;
    airportIndex: number;
    dateDay: number;
    outgoing: boolean;
    hasArrival: boolean;
    hasNotes: boolean;
}

interface EncodedSections {
    flags: number;
    stops: StopRecord[];
    dates: EncodedDates | null;
    hotel: Hotel | null;
    flights: EncodedFlight[];
}

class ByteWriter {
    private readonly bytes: number[] = [];

    writeU8(value: number): void {
        this.bytes.push(value & 0xff);
    }

    writeU16(value: number): void {
        this.bytes.push((value >>> 8) & 0xff, value & 0xff);
    }

    writeU32(value: number): void {
        this.bytes.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
    }

    writeI32(value: number): void {
        this.writeU32(value >>> 0);
    }

    writeString(value: string): void {
        const encoded = TEXT_ENCODER.encode(value);
        if (encoded.length > 0xffff) {
            throw new ShareError('too-large', 'A shared text field is too long.');
        }
        this.writeU16(encoded.length);
        for (const byte of encoded) this.bytes.push(byte);
    }

    toBytes(): Uint8Array {
        return Uint8Array.from(this.bytes);
    }
}

class ByteReader {
    private readonly bytes: Uint8Array;
    private readonly view: DataView;
    private offset = 0;

    constructor(bytes: Uint8Array) {
        this.bytes = bytes;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    private ensure(length: number): void {
        if (length < 0 || this.offset + length > this.bytes.length) {
            throw new ShareError('corrupt', 'The shared link is truncated.');
        }
    }

    readU8(): number {
        this.ensure(1);
        const value = this.bytes[this.offset] ?? 0;
        this.offset += 1;
        return value;
    }

    readU16(): number {
        this.ensure(2);
        const value = this.view.getUint16(this.offset, false);
        this.offset += 2;
        return value;
    }

    readI32(): number {
        this.ensure(4);
        const value = this.view.getInt32(this.offset, false);
        this.offset += 4;
        return value;
    }

    readString(maxBytes = MAX_STRING_BYTES): string {
        const length = this.readU16();
        if (length > maxBytes) throw new ShareError('corrupt', 'The shared link has an oversized text field.');
        this.ensure(length);
        const start = this.offset;
        this.offset += length;
        try {
            return TEXT_DECODER.decode(this.bytes.subarray(start, start + length));
        } catch {
            throw new ShareError('corrupt', 'The shared link contains invalid text.');
        }
    }

    expectEnd(): void {
        if (this.remaining !== 0) throw new ShareError('corrupt', 'The shared link has unexpected trailing data.');
    }

    get remaining(): number {
        return this.bytes.length - this.offset;
    }
}

function bytesToBase64Url(bytes: Uint8Array): string {
    let binary = '';
    const chunkSize = 0x8000;
    for (let index = 0; index < bytes.length; index += chunkSize) {
        const chunk = bytes.subarray(index, index + chunkSize);
        binary += String.fromCharCode(...chunk);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(payload: string): Uint8Array {
    if (payload.length === 0) throw new ShareError('invalid', 'The shared link is missing its payload.');
    if (payload.length > MAX_ENCODED_PAYLOAD_LENGTH) {
        throw new ShareError('too-large', 'The shared link is too large to open safely.');
    }
    if (!BASE64URL_PATTERN.test(payload) || payload.length % 4 === 1) {
        throw new ShareError('invalid', 'The shared link payload is not valid.');
    }
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (payload.length % 4)) % 4);
    let binary: string;
    try {
        binary = atob(padded);
    } catch {
        throw new ShareError('invalid', 'The shared link payload is not valid.');
    }
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
}

async function collectStream(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array> {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > maxBytes) {
                await reader.cancel();
                throw new ShareError('too-large', 'The shared link expands beyond the safe size limit.');
            }
            chunks.push(value);
        }
    } catch (error) {
        if (error instanceof ShareError) throw error;
        throw new ShareError('corrupt', 'The shared link could not be decompressed.');
    } finally {
        reader.releaseLock();
    }
    return concatenate(chunks, total);
}

function concatenate(chunks: Uint8Array[], total: number): Uint8Array {
    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return result;
}

async function runCompressionStream(
    bytes: Uint8Array,
    stream: CompressionStream | DecompressionStream,
    maxBytes: number
): Promise<Uint8Array> {
    const writer = stream.writable.getWriter();
    const collected = collectStream(stream.readable, maxBytes);
    const writing = writer.write(new Uint8Array(bytes)).then(async () => {
        await writer.close();
    });
    const [writeResult, readResult] = await Promise.allSettled([writing, collected]);
    if (readResult.status === 'rejected') throw readResult.reason;
    if (writeResult.status === 'rejected') throw writeResult.reason;
    return readResult.value;
}

async function compressIfSmaller(bytes: Uint8Array): Promise<Uint8Array | null> {
    if (typeof CompressionStream === 'undefined') return null;
    try {
        const compressed = await runCompressionStream(bytes, new CompressionStream('deflate-raw'), bytes.length);
        return compressed.length < bytes.length ? compressed : null;
    } catch {
        return null;
    }
}

async function decompressRaw(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array> {
    if (typeof DecompressionStream === 'undefined') {
        throw new ShareError('unsupported-browser', 'This browser cannot open compressed share links.');
    }
    try {
        return await runCompressionStream(bytes, new DecompressionStream('deflate-raw'), maxBytes);
    } catch (error) {
        if (error instanceof ShareError) throw error;
        throw new ShareError('corrupt', 'The shared link could not be decompressed.');
    }
}

function dateToEpochDay(date: string): number {
    const time = Date.parse(`${date}T00:00:00Z`);
    const epoch = Date.parse(`${EPOCH_DATE}T00:00:00Z`);
    return Math.round((time - epoch) / 86_400_000);
}

function isEncodableStop(entry: ScheduleEntry): boolean {
    const validDay = Number.isInteger(entry.day) && entry.day >= 1 && entry.day <= MAX_TRIP_DAYS;
    return validDay && isValidTime(entry.time);
}

function collectStops(input: ShareEncodeInput): StopRecord[] {
    const records: StopRecord[] = [];
    const seen = new Set<string>();
    for (const entry of sortSchedule(input.schedule.filter(isEncodableStop))) {
        const code = input.city.shareCodes[entry.placeId];
        if (code === undefined || seen.has(entry.placeId) || !input.city.placesById[entry.placeId]) continue;
        seen.add(entry.placeId);
        records.push({ code, day: entry.day, minutes: timeToMinutes(entry.time) });
        if (records.length >= 0xff) break;
    }
    return records;
}

function collectDates(tripDates: TripDates | null): EncodedDates | null {
    if (!tripDates || !isValidTripDates(tripDates)) return null;
    const startDay = dateToEpochDay(tripDates.startDate);
    if (startDay < 0 || startDay > 0xffff) return null;
    return { startDay, length: daysBetweenInclusive(tripDates.startDate, tripDates.endDate) };
}

function collectFlights(input: ShareEncodeInput): EncodedFlight[] {
    if (!input.includeFlights || input.flights.length === 0) return [];
    const sanitized = sanitizeFlights(input.flights, input.city.airports) ?? [];
    const records: EncodedFlight[] = [];
    for (const flight of sortFlights(sanitized)) {
        const airportIndex = input.city.airports.findIndex(airport => airport.code === flight.airport);
        const dateDay = dateToEpochDay(flight.date);
        if (airportIndex < 0 || dateDay < 0 || dateDay > 0xffff) continue;
        records.push({
            flight,
            airportIndex,
            dateDay,
            outgoing: flight.direction === 'outgoing',
            hasArrival: Boolean(flight.arrivalTime),
            hasNotes: Boolean(flight.notes),
        });
        if (records.length >= MAX_SHARED_FLIGHTS) break;
    }
    return records;
}

function collectSections(input: ShareEncodeInput): EncodedSections {
    const stops = collectStops(input);
    const dates = collectDates(input.tripDates);
    const hotel = input.includeHotel && input.hotel ? sanitizeHotel(input.hotel) : null;
    const flights = collectFlights(input);
    let flags = 0;
    if (stops.length > 0) flags |= FLAG_STOPS;
    if (dates) flags |= FLAG_DATES;
    if (hotel) flags |= FLAG_HOTEL;
    if (flights.length > 0) flags |= FLAG_FLIGHTS;
    return { flags, stops, dates, hotel, flights };
}

function writeFlight(writer: ByteWriter, item: EncodedFlight): void {
    const flight = item.flight;
    const flags = (item.outgoing ? 1 : 0) | (item.hasArrival ? 2 : 0) | (item.hasNotes ? 4 : 0);
    writer.writeU8(flags);
    writer.writeU8(item.airportIndex);
    writer.writeU16(item.dateDay);
    writer.writeU16(timeToMinutes(flight.departureTime));
    writer.writeU16(flight.arrivalTime ? timeToMinutes(flight.arrivalTime) : 0);
    writer.writeString(flight.flightNumber);
    writer.writeString(flight.city);
    if (flight.notes) writer.writeString(flight.notes);
}

function writeStops(writer: ByteWriter, stops: StopRecord[]): void {
    writer.writeU8(stops.length);
    for (const stop of stops) {
        writer.writeU8(stop.code);
        writer.writeU16((stop.day << 11) | stop.minutes);
    }
}

function writeHotel(writer: ByteWriter, hotel: Hotel): void {
    writer.writeI32(Math.round(hotel.lat * 1_000_000));
    writer.writeI32(Math.round(hotel.lng * 1_000_000));
    writer.writeString(hotel.name);
    writer.writeString(hotel.address);
}

function writeBody(sections: EncodedSections): Uint8Array {
    const writer = new ByteWriter();
    writer.writeU8(sections.flags);
    if (sections.stops.length > 0) writeStops(writer, sections.stops);
    if (sections.dates) {
        writer.writeU16(sections.dates.startDay);
        writer.writeU8(sections.dates.length);
    }
    if (sections.hotel) writeHotel(writer, sections.hotel);
    if (sections.flights.length > 0) {
        writer.writeU8(sections.flights.length);
        for (const flight of sections.flights) writeFlight(writer, flight);
    }
    return writer.toBytes();
}

/** Encode a plan and optional metadata into a compact base64url link payload. */
export async function encodeShareTrip(input: ShareEncodeInput): Promise<string> {
    const sections = collectSections(input);
    if (sections.flags === 0) throw new ShareError('nothing-to-share', 'There is nothing to share yet.');
    const body = writeBody(sections);
    if (body.length > MAX_DECODED_BYTES) {
        throw new ShareError('too-large', 'This trip has too much detail to fit in a share link.');
    }
    const compressed = await compressIfSmaller(body);
    const payloadBody = compressed ?? body;
    const bytes = new Uint8Array(1 + payloadBody.length);
    bytes[0] = SHARE_VERSION | (compressed ? COMPRESSED_FLAG : 0);
    bytes.set(payloadBody, 1);
    const encoded = bytesToBase64Url(bytes);
    if (encoded.length > MAX_ENCODED_PAYLOAD_LENGTH) {
        throw new ShareError('too-large', 'This trip has too much detail to fit in a share link.');
    }
    return encoded;
}

function buildPlaceIdByCode(shareCodes: Record<string, number>): Map<number, string> {
    const lookup = new Map<number, string>();
    for (const [placeId, code] of Object.entries(shareCodes)) {
        if (!lookup.has(code)) lookup.set(code, placeId);
    }
    return lookup;
}

interface StopRecordRead {
    schedule: ScheduleEntry[];
    skipped: number;
}

function readStops(reader: ByteReader, city: City): StopRecordRead {
    const count = reader.readU8();
    const placeIdByCode = buildPlaceIdByCode(city.shareCodes);
    const entries: ScheduleEntry[] = [];
    const seen = new Set<string>();
    let skipped = 0;
    for (let index = 0; index < count; index += 1) {
        const code = reader.readU8();
        const packed = reader.readU16();
        const day = packed >>> 11;
        const minutes = packed & 0x7ff;
        if (day < 1 || day > MAX_TRIP_DAYS || minutes >= 1440) {
            throw new ShareError('corrupt', 'The shared link has an invalid stop time.');
        }
        const placeId = placeIdByCode.get(code);
        if (!placeId || !city.placesById[placeId]) {
            skipped += 1;
            continue;
        }
        if (seen.has(placeId)) continue;
        seen.add(placeId);
        entries.push({ id: nextEntryId(), placeId, day, time: minutesToTime(minutes) });
    }
    return { schedule: sortSchedule(entries), skipped };
}

function readDates(reader: ByteReader): TripDates {
    const startDay = reader.readU16();
    const length = reader.readU8();
    if (length < 1 || length > MAX_TRIP_DAYS) {
        throw new ShareError('corrupt', 'The shared link has an invalid trip length.');
    }
    const startDate = addDays(EPOCH_DATE, startDay);
    const dates: TripDates = { startDate, endDate: addDays(startDate, length - 1) };
    if (!isValidTripDates(dates)) throw new ShareError('corrupt', 'The shared link has invalid trip dates.');
    return dates;
}

function readHotel(reader: ByteReader): Hotel {
    const lat = reader.readI32() / 1_000_000;
    const lng = reader.readI32() / 1_000_000;
    const name = reader.readString();
    const address = reader.readString();
    const hotel = sanitizeHotel({ name, address, lat, lng });
    if (!hotel) throw new ShareError('corrupt', 'The shared link has an invalid hotel.');
    return hotel;
}

interface FlightHeaderRead {
    flags: number;
    airportCode: string;
    date: string;
    departureTime: string;
    arrivalTime: string | null;
}

function readFlightHeader(reader: ByteReader, city: City): FlightHeaderRead {
    const flags = reader.readU8();
    if ((flags & ~0x07) !== 0) throw new ShareError('corrupt', 'The shared link has invalid flight flags.');
    const airport = city.airports[reader.readU8()];
    if (!airport) throw new ShareError('corrupt', 'The shared link references an unknown airport.');
    const date = addDays(EPOCH_DATE, reader.readU16());
    const departureMinutes = reader.readU16();
    const arrivalMinutes = reader.readU16();
    const hasArrival = Boolean(flags & 2);
    if (departureMinutes >= 1440 || (hasArrival && arrivalMinutes >= 1440)) {
        throw new ShareError('corrupt', 'The shared link has an invalid flight time.');
    }
    return {
        flags,
        airportCode: airport.code,
        date,
        departureTime: minutesToTime(departureMinutes),
        arrivalTime: hasArrival ? minutesToTime(arrivalMinutes) : null,
    };
}

function readFlight(reader: ByteReader, city: City): Flight {
    const header = readFlightHeader(reader, city);
    const flightNumber = reader.readString(128);
    const cityName = reader.readString(256);
    const notes = header.flags & 4 ? reader.readString() : undefined;
    const direction: FlightDirection = header.flags & 1 ? 'outgoing' : 'incoming';
    const candidate: Flight = {
        id: nextFlightId(),
        direction,
        flightNumber,
        airport: header.airportCode,
        city: cityName,
        date: header.date,
        departureTime: header.departureTime,
        ...(header.arrivalTime ? { arrivalTime: header.arrivalTime } : {}),
        ...(notes ? { notes } : {}),
    };
    const sanitized = sanitizeFlights([candidate], city.airports);
    const flight = sanitized?.[0];
    if (!flight) throw new ShareError('corrupt', 'The shared link has an invalid flight.');
    return flight;
}

function readFlights(reader: ByteReader, city: City): Flight[] {
    const count = reader.readU8();
    if (count > MAX_SHARED_FLIGHTS) throw new ShareError('too-large', 'The shared link has too many flights.');
    const flights: Flight[] = [];
    for (let index = 0; index < count; index += 1) {
        flights.push(readFlight(reader, city));
    }
    return sortFlights(flights);
}

function decodeBody(body: Uint8Array, city: City): SharedTripData {
    const reader = new ByteReader(body);
    const flags = reader.readU8();
    if ((flags & ~KNOWN_FLAGS) !== 0) throw new ShareError('corrupt', 'The shared link has unknown sections.');
    let schedule: ScheduleEntry[] = [];
    let skippedStops = 0;
    if (flags & FLAG_STOPS) {
        const stops = readStops(reader, city);
        schedule = stops.schedule;
        skippedStops = stops.skipped;
    }
    const tripDates = flags & FLAG_DATES ? readDates(reader) : null;
    const hotel = flags & FLAG_HOTEL ? readHotel(reader) : null;
    const flights = flags & FLAG_FLIGHTS ? readFlights(reader, city) : [];
    reader.expectEnd();
    return {
        schedule,
        tripDates,
        hotel,
        flights,
        includes: {
            dates: Boolean(flags & FLAG_DATES),
            hotel: Boolean(flags & FLAG_HOTEL),
            flights: Boolean(flags & FLAG_FLIGHTS),
        },
        skippedStops,
    };
}

/** Decode and validate a shared trip payload as untrusted input. */
export async function decodeShareTrip(payload: string, city: City): Promise<SharedTripData> {
    const bytes = base64UrlToBytes(payload);
    const header = bytes[0];
    if (header === undefined) throw new ShareError('invalid', 'The shared link is empty.');
    const version = header & HEADER_VERSION_MASK;
    if (version !== SHARE_VERSION) {
        throw new ShareError('unsupported-version', 'This shared link was made by a newer version of Travel Otter.');
    }
    const bodyBytes = bytes.subarray(1);
    const body =
        header & COMPRESSED_FLAG ? await decompressRaw(bodyBytes, MAX_DECODED_BYTES) : checkRawBodySize(bodyBytes);
    return decodeBody(body, city);
}

function checkRawBodySize(body: Uint8Array): Uint8Array {
    if (body.length > MAX_DECODED_BYTES) throw new ShareError('too-large', 'The shared link is too large to open.');
    return body;
}

function flightSignature(flight: Flight): string {
    return [
        flight.direction,
        flight.flightNumber,
        flight.airport,
        flight.city,
        flight.date,
        flight.departureTime,
        flight.arrivalTime ?? '',
        flight.notes ?? '',
    ].join('|');
}

function mergeMissingStops(local: ScheduleEntry[], shared: ScheduleEntry[]): ScheduleEntry[] {
    const planned = new Set(local.map(entry => entry.placeId));
    const additions: ScheduleEntry[] = [];
    for (const entry of shared) {
        if (planned.has(entry.placeId)) continue;
        planned.add(entry.placeId);
        additions.push({ ...entry, id: nextEntryId() });
    }
    return sortSchedule([...local, ...additions]);
}

function mergeMissingFlights(local: Flight[], shared: Flight[]): Flight[] {
    const seen = new Set(local.map(flightSignature));
    const additions: Flight[] = [];
    for (const flight of shared) {
        const signature = flightSignature(flight);
        if (seen.has(signature)) continue;
        seen.add(signature);
        additions.push({ ...flight, id: nextFlightId() });
    }
    return sortFlights([...local, ...additions]);
}

function sharedHotelCopy(shared: SharedTripData): Hotel | null {
    return shared.includes.hotel && shared.hotel ? { ...shared.hotel } : null;
}

function replaceWithSharedTrip(local: TripSnapshot, shared: SharedTripData): TripSnapshot {
    return {
        schedule: shared.schedule.map(entry => ({ ...entry })),
        tripDates: shared.tripDates ? { ...shared.tripDates } : null,
        hotel: sharedHotelCopy(shared) ?? local.hotel,
        flights: shared.includes.flights ? shared.flights.map(flight => ({ ...flight })) : local.flights,
    };
}

function addSharedTrip(local: TripSnapshot, shared: SharedTripData): TripSnapshot {
    return {
        schedule: mergeMissingStops(local.schedule, shared.schedule),
        tripDates: local.tripDates ?? (shared.tripDates ? { ...shared.tripDates } : null),
        hotel: local.hotel ?? sharedHotelCopy(shared),
        flights: mergeMissingFlights(local.flights, shared.flights),
    };
}

/** Merge a decoded shared trip into local trip data, either replacing or filling gaps. */
export function mergeSharedTrip(local: TripSnapshot, shared: SharedTripData, mode: ShareMergeMode): TripSnapshot {
    return mode === 'replace' ? replaceWithSharedTrip(local, shared) : addSharedTrip(local, shared);
}

/** Whether a local trip snapshot has anything worth protecting before an import. */
export function hasTripData(snapshot: TripSnapshot): boolean {
    return (
        snapshot.schedule.length > 0 ||
        snapshot.tripDates !== null ||
        snapshot.hotel !== null ||
        snapshot.flights.length > 0
    );
}

/** User-facing explanation for a failed share decode. */
export function describeShareError(error: unknown): string {
    if (!(error instanceof ShareError)) return 'This shared link could not be opened.';
    switch (error.code) {
        case 'unsupported-version':
            return 'This shared link was created by a newer version of Travel Otter. Update the app to open it.';
        case 'too-large':
            return 'This shared link is too large to open safely.';
        case 'unsupported-browser':
            return error.message;
        case 'nothing-to-share':
            return 'This shared link does not contain anything to show.';
        default:
            return 'This shared link is damaged or incomplete. Check that you copied the whole link.';
    }
}

/** Build the absolute URL for a share payload under the app's base path. */
export function buildShareUrl(baseUrl: string, cityId: string, payload: string): string {
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    return `${normalizedBase}${formatShareRoute(cityId, payload)}`;
}
