/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { defineCity } from '../defineCity';
import type { City } from '../types';
import { WARSAW_AIRPORTS } from './airports';
import { WARSAW_COPY } from './copy';
import { DAY_META } from './dayMeta';
import { DEFAULT_SCHEDULE, OPTIONAL_IDEAS } from './defaultPlan';
import { WARSAW_ESSENTIALS } from './essentials';
import { HeroIllustration } from './HeroIllustration';
import { PLACES } from './places';
import { WARSAW_SHARE_CODES } from './shareCodes';

export const warsaw: City = defineCity({
    id: 'warsaw',
    name: 'Warsaw',
    country: 'Poland',
    map: {
        center: [52.235, 21.014],
        zoom: 13,
        minZoom: 11,
        bounds: { north: 52.36, south: 52.09, east: 21.32, west: 20.85 },
    },
    currency: { code: 'PLN', symbol: 'zł' },
    heroArt: HeroIllustration,
    heroArtAlt:
        'Illustration of Warsaw’s Old Town skyline with the Royal Castle, Palace of Culture and an otter swimming in the Vistula.',
    places: PLACES,
    shareCodes: WARSAW_SHARE_CODES,
    dayMeta: DAY_META,
    defaultSchedule: DEFAULT_SCHEDULE,
    optionalIdeas: OPTIONAL_IDEAS,
    airports: WARSAW_AIRPORTS,
    essentials: WARSAW_ESSENTIALS,
    copy: WARSAW_COPY,
});
