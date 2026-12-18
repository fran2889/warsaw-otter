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

/** Build a map/navigation link for a place for the current platform. */
export function getPlaceMapLink(
  place: Pick<Place, 'name' | 'lat' | 'lng'>,
  platform: MapPlatform,
): PlaceMapLink {
  const coords = `${place.lat},${place.lng}`;
  if (platform === 'ios') {
    const query = encodeURIComponent(place.name);
    return {
      label: 'Open in Apple Maps',
      url: `https://maps.apple.com/?ll=${coords}&q=${query}`,
    };
  }
  if (platform === 'android') {
    const label = encodeURIComponent(place.name);
    return {
      label: 'Open in Maps',
      url: `geo:${coords}?q=${coords}(${label})`,
    };
  }
  return {
    label: 'Open in Google Maps',
    url: `https://www.google.com/maps/search/?api=1&query=${coords}`,
  };
}

export function getPlaceOpenStreetMapLink(
  place: Pick<Place, 'lat' | 'lng'>,
): PlaceMapLink {
  return {
    label: 'Open in OpenStreetMap',
    url: `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=17/${place.lat}/${place.lng}`,
  };
}
