/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { createContext, type ReactNode, useContext } from 'react';

import type { City } from './types';

const CityContext = createContext<City | null>(null);

export function CityProvider({ city, children }: { city: City; children: ReactNode }): ReactNode {
    return <CityContext.Provider value={city}>{children}</CityContext.Provider>;
}

export function useCity(): City {
    const city = useContext(CityContext);
    if (!city) throw new Error('useCity must be used inside a CityProvider');
    return city;
}
