import { describe, expect, it } from 'vitest';
import { detectMapPlatform, getPlaceMapLink } from './maps';

const PLACE = { name: 'Royal Castle', lat: 52.2479, lng: 21.01528 };

describe('detectMapPlatform', () => {
  it('detects iPhone and iPad user agents as iOS', () => {
    expect(detectMapPlatform({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)' })).toBe(
      'ios',
    );
    expect(detectMapPlatform({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X)' })).toBe('ios');
  });

  it('treats touch-capable Macs (iPadOS desktop mode) as iOS', () => {
    expect(
      detectMapPlatform({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      }),
    ).toBe('ios');
    expect(
      detectMapPlatform({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      }),
    ).toBe('desktop');
  });

  it('detects Android phones and tablets', () => {
    expect(
      detectMapPlatform({
        userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36',
      }),
    ).toBe('android');
  });

  it('defaults desktop browsers to desktop', () => {
    expect(
      detectMapPlatform({
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
        platform: 'Linux x86_64',
      }),
    ).toBe('desktop');
    expect(detectMapPlatform({ userAgent: '' })).toBe('desktop');
  });
});

describe('getPlaceMapLink', () => {
  it('uses Google Maps on desktop', () => {
    expect(getPlaceMapLink(PLACE, 'desktop')).toEqual({
      label: 'Open in Google Maps',
      url: 'https://www.google.com/maps/search/?api=1&query=52.2479,21.01528',
    });
  });

  it('uses Apple Maps on iOS', () => {
    expect(getPlaceMapLink(PLACE, 'ios')).toEqual({
      label: 'Open in Apple Maps',
      url: 'https://maps.apple.com/?ll=52.2479,21.01528&q=Royal%20Castle',
    });
  });

  it('uses the default maps app via geo: on Android', () => {
    expect(getPlaceMapLink(PLACE, 'android')).toEqual({
      label: 'Open in Maps',
      url: 'geo:52.2479,21.01528?q=52.2479,21.01528(Royal%20Castle)',
    });
  });
});
