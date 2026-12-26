import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { CityProvider } from '../cities/CityContext';
import type { CityMeta } from '../cities/types';
import { warsaw } from '../cities/warsaw';
import { AppHeader } from './AppHeader';

const WARSAW_META: CityMeta = { id: 'warsaw', name: 'Warsaw', country: 'Poland' };
const KRAKOW_META: CityMeta = { id: 'krakow', name: 'Kraków', country: 'Poland' };

function renderHeader(cityMetas: CityMeta[]): string {
    return renderToStaticMarkup(
        createElement(CityProvider, {
            city: warsaw,
            children: createElement(AppHeader, {
                tab: 'explore',
                navigate: () => undefined,
                plannedCount: 0,
                online: true,
                currency: 'PLN',
                exchangeRate: {
                    plnPerEur: 4.25,
                    date: '2026-12-26',
                    source: 'Test',
                    fetchedAt: '2026-12-26T00:00:00.000Z',
                },
                onCurrencyChange: () => undefined,
                cityMetas,
                onSelectCity: () => undefined,
            }),
        })
    );
}

describe('AppHeader city switcher', () => {
    it('hides the switcher when only one city is registered', () => {
        const html = renderHeader([WARSAW_META]);

        expect(html).not.toContain('Choose city guide');
        expect(html).not.toContain('city-switcher');
    });

    it('renders the switcher with every city when several are registered', () => {
        const html = renderHeader([WARSAW_META, KRAKOW_META]);

        expect(html).toContain('Choose city guide');
        expect(html).toContain('value="warsaw"');
        expect(html).toContain('value="krakow"');
        expect(html).toContain('Kraków');
    });
});
