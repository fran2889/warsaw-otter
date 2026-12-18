import type { Place } from '../types';

export type MapPlatform = 'ios' | 'android' | 'desktop';

export interface PlatformHints {
    userAgent?: string;
    platform?: string;
    maxTouchPoints?: number;
}

/**
 * Decide which map experience to offer. Phones and tablets open their default
 * navigation app (Apple Maps on iOS, geo: on Android); desktop browsers use
 * Google Maps. iPadOS can report a Mac user agent, so touch-capable Macs are
 * treated as iOS too.
 */
export function detectMapPlatform(hints: PlatformHints = {}): MapPlatform {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    const userAgent = hints.userAgent ?? nav?.userAgent ?? '';
    const platform = hints.platform ?? nav?.platform ?? '';
    const touchPoints = hints.maxTouchPoints ?? nav?.maxTouchPoints ?? 0;

    if (/iphone|ipad|ipod/i.test(userAgent) || (/mac/i.test(platform) && touchPoints > 1)) {
        return 'ios';
    }
    if (/android/i.test(userAgent)) return 'android';
    return 'desktop';
}

export interface PlaceMapLink {
    label: string;
    url: string;
}

/** Build a search query that identifies the place by name and address. */
function placeQuery(place: Pick<Place, 'name' | 'address' | 'mapQuery'>): string {
    return encodeURIComponent(place.mapQuery ?? `${place.name}, ${place.address}`);
}

/** Build a map/navigation link for a place for the current platform. */
export function getPlaceMapLink(
    place: Pick<Place, 'name' | 'address' | 'mapQuery'>,
    platform: MapPlatform
): PlaceMapLink {
    const query = placeQuery(place);
    if (platform === 'ios') {
        return {
            label: 'Open in Apple Maps',
            url: `https://maps.apple.com/?q=${query}`,
        };
    }
    if (platform === 'android') {
        return {
            label: 'Open in Maps',
            url: `geo:0,0?q=${query}`,
        };
    }
    return {
        label: 'Open in Google Maps',
        url: `https://www.google.com/maps/search/?api=1&query=${query}`,
    };
}
