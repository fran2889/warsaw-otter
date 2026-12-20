import type { City, CityMeta } from './types';

export interface CityRegistryEntry extends CityMeta {
    load: () => Promise<City>;
}

/**
 * Metadata for every supported city is bundled so the picker renders instantly;
 * each full city pack is loaded lazily in its own chunk on selection.
 */
export const CITY_REGISTRY: CityRegistryEntry[] = [
    {
        id: 'warsaw',
        name: 'Warsaw',
        country: 'Poland',
        load: async () => (await import('./warsaw')).warsaw,
    },
];

export const CITY_META: CityMeta[] = CITY_REGISTRY.map(({ id, name, country }) => ({ id, name, country }));

export const DEFAULT_CITY_ID = CITY_REGISTRY[0]?.id ?? 'warsaw';

export function isKnownCityId(value: string): boolean {
    return CITY_REGISTRY.some(entry => entry.id === value);
}

export function getCityEntry(cityId: string): CityRegistryEntry | undefined {
    return CITY_REGISTRY.find(entry => entry.id === cityId);
}

export async function loadCity(cityId: string): Promise<City> {
    const entry = getCityEntry(cityId) ?? getCityEntry(DEFAULT_CITY_ID);
    if (!entry) return Promise.reject(new Error(`No city packs registered`));
    return entry.load();
}
