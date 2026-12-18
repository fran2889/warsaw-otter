import type { Coordinates } from '../types';

const EARTH_RADIUS_KM = 6371.0088;

/** Walking route factor applied to straight-line distance (streets are rarely straight). */
export const ROUTE_FACTOR = 1.3;
export const WALK_SPEED_KMH = 4.8;
export const MAX_WALK_LEG_KM = 2.0;

function toRadians(degrees: number): number {
    return (degrees * Math.PI) / 180;
}

/** Great-circle distance between two points in kilometres. */
export function haversineKm(a: Coordinates, b: Coordinates): number {
    const dLat = toRadians(b.lat - a.lat);
    const dLng = toRadians(b.lng - a.lng);
    const lat1 = toRadians(a.lat);
    const lat2 = toRadians(b.lat);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface LegInfo {
    straightKm: number;
    routeKm: number;
    minutes: number;
    walkable: boolean;
}

export function getLeg(a: Coordinates, b: Coordinates): LegInfo {
    const straightKm = haversineKm(a, b);
    const routeKm = straightKm * ROUTE_FACTOR;
    const minutes = Math.max(1, Math.round((routeKm / WALK_SPEED_KMH) * 60));
    return {
        straightKm,
        routeKm,
        minutes,
        walkable: straightKm <= MAX_WALK_LEG_KM,
    };
}

export function formatKm(km: number): string {
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(1)} km`;
}
