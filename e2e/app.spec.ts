/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import AxeBuilder from '@axe-core/playwright';
import { devices, expect, type Page, type Route, test } from '@playwright/test';

const STORAGE = {
    favourites: 'travel-otter:v1:warsaw:favourites',
    schedule: 'travel-otter:v1:warsaw:schedule',
    hotel: 'travel-otter:v1:warsaw:hotel',
    flights: 'travel-otter:v1:warsaw:flights',
    tripDates: 'travel-otter:v1:warsaw:trip-dates',
    setupDismissed: 'travel-otter:v1:warsaw:setup-dismissed',
    installDismissed: 'travel-otter:v1:install-dismissed',
};

async function readStorage<T>(page: Page, key: string): Promise<T> {
    return page.evaluate(storageKey => {
        const raw = window.localStorage.getItem(storageKey);
        return raw ? (JSON.parse(raw) as unknown) : null;
    }, key) as Promise<T>;
}

function card(page: Page, name: string) {
    return page.locator('.place-card').filter({
        has: page.getByRole('heading', { name, exact: true }),
    });
}

async function addRecommendedPlan(page: Page, days: 1 | 2 = 2) {
    await page.getByRole('button', { name: days === 1 ? 'Add one day' : 'Add 2 days' }).click();
}

async function fulfillJson(route: Route, payload: unknown, status = 200) {
    await route.fulfill({
        status,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify(payload),
    });
}

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

async function expectNoAccessibilityViolations(page: Page, label: string) {
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    const summary = results.violations.map(
        violation => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.target.join(' ')}`
    );
    expect(summary, label).toEqual([]);
}

async function emitInstallPrompt(page: Page) {
    await page.evaluate(() => {
        const installWindow = window as Window & { __installPromptCalls?: number };
        installWindow.__installPromptCalls = 0;
        const promptEvent = new Event('beforeinstallprompt', { cancelable: true });
        Object.defineProperties(promptEvent, {
            prompt: {
                value: () => {
                    installWindow.__installPromptCalls = (installWindow.__installPromptCalls ?? 0) + 1;
                    return Promise.resolve();
                },
            },
            userChoice: {
                value: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
            },
        });
        window.dispatchEvent(promptEvent);
    });
}

async function mockNominatim(page: Page) {
    const state = { reverseCalls: 0, searchQueries: [] as string[] };
    const searchResults = [
        {
            lat: '52.2419',
            lon: '21.0155',
            display_name: 'Hotel Bristol, Krakowskie Przedmieście 42/44, Warszawa, Polska',
            namedetails: { name: 'Hotel Bristol' },
        },
        {
            lat: '52.2426',
            lon: '21.016',
            display_name: 'Krakowskie Przedmieście 42, Śródmieście, Warszawa, Polska',
        },
    ];
    const reverseResult = {
        lat: '52.2436',
        lon: '21.0141',
        display_name: 'Hotel Warszawa, Plac Powstańców Warszawy 9, Warszawa, Polska',
        namedetails: { name: 'Hotel Warszawa' },
    };

    await page.route('https://nominatim.openstreetmap.org/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname.includes('/search')) {
            const query = url.searchParams.get('q') ?? '';
            state.searchQueries.push(query);
            if (query.includes('Nowhere')) return fulfillJson(route, []);
            if (query.includes('Broken')) return fulfillJson(route, { error: 'down' }, 503);
            return fulfillJson(route, searchResults);
        }
        if (url.pathname.includes('/reverse')) {
            state.reverseCalls += 1;
            return fulfillJson(route, reverseResult);
        }
        return route.continue();
    });

    return state;
}

test('explore: filters, Polish-friendly search and persistent favourites', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    await expect(page.locator('.hero__stamp strong')).toHaveText('Warsaw');
    await expect(page.getByRole('combobox', { name: 'Choose city guide' })).toHaveCount(0);
    await expect(page.locator('.place-card')).toHaveCount(40);
    await expect(page.locator('#place-search')).not.toBeFocused();

    // Free or free-day filter: 21 of the 40 places have a 0 zł minimum.
    await page.getByRole('button', { name: 'Free or free-day' }).click();
    await expect(page.getByRole('button', { name: 'Free or free-day' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.place-card')).toHaveCount(21);
    await expect(page.locator('.filter-count')).toContainText('Showing 21 of 40 places');
    await expect(page.locator('.filter-note')).toContainText('free only on certain weekdays');
    await page.getByRole('button', { name: 'Free or free-day' }).click();
    await expect(page.locator('.place-card')).toHaveCount(40);

    // The hero search drives the same query and jumps straight to the sticky shortlist filters.
    await page.locator('#hero-search-input').fill('paczki');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('#place-search')).toHaveValue('paczki');
    await expect(page.locator('#place-search')).toBeFocused();
    await expect
        .poll(async () => (await page.locator('.explore-page .filter-bar').boundingBox())?.y ?? 999)
        .toBeLessThan(450);
    await expect(page.locator('.place-card')).toHaveCount(1);
    await expect(page.locator('.place-card')).toBeInViewport();
    await page.getByRole('button', { name: 'Clear guide search' }).click();
    await expect(page.locator('#place-search')).toHaveValue('');
    await expect(page.locator('.place-card')).toHaveCount(40);

    // Category filter.
    await page
        .locator('.filter-chips')
        .getByRole('button', { name: /^Sights/ })
        .click();
    await expect(page.locator('.place-card')).toHaveCount(8);
    await page.locator('.filter-chips').getByRole('button', { name: /^All/ }).click();
    await expect(page.locator('.place-card')).toHaveCount(40);

    // Diacritic-insensitive search: "paczki" should find "Blikle pączki".
    await page.getByLabel('Search places').fill('paczki');
    await expect(page.locator('.place-card')).toHaveCount(1);
    await expect(card(page, 'Blikle pączki')).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.locator('.place-card')).toHaveCount(40);

    // Favourite the Royal Castle, then jump to the favourites view from the toast.
    const royalCastle = card(page, 'Royal Castle');
    await royalCastle.getByRole('button', { name: 'Save Royal Castle to favourites' }).click();
    await expect(royalCastle.getByRole('button', { name: 'Remove Royal Castle from favourites' })).toHaveAttribute(
        'aria-pressed',
        'true'
    );
    await page.locator('.toast').getByRole('button', { name: 'View favourites' }).click();

    await expect(page.getByRole('button', { name: /^Favourites/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.place-card')).toHaveCount(1);
    await expect(card(page, 'Royal Castle')).toBeVisible();

    // Persisted in localStorage and still marked after a reload.
    expect(await readStorage<string[]>(page, STORAGE.favourites)).toEqual(['royal-castle']);
    await page.reload();
    await expect(page.getByRole('button', { name: /^Favourites 1/ })).toBeVisible();
    await page.getByRole('button', { name: /^Favourites 1/ }).click();
    await expect(page.locator('.place-card')).toHaveCount(1);
    await expect(
        card(page, 'Royal Castle').getByRole('button', { name: 'Remove Royal Castle from favourites' })
    ).toHaveAttribute('aria-pressed', 'true');

    // Empty favourites state has a helpful message and a reset.
    await card(page, 'Royal Castle').getByRole('button', { name: 'Remove Royal Castle from favourites' }).click();
    await expect(page.locator('.empty-state')).toContainText('No favourites saved yet');
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('.place-card')).toHaveCount(40);
});

test('explore: planned places and events are badged and can be hidden', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await page.goto('/');

    const castle = card(page, 'Royal Castle');
    await expect(castle).toHaveClass(/is-planned/);
    await expect(castle.locator('.badge--planned')).toHaveText('Planned');
    await expect(castle.getByRole('button', { name: /Edit schedule for Royal Castle — Day 1 at 13:30/ })).toBeVisible();
    const barbican = card(page, 'Barbican & City Walls');
    await expect(barbican).not.toHaveClass(/is-planned/);
    await expect(barbican.locator('.badge--planned')).toHaveCount(0);

    const hidePlanned = page.getByRole('button', { name: /^Hide planned/ });
    await hidePlanned.click();
    await expect(hidePlanned).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.place-card')).toHaveCount(28);
    await expect(card(page, 'Royal Castle')).toHaveCount(0);
    await expect(card(page, 'Barbican & City Walls')).toBeVisible();
    await expect(page.locator('.filter-count')).toContainText('Showing 28 of 40 places');

    // The filter is shared with the map toolbar.
    await page.locator('.primary-nav').getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page.locator('.map-toolbar').getByRole('button', { name: /^Hide planned/ })).toHaveAttribute(
        'aria-pressed',
        'true'
    );
    await expect(page.locator('.map-list-item')).toHaveCount(28);
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore', exact: true }).click();
    await hidePlanned.click();
    await expect(page.locator('.place-card')).toHaveCount(40);

    // Events use the same card and get the same planned treatment.
    await page.getByLabel('Search places').fill('gurudev');
    const eventCard = page.locator('.place-card').filter({ hasText: 'Gurudev' });
    await expect(eventCard).toHaveCount(1);
    await expect(eventCard).not.toHaveClass(/is-planned/);
    await eventCard.getByRole('button', { name: /^Add Gurudev/ }).click();
    await expect(eventCard).toHaveClass(/is-planned/);
    await expect(eventCard.locator('.badge--planned')).toHaveText('Planned');
    await expect(eventCard.getByRole('button', { name: /Edit schedule for Gurudev/ })).toBeVisible();

    await page.getByRole('button', { name: /^Hide planned/ }).click();
    await expect(page.locator('.place-card')).toHaveCount(0);
    await expect(page.locator('.empty-state')).toBeVisible();
});

test('first run: blank plan with opt-in recommended days, checklist and restore', async ({ page }) => {
    await page.goto('/');
    const starterItem = page.locator('.setup-item').filter({ hasText: 'Starter plan' });
    await expect(starterItem.locator('.setup-item__status')).toHaveText('Not done');
    await expect(starterItem.getByRole('button', { name: 'Add one day' })).toBeVisible();
    await expect(starterItem.getByRole('button', { name: 'Add 2 days' })).toBeVisible();

    await page.goto('/#/warsaw/plan');
    await expect(page.locator('.plan-overview .stat-card').first()).toContainText('Day 1: 0 · Day 2: 0');
    await expect(page.locator('.timeline__item')).toHaveCount(0);
    await expect(page.locator('.day-plan')).toHaveCount(2);
    // Empty day columns stay compact and do not describe stops that aren't there yet.
    await expect(page.locator('.day-plan--1 #day-1-heading')).toHaveText('Day 1');
    await expect(page.locator('.day-plan--1 .day-plan__summary')).toHaveCount(0);
    await expect(page.locator('.day-plan--1 .day-empty')).toContainText('Day 1 is wide open');
    await expect(page.getByRole('button', { name: 'Restore recommended plan' })).toHaveCount(0);
    await expect(page.locator('.starter-plan')).toContainText('Your plan is blank');

    await page.getByRole('button', { name: 'Add one day' }).click();
    await expect(page.locator('.timeline__item')).toHaveCount(5);
    await expect(page.locator('.starter-plan')).toHaveCount(0);
    await expect(page.locator('.plan-curated-note')).toContainText('Recommended Day 1 added');
    await expect(page.locator('.day-plan--1 .day-plan__summary')).toBeVisible();
    await expect(page.locator('.day-plan--2 .day-plan__summary')).toHaveCount(0);
    await expect(page.locator('.day-plan--2 .day-empty')).toBeVisible();
    expect(await readStorage<unknown[]>(page, STORAGE.schedule)).toHaveLength(5);

    await page.getByRole('button', { name: 'Add Day 2' }).click();
    await expect(page.locator('.timeline__item')).toHaveCount(12);
    await expect(page.locator('.plan-curated-note')).toContainText('Using the recommended 2-day plan');
    await expect(page.getByRole('button', { name: 'Add Day 2' })).toHaveCount(0);

    await page
        .locator('.day-plan--2 .timeline__card')
        .filter({ hasText: 'Neon Museum' })
        .getByRole('button', { name: 'Remove Neon Museum from your plan' })
        .click();
    await expect(page.locator('.timeline__item')).toHaveCount(11);
    await page.getByRole('button', { name: 'Restore recommended plan' }).click();
    await expect(page.locator('.timeline__item')).toHaveCount(12);
    await expect(page.locator('.plan-curated-note')).toContainText('Using the recommended 2-day plan');
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.timeline__item')).toHaveCount(11);

    await page.goto('/');
    await expect(starterItem.locator('.setup-item__status')).toHaveText('Done');
    await expect(starterItem.getByRole('button', { name: 'View plan' })).toBeVisible();
});

test('quick add: one-tap add, Undo/Edit toast and choose day dialog', async ({ page }) => {
    await page.goto('/');
    await addRecommendedPlan(page);
    const barbican = card(page, 'Barbican & City Walls');
    await expect(barbican.getByRole('button', { name: 'Choose day and time for Barbican & City Walls' })).toBeVisible();

    await barbican.getByRole('button', { name: 'Add Barbican & City Walls to your plan' }).click();

    const toast = page.locator('.toast');
    await expect(toast).toContainText('Added Barbican & City Walls to Day 1 at 19:30');
    await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible();
    await expect(toast.getByRole('button', { name: 'Edit' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(
        await readStorage<Array<{ placeId: string; day: number; time: string }>>(page, STORAGE.schedule)
    ).toContainEqual(expect.objectContaining({ placeId: 'barbican', day: 1, time: '19:30' }));

    // Undo restores the unscheduled card.
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.toast')).toHaveCount(0);
    await expect(barbican.getByRole('button', { name: 'Add Barbican & City Walls to your plan' })).toBeVisible();
    expect(await readStorage<Array<{ placeId: string }>>(page, STORAGE.schedule)).not.toContainEqual(
        expect.objectContaining({ placeId: 'barbican' })
    );

    // The secondary action still opens the day & time dialog.
    await barbican.getByRole('button', { name: 'Choose day and time for Barbican & City Walls' }).click();
    const chooseDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(chooseDialog).toBeVisible();
    await chooseDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(chooseDialog).toBeHidden();

    // Quick add again, then use the Edit toast action to open the scheduling dialog.
    await barbican.getByRole('button', { name: 'Add Barbican & City Walls to your plan' }).click();
    await page.locator('.toast').getByRole('button', { name: 'Edit' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit stop' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel('Start time')).toHaveValue('19:30');
    const dayStops = editDialog.locator('.schedule-day-stops');
    await expect(dayStops).toContainText('Royal Castle');
    await expect(dayStops).toContainText('13:30–15:00');
    await expect(dayStops).not.toContainText('Barbican & City Walls');
    await editDialog.getByRole('button', { name: 'Close schedule dialog' }).click();
    await expect(editDialog).toBeHidden();
    await expect(
        barbican.getByRole('button', { name: /Edit schedule for Barbican & City Walls — Day 1 at 19:30/ })
    ).toBeVisible();
    await expect(barbican.getByRole('button', { name: /Choose day and time/ })).toHaveCount(0);

    // Place details offer the same one-tap add, close the dialog, and allow Undo.
    await card(page, 'Wilanów Palace & Gardens').locator('.place-card__title-btn').click();
    const detailDialog = page.getByRole('dialog', { name: 'Wilanów Palace & Gardens' });
    await expect(detailDialog).toBeVisible();
    await detailDialog.getByRole('button', { name: 'Add Wilanów Palace & Gardens to your plan' }).click();
    await expect(detailDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Added Wilanów Palace & Gardens to');
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    expect(await readStorage<Array<{ placeId: string }>>(page, STORAGE.schedule)).not.toContainEqual(
        expect.objectContaining({ placeId: 'wilanow-palace' })
    );
});

test('explore & map: shared filters and search carry across tabs', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Search places').fill('paczki');
    await expect(page.locator('.place-card')).toHaveCount(1);

    await page.locator('.primary-nav').getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    const mapToolbar = page.locator('.map-toolbar');
    await expect(mapToolbar.getByLabel('Search places on the map')).toHaveValue('paczki');
    await expect(page.locator('.map-list-item')).toHaveCount(1);
    await expect(page.locator('.map-list-item')).toContainText('Blikle pączki');

    await mapToolbar.getByRole('button', { name: 'Clear map search' }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    await mapToolbar.getByRole('button', { name: /^Outdoors/ }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(7);
    await mapToolbar.getByRole('button', { name: 'Free or free-day' }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(6);

    await page.locator('.primary-nav').getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(page.locator('.place-card')).toHaveCount(6);
    await expect(page.getByLabel('Search places')).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Free or free-day' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.filter-chips').getByRole('button', { name: /^Outdoors/ })).toHaveAttribute(
        'aria-pressed',
        'true'
    );

    await page.locator('.primary-nav').getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect(page.locator('.map-list-item')).toHaveCount(6);
    await page.locator('.map-toolbar').getByRole('button', { name: 'Clear map filters' }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    await page.locator('.map-toolbar').getByLabel('Search places on the map').fill('paczki');
    await expect(page.locator('.map-list-item')).toHaveCount(1);
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(page.locator('.place-card')).toHaveCount(1);
    await expect(page.getByLabel('Search places')).toHaveValue('paczki');
});

test('plan: add a stop, resolve a clash, move it, persist, undo removal', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');
    await expect(page.locator('.plan-overview .stat-card').first()).toContainText('Day 1: 5 · Day 2: 7');
    await expect(page.locator('.plan-curated-note')).toContainText('Using the recommended 2-day plan');
    await expect(page.getByRole('button', { name: 'Restore recommended plan' })).toHaveCount(0);

    // Add Barbican from Explore.
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore' }).click();
    await card(page, 'Barbican & City Walls')
        .getByRole('button', { name: 'Choose day and time for Barbican & City Walls' })
        .click();

    const addDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(addDialog).toBeVisible();
    await expect(addDialog.getByRole('radio', { name: /Day 1/ })).toBeChecked();
    await expect(addDialog.getByLabel('Start time')).toHaveValue('19:30');

    // 14:00 clashes with the Royal Castle (13:30–15:00).
    await addDialog.getByLabel('Start time').fill('14:00');
    await expect(addDialog.locator('.conflict-box')).toContainText('This overlaps with another stop.');
    await expect(addDialog.locator('.conflict-box')).toContainText('Royal Castle: 13:30–15:00');
    await expect(addDialog.getByRole('button', { name: 'Save anyway' })).toBeVisible();

    // The conflict action applies the next non-overlapping start time (after the castle ends).
    await addDialog.getByRole('button', { name: 'Use 15:00 instead' }).click();
    await expect(addDialog.getByLabel('Start time')).toHaveValue('15:00');
    await expect(addDialog.locator('.conflict-box')).toHaveCount(0);
    await expect(addDialog.getByRole('button', { name: 'Add to plan' })).toBeVisible();

    // Switching day proposes the next slot on Day 2 (18:00).
    await addDialog.locator('label.segmented__option').filter({ hasText: 'Day 2' }).click();
    await expect(addDialog.getByRole('radio', { name: /Day 2/ })).toBeChecked();
    await expect(addDialog.getByLabel('Start time')).toHaveValue('18:00');

    await addDialog.getByLabel('Start time').fill('18:00');
    await expect(addDialog.locator('.conflict-box')).toHaveCount(0);
    await addDialog.getByRole('button', { name: 'Add to plan' }).click();
    await expect(addDialog).toBeHidden();
    // Closing a conditionally rendered modal must release the page scroll lock.
    await expect.poll(() => page.evaluate(() => document.body.classList.contains('modal-open'))).toBe(false);

    await expect(page.locator('.toast')).toContainText('Barbican & City Walls added to Day 2 at 18:00');
    await page.locator('.toast').getByRole('button', { name: 'View plan' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');
    await expect(page.locator('.plan-overview .stat-card').first()).toContainText('13');
    await expect(page.locator('.plan-overview .stat-card').first()).toContainText('Day 1: 5 · Day 2: 8');
    await expect(page.locator('.day-plan--2 .timeline__title-btn').last()).toHaveText('Barbican & City Walls');
    await expect(page.getByRole('button', { name: 'Restore recommended plan' })).toBeVisible();

    // Move it to Day 1 at 11:45 → overlaps Wegetariański Bar Mleczny (12:00–12:45), saved as a warning.
    const day2Barbican = page.locator('.day-plan--2 .timeline__card').filter({ hasText: 'Barbican & City Walls' });
    await day2Barbican.getByRole('button', { name: 'Edit day and time for Barbican & City Walls' }).click();

    const editDialog = page.getByRole('dialog', { name: 'Edit stop' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByRole('radio', { name: /Day 2/ })).toBeChecked();
    await expect(editDialog.getByLabel('Start time')).toHaveValue('18:00');
    await editDialog.locator('label.segmented__option').filter({ hasText: 'Day 1' }).click();
    await editDialog.getByLabel('Start time').fill('11:45');
    await expect(editDialog.locator('.conflict-box')).toContainText('Wegetariański Bar Mleczny: 12:00–12:45');
    await editDialog.getByRole('button', { name: 'Save anyway' }).click();
    await expect(editDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Barbican & City Walls moved to Day 1 at 11:45');
    await expect(page.locator('.timeline__card.has-overlap')).toHaveCount(2);

    // Tidy it up to 11:30 (ends 12:00) — the overlap warning disappears.
    const day1Barbican = page.locator('.day-plan--1 .timeline__card').filter({ hasText: 'Barbican & City Walls' });
    await day1Barbican.getByRole('button', { name: 'Edit day and time for Barbican & City Walls' }).click();
    const tidyDialog = page.getByRole('dialog', { name: 'Edit stop' });
    await tidyDialog.getByLabel('Start time').fill('11:30');
    await expect(tidyDialog.locator('.conflict-box')).toHaveCount(0);
    await tidyDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(tidyDialog).toBeHidden();
    await expect(page.locator('.timeline__card.has-overlap')).toHaveCount(0);

    // Reload: the edited schedule is persisted.
    await page.reload();
    await expect(page.locator('.plan-overview .stat-card').first()).toContainText('Day 1: 6 · Day 2: 7');
    await expect(
        page.locator('.day-plan--1 .timeline__title-btn').filter({ hasText: 'Barbican & City Walls' })
    ).toBeVisible();
    const savedSchedule = await readStorage<Array<{ placeId: string; day: number; time: string }>>(
        page,
        STORAGE.schedule
    );
    expect(savedSchedule).toContainEqual(expect.objectContaining({ placeId: 'barbican', day: 1, time: '11:30' }));

    // Remove → Undo restores it.
    await page
        .locator('.day-plan--1 .timeline__card')
        .filter({ hasText: 'Barbican & City Walls' })
        .getByRole('button', { name: 'Remove Barbican & City Walls from your plan' })
        .click();
    await expect(page.locator('.toast')).toContainText('Removed Barbican & City Walls from your plan');
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    await expect(
        page.locator('.day-plan--1 .timeline__title-btn').filter({ hasText: 'Barbican & City Walls' })
    ).toBeVisible();

    // Remove for real → back to the curated 12-stop plan.
    await page
        .locator('.day-plan--1 .timeline__card')
        .filter({ hasText: 'Barbican & City Walls' })
        .getByRole('button', { name: 'Remove Barbican & City Walls from your plan' })
        .click();
    await expect(
        page.locator('.day-plan--1 .timeline__title-btn').filter({ hasText: 'Barbican & City Walls' })
    ).toHaveCount(0);
    await expect(page.locator('.plan-overview .stat-card').first()).toContainText('Day 1: 5 · Day 2: 7');
    await expect(page.locator('.plan-curated-note')).toContainText('Using the recommended 2-day plan');
    await expect(page.getByRole('button', { name: 'Restore recommended plan' })).toHaveCount(0);
});

test('plan: an empty-day CTA jumps straight to the Explore search', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await page.locator('.trip-date-card').getByRole('button', { name: 'Set dates in Trip' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Set dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await datesDialog.getByLabel('First day').fill('2027-01-04');
    await datesDialog.getByLabel('Last day').fill('2027-01-06');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();

    await page.locator('.day-plan--3').getByRole('button', { name: 'Find places to add' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/explore$/);
    await expect(page.locator('#place-search')).toBeFocused();
    await expect
        .poll(async () => (await page.locator('.explore-page .filter-bar').boundingBox())?.y ?? 999)
        .toBeLessThan(120);

    // Returning to Explore later should not replay the earlier focus request.
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(page.locator('#place-search')).not.toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('plan: reset button appears once the plan is modified', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await page
        .locator('.extra-ideas')
        .getByRole('button', { name: 'Add Wilanów Palace & Gardens to your plan' })
        .click();
    const dialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await dialog.getByRole('button', { name: 'Add to plan' }).click();
    await expect(page.getByRole('button', { name: 'Restore recommended plan' })).toBeVisible();
    await page.getByRole('button', { name: 'Restore recommended plan' }).click();
    await expect(page.locator('.plan-curated-note')).toContainText('Using the recommended 2-day plan');
});

test('plan: dates are read-only and hand editing to Trip', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    const dateCard = page.locator('.trip-date-card');
    await expect(dateCard.locator('.trip-date-card__title')).toHaveText('No trip dates set yet');
    await expect(dateCard.getByRole('button')).toHaveCount(1);
    await expect(dateCard.getByRole('button', { name: 'Set dates in Trip' })).toBeVisible();
    await expect(dateCard.getByRole('button', { name: /^(Set|Edit) dates$/ })).toHaveCount(0);

    await dateCard.getByRole('button', { name: 'Set dates in Trip' }).click();
    await expect(page.getByRole('dialog', { name: 'Trip dates' })).toHaveCount(0);
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip details');
    await expect(page.locator('.trip-dates-card').getByRole('button', { name: 'Set dates' })).toBeVisible();
});

test('dates: set a trip range, schedule by date, get closure hints and use extra-day ideas', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await expect(page.locator('.trip-date-card__title')).toHaveText('No trip dates set yet');
    await expect(page.locator('.day-plan')).toHaveCount(2);

    // Plan shows dates read-only and navigates to Trip instead of opening the dialog here.
    await page.locator('.trip-date-card').getByRole('button', { name: 'Set dates in Trip' }).click();
    await expect(page.getByRole('dialog', { name: 'Trip dates' })).toHaveCount(0);
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);

    // Set an inclusive Monday-to-Thursday stay in Trip.
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Set dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await expect(datesDialog).toBeVisible();
    await datesDialog.getByLabel('First day').fill('2027-01-04');
    await datesDialog.getByLabel('Last day').fill('2027-01-07');
    await expect(datesDialog).toContainText('4 days · 3 nights');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();
    await expect(datesDialog).toBeHidden();

    await expect(page.locator('.toast')).toContainText('Trip dates set: Mon 4 – Thu 7 Jan 2027');
    expect(await readStorage(page, STORAGE.tripDates)).toEqual({ startDate: '2027-01-04', endDate: '2027-01-07' });

    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    await expect(page.locator('.trip-date-card__title')).toContainText('Mon 4 – Thu 7 Jan 2027');

    // Four dated day columns appear, with weekday-aware closure warnings.
    await expect(page.locator('.day-plan')).toHaveCount(4);
    await expect(page.locator('.day-plan--1 .eyebrow')).toContainText('Day 1 · Mon 4 Jan');
    await expect(page.locator('.day-plan--1 .day-plan__kicker')).toBeVisible();
    await expect(page.locator('.day-plan--1 .day-plan__summary')).toBeVisible();
    // Extra days use a compact date heading without repeating the fallback copy.
    await expect(page.locator('.day-plan--3 #day-3-heading')).toHaveText('Day 3 · Wed 6 Jan');
    await expect(page.locator('.day-plan--4 #day-4-heading')).toHaveText('Day 4 · Thu 7 Jan');
    await expect(page.locator('.day-plan--3 .day-plan__kicker')).toHaveCount(0);
    await expect(page.locator('.day-plan--3 .day-plan__summary')).toHaveCount(0);
    await expect(page.locator('.day-plan--3')).not.toContainText('Your day, your way');
    await expect(page.locator('.day-plan--3 .day-plan__stats')).toContainText('0 stops');
    await expect(page.locator('.day-plan--1 .timeline__card').filter({ hasText: 'Royal Castle' })).toContainText(
        'Closed on Mondays.'
    );
    await expect(page.locator('.day-plan--2 .timeline__card').filter({ hasText: 'Fotoplastikon' })).toContainText(
        'Closed on Tuesdays.'
    );
    await expect(page.locator('.day-plan--3 .day-empty')).toContainText('Wed 6 Jan is wide open');

    // Add an extra-day idea to the empty third day; the dialog explains the winter closure.
    await page.getByRole('button', { name: 'Add Wilanów Palace & Gardens to your plan' }).click();
    const scheduleDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(scheduleDialog.getByRole('radio', { name: /Wed 6 Jan/ })).toBeChecked();
    await expect(
        scheduleDialog.locator('label.segmented__option').filter({ hasText: 'Wed 6 Jan' }).locator('.segmented__advice')
    ).toHaveText('Closed');
    await expect(scheduleDialog.locator('.schedule-day-stops')).toContainText('Nothing else planned for this day yet.');
    await expect(scheduleDialog.locator('.date-advice')).toContainText('Palace closed 21 Dec 2026–31 Jan 2027');
    await scheduleDialog.getByLabel('Start time').fill('10:00');
    await scheduleDialog.getByRole('button', { name: 'Add to plan' }).click();
    await expect(page.locator('.toast')).toContainText('Wilanów Palace & Gardens added to Wed 6 Jan at 10:00');
    await expect(page.locator('.day-plan--3 .timeline__title-btn')).toHaveText('Wilanów Palace & Gardens');

    // Shortening the trip never deletes stops: they move to an outside-dates tray.
    await page.locator('.trip-date-card').getByRole('button', { name: 'Edit dates in Trip' }).click();
    await expect(page.getByRole('dialog', { name: 'Trip dates' })).toHaveCount(0);
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Edit dates' }).click();
    const editDates = page.getByRole('dialog', { name: 'Trip dates' });
    await editDates.getByLabel('Last day').fill('2027-01-05');
    await editDates.getByRole('button', { name: 'Save dates' }).click();
    await expect(editDates).toBeHidden();
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    await expect(page.locator('.day-plan')).toHaveCount(2);
    await expect(page.locator('.outside-stops')).toContainText('Outside your trip dates');
    await expect(page.locator('.outside-stops')).toContainText('Wilanów Palace & Gardens');

    // Move the outside stop back onto day 2.
    await page
        .locator('.outside-stop')
        .getByRole('button', { name: /Move Wilanów Palace & Gardens/ })
        .click();
    const moveDialog = page.getByRole('dialog', { name: 'Edit stop' });
    await expect(moveDialog.locator('.conflict-box')).toContainText('outside your current trip dates');
    await moveDialog.locator('label.segmented__option').filter({ hasText: 'Tue 5 Jan' }).click();
    await moveDialog.getByLabel('Start time').fill('19:00');
    await moveDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(moveDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Wilanów Palace & Gardens moved to Tue 5 Jan at 19:00');
    await expect(page.locator('.outside-stops')).toHaveCount(0);
    await expect(
        page.locator('.day-plan--2 .timeline__title-btn').filter({ hasText: 'Wilanów Palace & Gardens' })
    ).toBeVisible();

    // Dates and the schedule survive a reload; resetting the plan keeps the dates.
    await page.reload();
    await expect(page.locator('.day-plan')).toHaveCount(2);
    await expect(page.locator('.day-plan--1 .eyebrow')).toContainText('Day 1 · Mon 4 Jan');
    expect(await readStorage(page, STORAGE.tripDates)).toEqual({ startDate: '2027-01-04', endDate: '2027-01-05' });
    await page.getByRole('button', { name: 'Restore recommended plan' }).click();
    await expect(page.locator('.plan-curated-note')).toContainText('Using the recommended 2-day plan');
    await expect(page.locator('.trip-date-card__title')).toContainText('Mon 4 – Tue 5 Jan 2027');
    await expect(
        page.locator('.day-plan--2 .timeline__title-btn').filter({ hasText: 'Wilanów Palace & Gardens' })
    ).toHaveCount(0);
});

test('dates: smart end-date suggestion, quick picks and live validation', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await page.locator('.trip-date-card').getByRole('button', { name: 'Set dates in Trip' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Set dates' }).click();
    const dialog = page.getByRole('dialog', { name: 'Trip dates' });
    const save = dialog.getByRole('button', { name: 'Save dates' });
    await expect(save).toBeDisabled();

    // Picking a first day suggests a four-day, three-night trip.
    await dialog.getByLabel('First day').fill('2027-01-04');
    await expect(dialog.getByLabel('Last day')).toHaveValue('2027-01-07');
    await expect(dialog).toContainText('4 days · 3 nights');
    await expect(save).toBeEnabled();

    // Quick duration chips adjust the end date.
    await dialog.getByRole('button', { name: '2 nights' }).click();
    await expect(dialog.getByLabel('Last day')).toHaveValue('2027-01-06');
    await expect(dialog).toContainText('3 days · 2 nights');

    // Live validation before submit, with Save disabled until valid.
    await dialog.getByLabel('Last day').fill('2027-01-03');
    await expect(dialog.locator('#trip-dates-error')).toContainText('The last day can’t be before the first day.');
    await expect(save).toBeDisabled();

    await dialog.getByLabel('Last day').fill('2027-03-01');
    await expect(dialog.locator('#trip-dates-error')).toContainText('Keep the trip to 31 days or fewer.');
    await expect(save).toBeDisabled();

    // Changing the first day past an earlier end date suggests a fresh end date.
    await dialog.getByLabel('Last day').fill('2027-01-05');
    await dialog.getByLabel('First day').fill('2027-02-10');
    await expect(dialog.getByLabel('Last day')).toHaveValue('2027-02-13');
    await expect(dialog).toContainText('4 days · 3 nights');
    await expect(save).toBeEnabled();

    await dialog.getByLabel('Last day').fill('');
    await expect(dialog.locator('#trip-dates-error')).toContainText('Choose both your first and last day.');
    await expect(save).toBeDisabled();

    await dialog.getByLabel('Last day').fill('2027-02-13');
    await save.click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Trip dates set: Wed 10 – Sat 13 Feb 2027');
});

test('plan: extra ideas can add a new day without trip dates and long trips show every day with a scroll hint only when needed', async ({
    page,
}) => {
    await page.goto('/#/warsaw/plan');
    await expect(page.locator('.day-plan')).toHaveCount(2);

    await page.getByRole('button', { name: 'Add Wilanów Palace & Gardens to your plan' }).click();
    const scheduleDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(scheduleDialog).toBeVisible();
    await scheduleDialog.getByRole('button', { name: 'Add another day (Day 3)' }).click();
    await expect(scheduleDialog.getByRole('radio', { name: /Day 3/ })).toBeChecked();
    await scheduleDialog.getByRole('button', { name: 'Add to plan' }).click();
    await expect(page.locator('.day-plan')).toHaveCount(3);
    await expect(page.locator('.day-plan--3 .timeline__title-btn')).toHaveText('Wilanów Palace & Gardens');

    // A seven-day trip keeps all day options visible in the picker without clipping the last one.
    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Set dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await datesDialog.getByLabel('First day').fill('2027-01-04');
    await datesDialog.getByLabel('Last day').fill('2027-01-10');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();

    await page.goto('/#/warsaw/explore');
    await page.getByLabel('Search places').fill('Gurudev');
    await page
        .locator('.place-card')
        .first()
        .getByRole('button', { name: /Choose day and time for/ })
        .click();
    const longTripDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(longTripDialog.getByRole('radio')).toHaveCount(7);
    const pickerOverflow = await longTripDialog.locator('.segmented--days').evaluate(element => ({
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
    }));
    expect(pickerOverflow.scrollHeight).toBeLessThanOrEqual(pickerOverflow.clientHeight + 2);
    await expect(longTripDialog.locator('.segmented-days-hint')).toHaveCount(0);
    await longTripDialog.getByRole('button', { name: 'Cancel' }).click();

    // Trips long enough to overflow the picker show the scroll hint.
    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Edit dates' }).click();
    const longDatesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await longDatesDialog.getByLabel('Last day').fill('2027-02-03');
    await longDatesDialog.getByRole('button', { name: 'Save dates' }).click();

    await page.goto('/#/warsaw/explore');
    await page.getByLabel('Search places').fill('Gurudev');
    await page
        .locator('.place-card')
        .first()
        .getByRole('button', { name: /Choose day and time for/ })
        .click();
    const monthTripDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(monthTripDialog.getByRole('radio')).toHaveCount(31);
    await expect(monthTripDialog.locator('.segmented-days-hint')).toContainText('Scroll to see all 31 days.');
    await monthTripDialog.getByRole('button', { name: 'Cancel' }).click();
});

test('trip: hotel search, door-to-door estimates, map pick and persistence', async ({ page }) => {
    const nominatim = await mockNominatim(page);

    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await page.goto('/#/warsaw/trip');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip details');
    await page.locator('.trip-panel').first().getByRole('button', { name: 'Add hotel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(dialog).toBeVisible();

    // Empty result state.
    await dialog.getByLabel('Hotel name or address').fill('Nowhere Hotel');
    await dialog.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(dialog.locator('.hotel-empty')).toContainText('No matches inside Warsaw');

    // Network error state.
    await dialog.getByLabel('Hotel name or address').fill('Broken Hotel');
    await dialog.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(dialog.locator('.form-error')).toContainText('Couldn’t reach the address lookup');

    // Successful search and selection.
    await dialog.getByLabel('Hotel name or address').fill('Hotel Bristol');
    await dialog.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(dialog.locator('.hotel-result')).toHaveCount(2);
    await dialog.locator('.hotel-result').first().click();

    await expect(dialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Hotel pinned: Hotel Bristol');
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Hotel Bristol');
    await expect(page.locator('.nearby-card .nearby-item')).toHaveCount(3);
    expect(await readStorage<{ name: string }>(page, STORAGE.hotel)).toMatchObject({ name: 'Hotel Bristol' });

    // Plan uses the hotel for estimates and points back to the Trip tab for changes.
    await page.locator('.primary-nav').getByRole('link', { name: 'My plan' }).click();
    await expect(page.locator('.base-link-card__title')).toHaveText('Hotel Bristol');
    await expect(page.locator('.base-link-card').getByRole('button', { name: 'Edit in Trip' })).toBeVisible();
    await expect(page.locator('.day-plan--1 .timeline__connector').first()).toContainText('From your hotel');
    await expect(page.locator('.day-plan--1 .timeline__connector').last()).toContainText('Back to your hotel');
    await expect(page.locator('.day-plan--2 .timeline__connector').first()).toContainText('From your hotel');
    await expect(page.locator('.plan-overview .stat-card').nth(2)).toContainText('+ hotel');

    // Persisted after reload; the Trip tab still owns hotel management.
    await page.reload();
    await expect(page.locator('.base-link-card__title')).toHaveText('Hotel Bristol');
    await page.locator('.primary-nav').getByRole('link', { name: 'Trip', exact: true }).click();
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Hotel Bristol');

    // Explore cards show the distance from the hotel.
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore' }).click();
    await expect(card(page, 'Royal Castle').locator('.meta-item--hotel')).toContainText('min walk from hotel');
    await expect(card(page, 'Łazienki Royal Park & Chopin Monument').locator('.meta-item--hotel')).toContainText(
        'km from hotel'
    );

    // Map shows the hotel pin, tooltip and a compact pointer back to Trip (no hotel management here).
    await page.locator('.primary-nav').getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect(page.locator('.map-hotel-note')).toContainText('Hotel Bristol');
    await expect(page.locator('.map-pin--hotel')).toHaveCount(1);
    await expect(page.locator('.hotel-tooltip')).toHaveCount(1);
    await expect(page.locator('.hotel-tooltip')).toHaveText('Your hotel');

    // Pick a new hotel on the map, starting from the Trip tab.
    await page.locator('.primary-nav').getByRole('link', { name: 'Trip', exact: true }).click();
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Change hotel' }).click();
    const hotelDialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await hotelDialog.getByRole('button', { name: 'Pick on map' }).click();
    await expect(hotelDialog).toBeHidden();
    const pickPanel = page.locator('.map-pick-panel');
    await expect(pickPanel).toContainText('Drop your hotel pin');
    await expect(page.locator('.pick-banner')).toHaveCount(0);

    await expect.poll(() => page.locator('.map-marker').count()).toBeGreaterThan(0);

    // Pick-mode clicks pass through existing markers, including the hotel pin.
    const hotelMarkerBox = await page.locator('.map-pin--hotel').boundingBox();
    expect(hotelMarkerBox).not.toBeNull();
    if (hotelMarkerBox) {
        await page.mouse.click(
            hotelMarkerBox.x + hotelMarkerBox.width / 2,
            hotelMarkerBox.y + hotelMarkerBox.height / 2
        );
    }

    // The first click only places a temporary pin; the existing hotel is untouched until confirmed.
    await expect(page.locator('.map-pin--pending')).toHaveCount(1);
    await expect(pickPanel).toContainText('Temporary pin placed');
    await expect(pickPanel.getByRole('button', { name: 'Use this spot' })).toBeVisible();
    await expect(pickPanel.getByRole('button', { name: 'Choose another spot' })).toBeVisible();
    await expect(page.locator('.map-hotel-note strong')).toHaveText('Hotel Bristol');
    expect(nominatim.reverseCalls).toBe(0);
    expect(await readStorage<{ name: string }>(page, STORAGE.hotel)).toMatchObject({ name: 'Hotel Bristol' });

    // Choosing another spot clears the temporary pin but stays in pick mode.
    await pickPanel.getByRole('button', { name: 'Choose another spot' }).click();
    await expect(page.locator('.map-pin--pending')).toHaveCount(0);
    await expect(pickPanel).toContainText('Drop your hotel pin');

    const mapBox = await page.locator('.map-canvas').boundingBox();
    if (mapBox) {
        await page.mouse.click(mapBox.x + mapBox.width * 0.62, mapBox.y + mapBox.height * 0.42);
    }
    await expect(page.locator('.map-pin--pending')).toHaveCount(1);
    await pickPanel.getByRole('button', { name: 'Use this spot' }).click();

    await expect(page.locator('.toast')).toContainText('Hotel pinned: Hotel Warszawa');
    await expect(page.locator('.map-pick-panel')).toHaveCount(0);
    await expect(page.locator('.map-pin--pending')).toHaveCount(0);
    await expect(page.locator('.map-hotel-note strong')).toHaveText('Hotel Warszawa');
    // The old tooltip fades out briefly; wait until only the new hotel label remains.
    await expect(page.locator('.hotel-tooltip')).toHaveCount(1);
    await expect(page.locator('.hotel-tooltip')).toHaveText('Your hotel');
    expect(nominatim.reverseCalls).toBe(1);
    expect(await readStorage<{ name: string }>(page, STORAGE.hotel)).toMatchObject({ name: 'Hotel Warszawa' });

    // Cancelling pick mode clears a pending pin and leaves the hotel untouched.
    await page.locator('.primary-nav').getByRole('link', { name: 'Trip', exact: true }).click();
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Change hotel' }).click();
    await page.getByRole('dialog', { name: 'Pin your hotel' }).getByRole('button', { name: 'Pick on map' }).click();
    await expect(pickPanel).toBeVisible();
    const cancelMapBox = await page.locator('.map-canvas').boundingBox();
    if (cancelMapBox) {
        await page.mouse.click(cancelMapBox.x + cancelMapBox.width * 0.5, cancelMapBox.y + cancelMapBox.height * 0.5);
    }
    await expect(page.locator('.map-pin--pending')).toHaveCount(1);
    await pickPanel.getByRole('button', { name: 'Cancel' }).click();
    await expect(pickPanel).toHaveCount(0);
    await expect(page.locator('.map-pin--pending')).toHaveCount(0);
    expect(nominatim.reverseCalls).toBe(1);
    await expect(page.locator('.map-hotel-note strong')).toHaveText('Hotel Warszawa');
});

test('trip: hotel search combobox keyboard navigation, retry and quick searches', async ({ page }) => {
    const nominatim = await mockNominatim(page);
    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Add hotel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    const search = dialog.getByRole('combobox', { name: 'Hotel name or address' });
    await expect(search).toHaveAttribute('aria-expanded', 'false');

    // Existing validation message for very short queries, with no retry action.
    await search.fill('a');
    await dialog.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(dialog.locator('.form-error')).toContainText('Type at least 2 characters');
    await expect(dialog.getByRole('button', { name: 'Try again' })).toHaveCount(0);

    // Enter submits the search; results use listbox/option semantics.
    await search.fill('Hotel');
    await search.press('Enter');
    const listbox = dialog.getByRole('listbox', { name: 'Search results' });
    await expect(listbox.getByRole('option')).toHaveCount(2);
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await expect(search).toHaveAttribute('aria-controls', 'hotel-search-listbox');
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-0');
    await expect(listbox.getByRole('option').nth(0)).toHaveAttribute('aria-selected', 'true');

    await search.press('ArrowDown');
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-1');
    await expect(listbox.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
    await search.press('End');
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-1');
    await search.press('Home');
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-0');
    await search.press('ArrowDown');
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-1');
    await search.press('ArrowUp');
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-0');

    // Escape closes the list without closing the dialog; ArrowDown reopens it.
    await search.press('Escape');
    await expect(listbox).toHaveCount(0);
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await expect(dialog).toBeVisible();
    await search.press('ArrowDown');
    await expect(dialog.getByRole('listbox', { name: 'Search results' })).toBeVisible();
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-0');

    // Leaving the combobox closes the results list.
    await dialog.locator('.modal__lede').click();
    await expect(listbox).toHaveCount(0);
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await search.click();
    await search.press('ArrowDown');
    await expect(dialog.getByRole('listbox', { name: 'Search results' })).toBeVisible();
    await expect(search).toHaveAttribute('aria-activedescendant', 'hotel-result-0');
    await search.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Hotel pinned: Hotel Bristol');

    // Reopen: quick search still works, and lookup errors offer a retry action.
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Change hotel' }).click();
    const reopen = page.getByRole('dialog', { name: 'Pin your hotel' });
    await reopen.getByRole('button', { name: 'Krakowskie Przedmieście 42', exact: true }).click();
    await expect(reopen.getByRole('listbox', { name: 'Search results' }).getByRole('option')).toHaveCount(2);
    await expect.poll(() => nominatim.searchQueries.includes('Krakowskie Przedmieście 42')).toBe(true);

    const retryInput = reopen.getByRole('combobox', { name: 'Hotel name or address' });
    await retryInput.fill('Broken');
    await reopen.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(reopen.locator('.hotel-error')).toContainText('Couldn’t reach the address lookup');
    const retryButton = reopen.getByRole('button', { name: 'Try again' });
    await expect(retryButton).toBeVisible();
    await retryButton.click();
    await expect.poll(() => nominatim.searchQueries.filter(query => query.includes('Broken')).length).toBe(2);
    await expect(reopen.locator('.hotel-error')).toContainText('Couldn’t reach the address lookup');
});

test('trip: hotel search clears stale results and cancels in-flight lookups when editing', async ({ page }) => {
    await mockNominatim(page);
    let releaseSlowSearch: (() => void) | undefined;
    const slowSearchGate = new Promise<void>(resolve => {
        releaseSlowSearch = resolve;
    });
    let slowRouteSettled: (() => void) | undefined;
    const slowRouteDone = new Promise<void>(resolve => {
        slowRouteSettled = resolve;
    });
    await page.route('https://nominatim.openstreetmap.org/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname.includes('/search') && url.searchParams.get('q') === 'Slow Hotel') {
            await slowSearchGate;
            try {
                await route.fallback();
            } catch {
                // The request was aborted while the lookup was in flight.
            } finally {
                slowRouteSettled?.();
            }
            return;
        }
        await route.fallback();
    });

    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Add hotel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    const search = dialog.getByRole('combobox', { name: 'Hotel name or address' });
    const listbox = dialog.getByRole('listbox', { name: 'Search results' });

    await search.fill('Hotel');
    await search.press('Enter');
    await expect(listbox.getByRole('option')).toHaveCount(2);

    // Editing the query closes and clears previous results instead of reopening them.
    await search.fill('Museum');
    await expect(listbox).toHaveCount(0);
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await search.press('ArrowDown');
    await expect(listbox).toHaveCount(0);

    // Editing while a lookup is pending cancels it and clears the searching state.
    await search.fill('Slow Hotel');
    await search.press('Enter');
    await expect(dialog.locator('.hotel-status')).toContainText('Searching Warsaw');
    await search.fill('Museum');
    await expect(dialog.locator('.hotel-status')).toHaveCount(0);
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    releaseSlowSearch?.();
    await slowRouteDone;
    await expect(listbox).toHaveCount(0);
    await expect(search).toHaveAttribute('aria-expanded', 'false');
});

test('trip: hotel marker opens management, rename keeps pin, remove with undo', async ({ page }) => {
    await page.addInitScript(() => {
        window.localStorage.setItem(
            'travel-otter:v1:warsaw:hotel',
            JSON.stringify({
                name: 'Hotel Bristol',
                address: 'Krakowskie Przedmieście 42/44, Warszawa',
                lat: 52.2419,
                lng: 21.0155,
            })
        );
    });

    await page.goto('/#/warsaw/map');
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect(page.locator('.map-pin--hotel')).toHaveCount(1);
    await expect(page.locator('.hotel-tooltip')).toHaveText('Your hotel');

    // Keyboard activation of the hotel marker opens hotel management.
    const markerButton = page.getByRole('button', { name: 'Your hotel: Hotel Bristol — open hotel settings' });
    await markerButton.focus();
    await expect(markerButton).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.hotel-current')).toContainText('Hotel Bristol');
    await dialog.getByRole('button', { name: 'Close hotel dialog' }).click();
    await expect(dialog).toBeHidden();

    // Clicking the marker opens the same dialog.
    await page.locator('.map-pin--hotel').click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.hotel-current')).toContainText('Hotel Bristol');

    // Renaming preserves the pinned coordinates and address.
    await dialog.getByLabel('Hotel name', { exact: true }).fill('Bristol Old Town');
    await dialog.getByRole('button', { name: 'Save name' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Hotel pinned: Bristol Old Town');
    await expect(page.locator('.map-hotel-note strong')).toHaveText('Bristol Old Town');
    expect(await readStorage(page, STORAGE.hotel)).toMatchObject({
        name: 'Bristol Old Town',
        address: 'Krakowskie Przedmieście 42/44, Warszawa',
        lat: 52.2419,
        lng: 21.0155,
    });

    // Trip page exposes a direct Remove hotel button with Undo.
    await page.locator('.primary-nav').getByRole('link', { name: 'Trip', exact: true }).click();
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Bristol Old Town');
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Remove hotel' }).click();
    await expect(page.locator('.toast')).toContainText('Hotel removed');
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Where are you staying?');
    expect(await readStorage(page, STORAGE.hotel)).toBeNull();
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Bristol Old Town');
    expect(await readStorage(page, STORAGE.hotel)).toMatchObject({ name: 'Bristol Old Town' });

    // Remove remains available in the dialog as well.
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Change hotel' }).click();
    const removeDialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(removeDialog.locator('.hotel-current')).toBeVisible();
    await removeDialog.locator('.hotel-current').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(removeDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Hotel removed');
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Where are you staying?');
});

test('map: offline pick explains connection need and saves coordinates with explicit fallback', async ({
    page,
    context,
}) => {
    await page.goto('/#/warsaw/map');
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await page.locator('.primary-nav').getByRole('link', { name: 'Trip', exact: true }).click();
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Add hotel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(dialog.locator('.hotel-offline-note')).toHaveCount(0);

    await context.setOffline(true);
    await expect(dialog.locator('.hotel-offline-note')).toContainText('address lookup needs a connection');
    await dialog.getByRole('button', { name: 'Pick on map' }).click();
    await expect(dialog).toBeHidden();
    const pickPanel = page.locator('.map-pick-panel');
    await expect(pickPanel).toContainText('You’re offline — address lookup needs a connection');
    await expect.poll(() => page.locator('.map-marker').count()).toBeGreaterThan(0);

    const mapBox = await page.locator('.map-canvas').boundingBox();
    expect(mapBox).not.toBeNull();
    if (mapBox) {
        await page.mouse.click(mapBox.x + mapBox.width * 0.5, mapBox.y + mapBox.height * 0.45);
    }
    await expect(page.locator('.map-pin--pending')).toHaveCount(1);
    await expect(pickPanel).toContainText('You’re offline — address lookup needs a connection');
    await pickPanel.getByRole('button', { name: 'Use this spot' }).click();

    const toast = page.locator('.toast');
    await expect(toast).toContainText('Address lookup unavailable — pinned at coordinates. Rename it in Trip.');
    await expect(page.locator('.map-pick-panel')).toHaveCount(0);
    await expect(page.locator('.map-hotel-note strong')).toHaveText('Dropped pin');
    const stored = await readStorage<{ name: string; address: string; lat: number; lng: number }>(page, STORAGE.hotel);
    expect(stored).toMatchObject({ name: 'Dropped pin' });
    expect(stored?.lat).toEqual(expect.any(Number));
    expect(stored?.lng).toEqual(expect.any(Number));
    expect(stored?.address).toMatch(/^-?\d+\.\d{5}, -?\d+\.\d{5}$/);

    // The toast action opens Trip, where the coordinate pin can be renamed.
    await toast.getByRole('button', { name: 'Open Trip' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip details');
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Dropped pin');
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Change hotel' }).click();
    const reopen = page.getByRole('dialog', { name: 'Pin your hotel' });
    await reopen.getByLabel('Hotel name', { exact: true }).fill('Old Town base');
    await reopen.getByRole('button', { name: 'Save name' }).click();
    await expect(reopen).toBeHidden();
    await expect(page.locator('.trip-panel .hotel-card__name')).toHaveText('Old Town base');
    expect(await readStorage(page, STORAGE.hotel)).toMatchObject({
        name: 'Old Town base',
        address: stored?.address,
        lat: stored?.lat,
        lng: stored?.lng,
    });

    await context.setOffline(false);
});

test('trip: add, validate, edit, persist and remove incoming and outgoing flights', async ({ page }) => {
    await page.goto('/#/warsaw/trip');
    await expect(page.locator('.flight-empty')).toHaveCount(2);
    await expect(page.locator('.trip-summary__item').first()).toContainText('0 flights');

    // Validation errors on an empty incoming form.
    await page.getByRole('button', { name: 'Add incoming' }).click();
    const incomingDialog = page.getByRole('dialog', { name: 'Add incoming flight' });
    await expect(incomingDialog).toBeVisible();
    await expect(incomingDialog.getByRole('radio', { name: /Incoming/ })).toBeChecked();
    await incomingDialog.getByRole('button', { name: 'Save flight' }).click();
    await expect(incomingDialog.locator('.field-error')).toHaveCount(4);
    await expect(incomingDialog.locator('#flight-number-error')).toContainText('Enter a flight number');
    await expect(incomingDialog.locator('#flight-city-error')).toContainText(
        'Enter the city or airport you are flying from'
    );
    await expect(incomingDialog.locator('#flight-date-error')).toContainText('Choose the flight date');

    // Add the incoming flight (Chopin, with optional arrival time and notes).
    await incomingDialog.getByLabel('Flight number').fill('LO 280');

    // Airport autocomplete: Escape closes the list without closing the dialog; Enter picks a match.
    const fromField = incomingDialog.getByLabel('From — city or airport');
    await fromField.fill('Lon');
    await expect(incomingDialog.getByRole('listbox', { name: 'Airport suggestions' })).toBeVisible();
    await fromField.press('Escape');
    await expect(incomingDialog.getByRole('listbox')).toHaveCount(0);
    await expect(incomingDialog).toBeVisible();
    await fromField.fill('LHR');
    const incomingListbox = incomingDialog.getByRole('listbox', { name: 'Airport suggestions' });
    await expect(incomingListbox.getByRole('option').first()).toContainText('London Heathrow Airport');
    await fromField.press('Enter');
    await expect(fromField).toHaveValue('London Heathrow Airport (LHR)');
    await expect(incomingDialog.getByRole('listbox')).toHaveCount(0);

    await incomingDialog.getByLabel('Date').fill('2027-01-04');
    await incomingDialog.getByLabel('Departs').fill('13:10');
    await incomingDialog.getByLabel('Arrives (optional)').fill('16:35');
    await incomingDialog.getByLabel('Notes (optional)').fill('Heathrow Terminal 2 · booking ref ABC123');
    await incomingDialog.getByRole('button', { name: 'Save flight' }).click();
    await expect(incomingDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Incoming flight LO 280 saved');

    const incomingCard = page.locator('.flight-card--incoming');
    await expect(incomingCard).toHaveCount(1);
    await expect(incomingCard).toContainText('Mon 4 Jan 2027');
    await expect(incomingCard).toContainText('LO 280');
    await expect(incomingCard).toContainText('WAW');
    await expect(incomingCard).toContainText('London Heathrow Airport (LHR) → Warsaw Chopin Airport');
    await expect(incomingCard).toContainText('Departs 13:10 · Arrives 16:35');
    await expect(incomingCard).toContainText('Heathrow Terminal 2 · booking ref ABC123');
    await expect(incomingCard).toContainText('Chopin (WAW) is about 10 km from the centre');

    // Add the outgoing flight (Modlin, without the optional arrival time).
    await page.getByRole('button', { name: 'Add outgoing' }).click();
    const outgoingDialog = page.getByRole('dialog', { name: 'Add outgoing flight' });
    await expect(outgoingDialog).toBeVisible();
    await expect(outgoingDialog.getByRole('radio', { name: /Outgoing/ })).toBeChecked();
    await outgoingDialog.getByLabel('Flight number').fill('W6 1235');
    await outgoingDialog.getByLabel('Warsaw airport').selectOption('WMI');

    // Focusing an empty city field shows popular European hubs; typing finds Gdańsk without diacritics.
    const toField = outgoingDialog.getByLabel('To — city or airport');
    const outgoingListbox = outgoingDialog.getByRole('listbox', { name: 'Airport suggestions' });
    await toField.focus();
    await expect(outgoingListbox.getByRole('option')).toHaveCount(8);
    await expect(outgoingListbox.getByRole('option').first()).toContainText('London Heathrow Airport');
    await toField.fill('gdansk');
    await expect(outgoingListbox.getByRole('option').first()).toContainText('Gdańsk Lech Wałęsa Airport');
    await toField.press('Enter');
    await expect(toField).toHaveValue('Gdańsk Lech Wałęsa Airport (GDN)');

    await outgoingDialog.getByLabel('Date').fill('2027-01-09');
    await outgoingDialog.getByLabel('Departs').fill('18:20');
    await outgoingDialog.getByRole('button', { name: 'Save flight' }).click();
    await expect(outgoingDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Outgoing flight W6 1235 saved');

    const outgoingCard = page.locator('.flight-card--outgoing');
    await expect(outgoingCard).toHaveCount(1);
    await expect(outgoingCard).toContainText('Sat 9 Jan 2027');
    await expect(outgoingCard).toContainText('W6 1235');
    await expect(outgoingCard).toContainText('WMI');
    await expect(outgoingCard).toContainText('Warsaw Modlin Airport → Gdańsk Lech Wałęsa Airport (GDN)');
    await expect(outgoingCard).toContainText('Departs 18:20');
    await expect(outgoingCard).not.toContainText('Arrives');
    await expect(outgoingCard).toContainText('Modlin (WMI) is about 35 km north-west');

    await expect(page.locator('.flight-empty')).toHaveCount(0);
    await expect(page.locator('.trip-summary__item').nth(0)).toContainText('1 flight');
    await expect(page.locator('.trip-summary__item').nth(1)).toContainText('1 flight');
    const storedFlights = await readStorage<Array<{ direction: string; flightNumber: string }>>(page, STORAGE.flights);
    expect(storedFlights).toHaveLength(2);
    expect(storedFlights.map(flight => `${flight.direction}:${flight.flightNumber}`).sort()).toEqual([
        'incoming:LO 280',
        'outgoing:W6 1235',
    ]);

    // Persisted after reload.
    await page.reload();
    await expect(page.locator('.flight-card')).toHaveCount(2);
    await expect(page.locator('.flight-card--incoming')).toContainText('LO 280');
    await expect(page.locator('.flight-card--outgoing')).toContainText('W6 1235');

    // Edit the incoming flight.
    await page.getByRole('button', { name: 'Edit incoming flight LO 280' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit incoming flight' });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel('Flight number')).toHaveValue('LO 280');
    await expect(editDialog.getByLabel('From — city or airport')).toHaveValue('London Heathrow Airport (LHR)');
    await expect(editDialog.getByLabel('Date')).toHaveValue('2027-01-04');
    await expect(editDialog.getByLabel('Departs')).toHaveValue('13:10');
    await expect(editDialog.getByLabel('Arrives (optional)')).toHaveValue('16:35');
    await editDialog.getByLabel('Flight number').fill('LO 281');
    await editDialog.getByLabel('Departs').fill('14:00');
    await editDialog.getByRole('button', { name: 'Save flight' }).click();
    await expect(editDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('Incoming flight LO 281 updated');
    await expect(page.locator('.flight-card--incoming')).toContainText('LO 281');
    await expect(page.locator('.flight-card--incoming')).toContainText('Departs 14:00 · Arrives 16:35');

    // Remove from the card, undo, then delete from the edit dialog.
    await page.getByRole('button', { name: 'Remove outgoing flight W6 1235' }).click();
    await expect(page.locator('.toast')).toContainText('Removed flight W6 1235');
    await expect(page.locator('.flight-card--outgoing')).toHaveCount(0);
    await expect(page.locator('.flight-group--outgoing .flight-empty')).toBeVisible();
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.flight-card--outgoing')).toHaveCount(1);

    await page.getByRole('button', { name: 'Edit outgoing flight W6 1235' }).click();
    const editOutgoing = page.getByRole('dialog', { name: 'Edit outgoing flight' });
    await editOutgoing.getByRole('button', { name: 'Delete flight' }).click();
    await expect(editOutgoing).toBeHidden();
    await expect(page.locator('.flight-card--outgoing')).toHaveCount(0);
    await expect(page.locator('.flight-group--outgoing .flight-empty')).toBeVisible();
    expect(await readStorage<unknown[]>(page, STORAGE.flights)).toHaveLength(1);
});

test('explore: state-aware hero CTA and dismissible setup checklist', async ({ page }) => {
    await mockNominatim(page);
    await page.goto('/');

    const heroActions = page.locator('.hero__actions');
    await expect(heroActions.getByRole('button', { name: 'Set your trip dates' })).toBeVisible();
    await expect(heroActions.getByRole('button', { name: 'Trip details' })).toBeVisible();

    const setup = page.locator('.setup-card');
    await expect(setup.getByRole('heading', { name: 'Set up your trip' })).toBeVisible();
    const datesItem = setup.locator('.setup-item').filter({ hasText: 'Trip dates' });
    const hotelItem = setup.locator('.setup-item').filter({ hasText: 'Hotel' });
    const flightsItem = setup.locator('.setup-item').filter({ hasText: 'Flights' });
    const starterItem = setup.locator('.setup-item').filter({ hasText: 'Starter plan' });
    await expect(datesItem.locator('.setup-item__status')).toHaveText('Not done');
    await expect(hotelItem.locator('.setup-item__status')).toHaveText('Not done');
    await expect(flightsItem.locator('.setup-item__status')).toHaveText('Not done');
    await expect(starterItem.locator('.setup-item__status')).toHaveText('Not done');

    // Primary CTA opens trip dates directly, then advances to the hotel step.
    await heroActions.getByRole('button', { name: 'Set your trip dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await expect(datesDialog).toBeVisible();
    await datesDialog.getByLabel('First day').fill('2027-01-04');
    await datesDialog.getByLabel('Last day').fill('2027-01-07');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();
    await expect(datesDialog).toBeHidden();
    await expect(datesItem.locator('.setup-item__status')).toHaveText('Done');
    await expect(datesItem.getByRole('button', { name: 'Edit dates' })).toBeVisible();
    await expect(heroActions.getByRole('button', { name: 'Pin your hotel' })).toBeVisible();

    // Pin a hotel directly from the Explore hero.
    await heroActions.getByRole('button', { name: 'Pin your hotel' }).click();
    const hotelDialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(hotelDialog).toBeVisible();
    await hotelDialog.getByLabel('Hotel name or address').fill('Hotel Bristol');
    await hotelDialog.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(hotelDialog.locator('.hotel-result')).toHaveCount(2);
    await hotelDialog.locator('.hotel-result').first().click();
    await expect(hotelDialog).toBeHidden();
    await expect(hotelItem.locator('.setup-item__status')).toHaveText('Done');
    await expect(hotelItem.getByRole('button', { name: 'Change hotel' })).toBeVisible();
    await expect(heroActions.getByRole('link', { name: 'Open my plan' })).toBeVisible();
    await expect(heroActions.getByRole('button', { name: 'Trip details' })).toBeVisible();

    // The starter plan can be populated from the checklist too.
    await starterItem.getByRole('button', { name: 'Add one day' }).click();
    await expect(starterItem.locator('.setup-item__status')).toHaveText('Done');
    await expect(starterItem.getByRole('button', { name: 'View plan' })).toBeVisible();
    expect(await readStorage<unknown[]>(page, STORAGE.schedule)).toHaveLength(5);

    // The flights checklist action takes the user to Trip details.
    await flightsItem.getByRole('button', { name: 'Add flights' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip details');

    // Once a flight exists too, the checklist hides itself.
    await page.evaluate(({ key, flight }) => window.localStorage.setItem(key, JSON.stringify([flight])), {
        key: STORAGE.flights,
        flight: {
            id: 'flight-1',
            direction: 'incoming',
            flightNumber: 'LO 280',
            airport: 'WAW',
            city: 'London Heathrow Airport (LHR)',
            date: '2027-01-04',
            departureTime: '13:10',
        },
    });
    await page.reload();
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore' }).click();
    await expect(page.locator('.setup-card')).toHaveCount(0);
    await expect(page.locator('.hero__actions').getByRole('link', { name: 'Open my plan' })).toBeVisible();
});

test('explore: setup checklist dismissal persists on this device', async ({ page }) => {
    await page.goto('/');
    const setup = page.locator('.setup-card');
    await expect(setup).toBeVisible();
    await setup.getByRole('button', { name: 'Dismiss trip setup checklist' }).click();
    await expect(setup).toHaveCount(0);
    expect(await readStorage<boolean>(page, STORAGE.setupDismissed)).toBe(true);
    await expect(page.locator('.hero__actions').getByRole('button', { name: 'Set your trip dates' })).toBeVisible();

    await page.reload();
    await expect(page.locator('.setup-card')).toHaveCount(0);
    await expect(page.locator('.hero__actions').getByRole('button', { name: 'Set your trip dates' })).toBeVisible();
});

test('flights: default dates from trip range and warn when outside the trip', async ({ page }) => {
    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Set dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await datesDialog.getByLabel('First day').fill('2027-01-04');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();
    await expect(datesDialog).toBeHidden();

    await page.getByRole('button', { name: 'Add incoming' }).click();
    const incoming = page.getByRole('dialog');
    await expect(incoming.getByLabel('Date')).toHaveValue('2027-01-04');
    await expect(incoming.locator('#flight-date-trip-hint')).toContainText('Matches your trip start date');

    // A date outside the trip range shows a gentle warning.
    await incoming.getByLabel('Date').fill('2027-01-10');
    await expect(incoming.locator('#flight-date-trip-hint')).toContainText('outside your trip dates');

    // Changing direction keeps a date the user edited.
    await incoming.getByRole('radio', { name: /Outgoing/ }).check();
    await expect(incoming.getByLabel('Date')).toHaveValue('2027-01-10');
    await incoming.getByRole('button', { name: 'Close flight dialog' }).click();

    // A fresh outgoing flight defaults to the trip end date; switching direction before editing updates it.
    await page.getByRole('button', { name: 'Add outgoing' }).click();
    await expect(page.getByRole('dialog', { name: 'Add outgoing flight' })).toBeVisible();
    const outgoing = page.getByRole('dialog');
    await expect(outgoing.getByLabel('Date')).toHaveValue('2027-01-07');
    await expect(outgoing.locator('#flight-date-trip-hint')).toContainText('Matches your trip end date');
    await outgoing.getByRole('radio', { name: /Incoming/ }).check();
    await expect(page.getByRole('dialog', { name: 'Add incoming flight' })).toBeVisible();
    await expect(outgoing.getByLabel('Date')).toHaveValue('2027-01-04');

    await outgoing.getByLabel('Flight number').fill('LO 280');
    await outgoing.getByLabel('From — city or airport').fill('London Heathrow (LHR)');
    await outgoing.getByLabel('Departs').fill('13:10');
    await outgoing.getByRole('button', { name: 'Save flight' }).click();
    await expect(outgoing).toBeHidden();

    // Existing flights keep their own date when edited or when direction changes.
    await page.getByRole('button', { name: 'Edit incoming flight LO 280' }).click();
    const editDialog = page.getByRole('dialog');
    await expect(editDialog.getByLabel('Date')).toHaveValue('2027-01-04');
    await editDialog.getByRole('radio', { name: /Outgoing/ }).check();
    await expect(editDialog.getByLabel('Date')).toHaveValue('2027-01-04');
});

test('flights: suggest trip dates and show arrivals/departures on matching plan days', async ({ page }) => {
    await page.addInitScript(() => {
        window.localStorage.setItem(
            'travel-otter:v1:warsaw:flights',
            JSON.stringify([
                {
                    id: 'flight-in',
                    direction: 'incoming',
                    flightNumber: 'LO 280',
                    airport: 'WAW',
                    city: 'London Heathrow Airport (LHR)',
                    date: '2027-01-04',
                    departureTime: '13:10',
                    arrivalTime: '16:35',
                },
                {
                    id: 'flight-out',
                    direction: 'outgoing',
                    flightNumber: 'W6 1235',
                    airport: 'WMI',
                    city: 'Gdańsk Lech Wałęsa Airport (GDN)',
                    date: '2027-01-09',
                    departureTime: '18:20',
                },
            ])
        );
    });

    await page.goto('/#/warsaw/plan');
    const flightsHint = page.locator('.plan-flights-hint');
    await expect(flightsHint).toContainText('You have 2 saved flights');
    await expectNoAccessibilityViolations(page, 'Plan with saved flights hint');
    await flightsHint.getByRole('button', { name: 'Set dates in Trip' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip details');

    await expect(page.locator('.flight-card')).toHaveCount(2);
    await expectNoAccessibilityViolations(page, 'Trip with flight date suggestion');
    await page.getByRole('button', { name: /Use flight dates/ }).click();
    await expect(page.locator('.toast')).toContainText('Trip dates set from flights: Mon 4 – Sat 9 Jan 2027');
    await expect(page.locator('.trip-dates-card .base-link-card__title')).toContainText('Mon 4 – Sat 9 Jan 2027');
    await expect(page.locator('.trip-date-card__match')).toHaveText('Matches your flights');
    await expect(page.locator('.trip-date-actions').getByRole('button', { name: /Use flight dates/ })).toHaveCount(0);
    await expectNoAccessibilityViolations(page, 'Trip with matched flight dates');

    await page.locator('.primary-nav').getByRole('link', { name: 'My plan' }).click();
    await expect(page.locator('.plan-flights-hint')).toHaveCount(0);
    const arrival = page.locator('.day-plan--1 .day-flight--incoming');
    await expect(arrival).toContainText('LO 280');
    await expect(arrival).toContainText('Departs 13:10 · Arrives 16:35');
    await expect(arrival).toContainText('London Heathrow Airport (LHR) → Warsaw Chopin Airport');
    const departure = page.locator('.day-plan--6 .day-flight--outgoing');
    await expect(departure).toContainText('W6 1235');
    await expect(departure).toContainText('Departs 18:20');
    await expect(departure).toContainText('Warsaw Modlin Airport → Gdańsk Lech Wałęsa Airport (GDN)');
    await expectNoAccessibilityViolations(page, 'Plan with flight callouts');

    // Shortening the trip flags the now-outside flight instead of silently hiding it.
    await page.locator('.trip-date-card').getByRole('button', { name: 'Edit dates in Trip' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Edit dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await datesDialog.getByLabel('Last day').fill('2027-01-05');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    await expect(page.locator('.plan-flights-hint--outside')).toContainText('W6 1235 (Sat 9 Jan 2027)');
    await expect(page.locator('.plan-flights-hint--outside')).not.toContainText('LO 280');
    await expect(page.locator('.day-plan--1 .day-flight--incoming')).toBeVisible();
    await expect(page.locator('.day-plan')).toHaveCount(2);
    await expectNoAccessibilityViolations(page, 'Plan with flight outside trip dates');
    await page.locator('.plan-flights-hint--outside').getByRole('button', { name: 'Review flights' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trip details');
});

test('flights: overnight arrivals land on the next plan day and trip start', async ({ page }) => {
    await page.addInitScript(() => {
        window.localStorage.setItem(
            'travel-otter:v1:warsaw:flights',
            JSON.stringify([
                {
                    id: 'flight-overnight',
                    direction: 'incoming',
                    flightNumber: 'LO 281',
                    airport: 'WAW',
                    city: 'London Heathrow Airport (LHR)',
                    date: '2027-01-31',
                    departureTime: '22:40',
                    arrivalTime: '05:55',
                },
                {
                    id: 'flight-out',
                    direction: 'outgoing',
                    flightNumber: 'W6 1235',
                    airport: 'WMI',
                    city: 'Gdańsk Lech Wałęsa Airport (GDN)',
                    date: '2027-02-04',
                    departureTime: '18:20',
                },
            ])
        );
    });

    await page.goto('/#/warsaw/trip');
    await expect(page.locator('.flight-card')).toHaveCount(2);
    await expect(page.getByRole('button', { name: /Use flight dates/ })).toHaveAttribute(
        'aria-label',
        'Use flight dates: Mon 1 – Thu 4 Feb 2027'
    );
    await page.getByRole('button', { name: /Use flight dates/ }).click();
    await expect(page.locator('.toast')).toContainText('Trip dates set from flights: Mon 1 – Thu 4 Feb 2027');

    await page.locator('.primary-nav').getByRole('link', { name: 'My plan' }).click();
    const arrival = page.locator('.day-plan--1 .day-flight--incoming');
    await expect(arrival).toContainText('LO 281');
    await expect(arrival).toContainText('Departs 22:40 · Arrives 05:55');
    await expect(page.locator('.day-plan--1 #day-1-heading')).toHaveText('Day 1 · Mon 1 Feb');
    const departure = page.locator('.day-plan--4 .day-flight--outgoing');
    await expect(departure).toContainText('W6 1235');
    await expect(page.locator('.day-plan--4 #day-4-heading')).toHaveText('Day 4 · Thu 4 Feb');

    // With only the departure date in range, the overnight flight is outside on its arrival day.
    await page.locator('.trip-date-card').getByRole('button', { name: 'Edit dates in Trip' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/trip$/);
    await page.locator('.trip-dates-card').getByRole('button', { name: 'Edit dates' }).click();
    const datesDialog = page.getByRole('dialog', { name: 'Trip dates' });
    await datesDialog.getByLabel('First day').fill('2027-01-31');
    await datesDialog.getByLabel('Last day').fill('2027-01-31');
    await datesDialog.getByRole('button', { name: 'Save dates' }).click();
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    const outside = page.locator('.plan-flights-hint--outside');
    await expect(outside).toContainText('2 flights are outside your trip dates');
    await expect(outside).toContainText('LO 281 (Mon 1 Feb 2027)');
    await expect(outside).toContainText('W6 1235 (Thu 4 Feb 2027)');
    await expect(page.locator('.day-plan--1 .day-flight')).toHaveCount(0);
});

test('dialogs: Back closes instead of navigating, focus returns and mobile details keep actions visible', async ({
    page,
}) => {
    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await page.goto('/#/warsaw/explore');
    const detailsButton = page.locator('.place-card').first().locator('.place-card__title-btn');
    await detailsButton.click();
    const detailDialog = page.getByRole('dialog');
    await expect(detailDialog).toBeVisible();

    const exploreHash = await page.evaluate(() => window.location.hash);
    await page.goBack();
    await expect(detailDialog).toBeHidden();
    expect(await page.evaluate(() => window.location.hash)).toBe(exploreHash);
    await expect(detailsButton).toBeFocused();

    await page.goto('/#/warsaw/plan');
    const editButton = page.locator('button[aria-label^="Edit day and time"]').first();
    await editButton.click();
    const scheduleDialog = page.getByRole('dialog', { name: 'Edit stop' });
    await expect(scheduleDialog).toBeVisible();
    const planHash = await page.evaluate(() => window.location.hash);
    await page.goBack();
    await expect(scheduleDialog).toBeHidden();
    expect(await page.evaluate(() => window.location.hash)).toBe(planHash);
    await expect(editButton).toBeFocused();

    // Nested dialogs back out one level; Forward must not close the dialog underneath.
    await page.goto('/#/warsaw/explore');
    await card(page, 'Royal Castle').locator('.place-card__title-btn').click();
    const nestedDetail = page.getByRole('dialog', { name: 'Royal Castle' });
    await expect(nestedDetail).toBeVisible();
    await nestedDetail.getByRole('button', { name: /Edit schedule · Day 1/ }).click();
    const nestedSchedule = page.getByRole('dialog', { name: 'Edit stop' });
    await expect(nestedSchedule).toBeVisible();
    await page.goBack();
    await expect(nestedSchedule).toBeHidden();
    await expect(nestedDetail).toBeVisible();
    await page.goForward();
    await expect(nestedDetail).toBeVisible();
    await expect(nestedSchedule).toBeHidden();
    await nestedDetail.getByRole('button', { name: 'Close place details' }).click();
    await expect(nestedDetail).toBeHidden();

    // Navigating away from a dialog replaces its history entry so Back skips the old tab.
    await page.goto('/#/warsaw/explore');
    await page.locator('.primary-nav').getByRole('link', { name: 'My plan' }).click();
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore' }).click();
    await card(page, 'Royal Castle').locator('.place-card__title-btn').click();
    await page.getByRole('dialog', { name: 'Royal Castle' }).getByRole('button', { name: 'Show on map' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The map');
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');

    // Saving a nested schedule closes both dialogs and their history entries together.
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore' }).click();
    await card(page, 'Royal Castle').locator('.place-card__title-btn').click();
    const savedDetail = page.getByRole('dialog', { name: 'Royal Castle' });
    await savedDetail.getByRole('button', { name: /Edit schedule/ }).click();
    const savedSchedule = page.getByRole('dialog', { name: 'Edit stop' });
    await savedSchedule.getByRole('button', { name: 'Save changes' }).click();
    await expect(savedSchedule).toBeHidden();
    await expect(savedDetail).toBeHidden();
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');

    // On a phone viewport the primary detail action stays within the visible dialog area.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/warsaw/explore');
    await page.locator('.place-card').first().locator('.place-card__title-btn').click();
    const primaryRect = await page.locator('dialog[open] .detail-actions .btn--primary').evaluate(element => {
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, viewportHeight: window.innerHeight };
    });
    expect(primaryRect.top).toBeGreaterThanOrEqual(0);
    expect(primaryRect.bottom).toBeLessThanOrEqual(primaryRect.viewportHeight);
});

test('map: clusters, list selection, details, scheduling and empty filter state', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await page.goto('/#/warsaw/map');
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    // The empty-hotel card offers the missing way to pin a base from the map page.
    await expect(page.locator('.map-hotel-note--empty')).toContainText('No hotel pinned yet');
    await page.getByRole('button', { name: 'Pin your hotel' }).click();
    const hotelDialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(hotelDialog).toBeVisible();
    await hotelDialog.getByRole('button', { name: 'Close hotel dialog' }).click();
    await expect(hotelDialog).toBeHidden();

    // Text search filters the map list and can be cleared on its own.
    await page.getByLabel('Search places on the map').fill('paczki');
    await expect(page.locator('.map-list-item')).toHaveCount(1);
    await expect(page.locator('.filter-count')).toContainText('Showing 1 of 40 places on the map');
    await page.getByRole('button', { name: 'Clear map search' }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    // Clearing all map filters also resets the text search.
    await page.getByLabel('Search places on the map').fill('paczki');
    await expect(page.locator('.map-list-item')).toHaveCount(1);
    await page.getByRole('button', { name: 'Clear map filters' }).click();
    await expect(page.getByLabel('Search places on the map')).toHaveValue('');
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    await expect.poll(async () => page.locator('.map-cluster').count()).toBeGreaterThan(0);

    // Selecting from the list zooms in and reveals the individual selected pin.
    await page.locator('.map-list-item').filter({ hasText: 'Royal Castle' }).click();
    await expect(page.locator('.map-selected__title')).toHaveText('Royal Castle');
    await expect(page.locator('.map-pin.is-selected')).toHaveCount(1);

    // Details modal opens, then hands off directly to the schedule dialog.
    await page.locator('.map-selected').getByRole('button', { name: 'Full details' }).click();
    const detailDialog = page.getByRole('dialog', { name: 'Royal Castle' });
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog).toContainText('Wednesdays are free');
    await expect(detailDialog.getByRole('button', { name: /favourites/ })).toHaveCount(1);
    await expect(detailDialog.locator('.detail-fact__links a')).toHaveCount(1);
    await expect(detailDialog.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute(
        'href',
        'https://www.google.com/maps/search/?api=1&query=Royal%20Castle%2C%20Plac%20Zamkowy%204%2C%2000-277%20Warszawa'
    );
    await expect(detailDialog.getByRole('link', { name: 'Open in OpenStreetMap' })).toHaveCount(0);
    await detailDialog.getByRole('button', { name: /Edit schedule · Day 1, 13:30/ }).click();

    const scheduleDialog = page.getByRole('dialog', { name: 'Edit stop' });
    await expect(scheduleDialog).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.body.classList.contains('modal-open'))).toBe(true);
    // Escape closes the schedule dialog and returns to the place details underneath.
    await page.keyboard.press('Escape');
    await expect(scheduleDialog).toBeHidden();
    await expect(detailDialog).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.body.classList.contains('modal-open'))).toBe(true);
    await detailDialog.getByRole('button', { name: 'Close place details' }).click();
    await expect(detailDialog).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.body.classList.contains('modal-open'))).toBe(false);

    // Free or free-day filter matches the Explore shortlist definition.
    await page.locator('.map-selected').getByRole('button', { name: 'Back to all places' }).click();
    const toolbar = page.locator('.map-toolbar');
    await toolbar.getByRole('button', { name: /^Free or free-day/ }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(21);
    await toolbar.getByRole('button', { name: /^Free or free-day/ }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    // Filtering to an empty combination shows a recoverable empty state.
    await toolbar.getByRole('button', { name: /^Outdoors/ }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(7);
    await expect(page.locator('.map-selected')).toHaveCount(0);
    await toolbar.getByRole('button', { name: /^Favourites/ }).click();
    await expect(page.locator('.map-list-empty')).toContainText('No places match these filters.');
    await page.locator('.map-list-empty').getByRole('button', { name: 'Clear map filters' }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    // "Fit all places" and "Back to all places" smoke checks.
    await page.getByRole('button', { name: 'Fit all visible places on the map' }).click();
    await page.locator('.map-list-item').filter({ hasText: 'Fotoplastikon Warszawski' }).click();
    await expect(page.locator('.map-selected__title')).toHaveText('Fotoplastikon Warszawski');
    await page.locator('.map-selected').getByRole('button', { name: 'Back to all places' }).click();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    // Selected places can be quick-added from the map, then undone.
    await page.locator('.map-list-item').filter({ hasText: 'Wilanów Palace & Gardens' }).click();
    const mapSelected = page.locator('.map-selected');
    await mapSelected.getByRole('button', { name: 'Add Wilanów Palace & Gardens to your plan' }).click();
    await expect(page.locator('.toast')).toContainText('Added Wilanów Palace & Gardens to');
    await expect(mapSelected.getByRole('button', { name: 'Edit plan' })).toBeVisible();
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    await expect(mapSelected.getByRole('button', { name: 'Add Wilanów Palace & Gardens to your plan' })).toBeVisible();
});

test('footer: Sources & verification jumps to the sources section', async ({ page }) => {
    // Make the jump instantaneous so the final scroll position can be asserted.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/warsaw/explore');
    await page.getByRole('button', { name: 'Sources & verification' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/essentials$/);

    const sourcesHeading = page.locator('#sources-heading');
    await expect(sourcesHeading).toBeFocused();
    const headerBottom = await page.locator('.site-header').evaluate(element => element.getBoundingClientRect().bottom);
    await expect
        .poll(async () =>
            sourcesHeading.evaluate((element, minTop) => {
                const top = element.getBoundingClientRect().top;
                return top >= minTop && top < window.innerHeight;
            }, headerBottom)
        )
        .toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    // Leaving and returning through normal navigation should not replay the jump.
    await page.locator('.primary-nav').getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(page).toHaveURL(/#\/warsaw\/explore$/);
    await page.locator('.primary-nav').getByRole('link', { name: 'Essentials' }).click();
    await expect(page).toHaveURL(/#\/warsaw\/essentials$/);
    await expect(sourcesHeading).not.toBeFocused();
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(0);
});

test('map: mobile marker selection scrolls the details panel into view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/warsaw/map');
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect.poll(async () => page.locator('.map-marker').count()).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.locator('.map-marker').first().click({ force: true });
    await expect(page.locator('.map-selected')).toBeVisible();
    await expect
        .poll(async () =>
            page.evaluate(() => {
                const selected = document.querySelector('.map-selected');
                if (!selected) return false;
                const rect = selected.getBoundingClientRect();
                return rect.top >= 0 && rect.bottom <= window.innerHeight;
            })
        )
        .toBe(true);
});

test('essentials: transit, tickets, free days, phrases and sources', async ({ page }) => {
    await page.goto('/#/warsaw/essentials');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Warsaw, decoded');

    const tickets = page.locator('.ticket-table');
    await expect(tickets).toContainText('75-minute ticket');
    await expect(tickets).toContainText('4.40 zł');
    await expect(tickets).toContainText('15.00 zł');
    await expect(tickets).toContainText('36.00 zł');
    await expect(page.locator('.essentials-page')).toContainText('266 zł fine');

    const cheatsheet = page.locator('.cheat-list');
    await expect(cheatsheet).toContainText('Royal Castle');
    await expect(cheatsheet).toContainText('POLIN + Museum of Warsaw + Fotoplastikon');
    await expect(cheatsheet).toContainText('Wilanów Palace & Gardens');
    await expect(cheatsheet).toContainText('National Museum in Warsaw');
    await expect(cheatsheet).toContainText('Saxon Garden and the Tomb of the Unknown Soldier');
    await expect(cheatsheet).toContainText('Chopin concerts in Łazienki');
    await expect(page.locator('.essentials-page')).toContainText(
        'On 6 January (Epiphany) the Royal Castle and Łazienki’s museum buildings are also closed'
    );
    await expect(page.locator('.essentials-page')).toContainText('Wilanów Palace is closed 21 Dec 2026–31 Jan 2027');
    await expect(page.locator('.essentials-page')).toContainText('112 — all emergencies');
    await expect(page.locator('.essentials-page')).toContainText('19115');

    await expect(page.locator('.phrase-card')).toHaveCount(8);
    await expect(page.locator('.phrase-grid')).toContainText('Dzień dobry');
    await expect(page.locator('.sources-list a')).toHaveCount(7);
    await expect(page.locator('.sources-note')).toContainText('17–18 December 2026');

    // In-page jump button moves focus to the target heading.
    await page.getByRole('button', { name: 'Tickets', exact: true }).click();
    await expect(page.locator('#tickets-heading')).toBeFocused();
});

test('currency: switch prices from zł to euros with one stored rate', async ({ page }) => {
    // Deterministic rate: €1 = 4.0000 zł, seeded fresh so no live fetch is needed.
    // The route stubs cover the daily-refresh fetch if the seed goes stale.
    await page.route('https://api.nbp.pl/**', async route => {
        await route.fulfill({
            contentType: 'application/json',
            body: JSON.stringify({
                table: 'A',
                code: 'EUR',
                rates: [{ effectiveDate: '2026-12-18', mid: 4 }],
            }),
        });
    });
    await page.route('https://api.frankfurter.dev/**', async route => {
        await route.fulfill({
            contentType: 'application/json',
            body: JSON.stringify([{ date: '2026-12-18', base: 'EUR', quote: 'PLN', rate: 4 }]),
        });
    });
    await page.addInitScript(() => {
        window.localStorage.setItem(
            'travel-otter:v1:exchange-rate',
            JSON.stringify({
                plnPerEur: 4,
                date: '2026-12-18',
                source: 'National Bank of Poland',
                fetchedAt: new Date().toISOString(),
            })
        );
    });

    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Show prices in Polish złoty' })).toHaveAttribute(
        'aria-pressed',
        'true'
    );

    // The rate info control exposes the conversion details without relying on hover.
    const rateInfoButton = page.getByRole('button', { name: 'Exchange rate details' });
    await rateInfoButton.click();
    await expect(rateInfoButton).toHaveAttribute('aria-expanded', 'true');
    const ratePopover = page.getByRole('region', { name: 'EUR conversion rate' });
    await expect(ratePopover).toContainText('€1 = 4.0000 zł · National Bank of Poland, 18 Dec 2026');
    await expect(ratePopover).not.toContainText('out of date');
    await expect(page.locator('.currency-info-btn.is-stale')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(ratePopover).toHaveCount(0);
    await expect(rateInfoButton).toHaveAttribute('aria-expanded', 'false');
    await expect(rateInfoButton).toBeFocused();

    const palaceCard = page
        .locator('.place-card')
        .filter({ has: page.getByRole('heading', { name: /Palace of Culture/ }) });
    await expect(palaceCard).toContainText('Terrace 30/25 zł');

    // Switch to euros: badges, plan totals and essentials convert from PLN + the one rate.
    await page.getByRole('button', { name: 'Show prices in euros' }).click();
    await expect(page.getByRole('button', { name: 'Show prices in euros' })).toHaveAttribute('aria-pressed', 'true');
    await expect(palaceCard).toContainText('Terrace €7.50/€6.25');
    await expect(palaceCard).not.toContainText('zł');

    await addRecommendedPlan(page);
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    await expect(page.locator('.plan-overview')).toContainText('€21.25–€68.50');
    await expect(page.locator('.plan-overview')).toContainText(
        'converted at €1 = 4.0000 zł · National Bank of Poland, 18 Dec 2026'
    );

    await page.locator('.primary-nav').getByRole('link', { name: 'Essentials' }).click();
    await expect(page.locator('.ticket-table')).toContainText('€1.10');
    await expect(page.locator('.essentials-page')).toContainText('€66.50 fine');

    // The choice persists across reloads.
    await page.reload();
    await expect(page.getByRole('button', { name: 'Show prices in euros' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ticket-table')).toContainText('€1.10');

    // Switching back restores the canonical złoty amounts.
    await page.getByRole('button', { name: 'Show prices in Polish złoty' }).click();
    await expect(page.locator('.ticket-table')).toContainText('4.40 zł');
    await page
        .locator('.primary-nav')
        .getByRole('link', { name: /My plan/ })
        .click();
    await expect(page.locator('.plan-overview')).toContainText('85–274 zł');
});

test('currency: rate popover warns about a stale rate and works on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('https://api.nbp.pl/**', route => route.abort());
    await page.route('https://api.frankfurter.dev/**', route => route.abort());
    await page.addInitScript(() => {
        window.localStorage.setItem(
            'travel-otter:v1:exchange-rate',
            JSON.stringify({
                plnPerEur: 4.2,
                date: '2026-12-18',
                source: 'National Bank of Poland',
                fetchedAt: '2020-01-01T10:00:00.000Z',
            })
        );
    });

    await page.goto('/');
    const infoButton = page.getByRole('button', { name: 'Exchange rate details' });
    await expect(infoButton).toHaveAttribute('aria-expanded', 'false');
    await expect(infoButton).toHaveClass(/is-stale/);

    await infoButton.focus();
    await page.keyboard.press('Enter');
    await expect(infoButton).toHaveAttribute('aria-expanded', 'true');
    const popover = page.getByRole('region', { name: 'EUR conversion rate' });
    await expect(popover).toBeVisible();
    await expect(popover).toContainText('€1 = 4.2000 zł · National Bank of Poland, 18 Dec 2026');
    await expect(popover).toContainText(
        'This rate may be out of date — it refreshes automatically when euro prices are shown and you’re online.'
    );

    const box = await popover.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
    }

    // Escape closes and returns focus to the trigger.
    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);
    await expect(infoButton).toBeFocused();

    // Tapping outside also closes it on touch/mobile.
    await infoButton.click();
    await expect(popover).toBeVisible();
    await page.mouse.click(195, 700);
    await expect(popover).toHaveCount(0);
    await expect(infoButton).toHaveAttribute('aria-expanded', 'false');
});

test('navigation: titles reflect tabs and details, and tab changes move focus to main', async ({ page }) => {
    await page.goto('/#/warsaw/explore');
    await expect(page).toHaveTitle('Explore · Warsaw guide · Travel Otter');
    // Initial load must not steal focus.
    await expect.poll(() => page.evaluate(() => document.activeElement?.id ?? '')).toBe('');

    await page.locator('.primary-nav').getByRole('link', { name: 'My plan' }).click();
    await expect(page).toHaveTitle('Plan · Warsaw guide · Travel Otter');
    await expect(page.locator('#main-content')).toBeFocused();

    await page.locator('.primary-nav').getByRole('link', { name: 'Explore' }).click();
    await expect(page).toHaveTitle('Explore · Warsaw guide · Travel Otter');
    await expect(page.locator('#main-content')).toBeFocused();

    // An open place detail is reflected in the title and restored on close.
    await card(page, 'Royal Castle').locator('.place-card__title-btn').click();
    const detailDialog = page.getByRole('dialog', { name: 'Royal Castle' });
    await expect(detailDialog).toBeVisible();
    await expect(page).toHaveTitle('Royal Castle · Warsaw guide · Travel Otter');
    await detailDialog.getByRole('button', { name: 'Close place details' }).click();
    await expect(detailDialog).toBeHidden();
    await expect(page).toHaveTitle('Explore · Warsaw guide · Travel Otter');

    await page.locator('.primary-nav').getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page).toHaveTitle('Map · Warsaw guide · Travel Otter');
    await expect(page.locator('#main-content')).toBeFocused();
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
});

test('map: reduced-motion preference keeps selection and fit controls instant', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/warsaw/map');
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect(page.locator('.map-list-item')).toHaveCount(40);

    // Sample Leaflet's animated tile transforms across frames to prove the view
    // lands in one step rather than starting a fly/zoom animation.
    const clickAndWatchTileTransforms = (querySelector: string, labelText?: string) =>
        page.evaluate(
            async ({ selector, text }) => {
                const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
                const target = text ? candidates.find(element => element.textContent?.includes(text)) : candidates[0];
                if (!target) throw new Error(`Missing map control: ${selector}${text ? ` (${text})` : ''}`);
                const signature = () =>
                    Array.from(document.querySelectorAll<HTMLElement>('.leaflet-tile-container'))
                        .map(container => container.style.transform)
                        .join(';');
                target.click();
                await new Promise(resolve => requestAnimationFrame(resolve));
                const settled = signature();
                await new Promise(resolve => setTimeout(resolve, 150));
                return { settled, later: signature() };
            },
            { selector: querySelector, text: labelText }
        );

    const selectionMotion = await clickAndWatchTileTransforms('.map-list-item', 'Royal Castle');
    expect(selectionMotion.later, 'selecting a place should not animate the map').toBe(selectionMotion.settled);
    await expect(page.locator('.map-selected__title')).toHaveText('Royal Castle');
    await expect(page.locator('.map-pin.is-selected')).toHaveCount(1);

    const fitMotion = await clickAndWatchTileTransforms('button[aria-label="Fit all visible places on the map"]');
    expect(fitMotion.later, 'fitting places should not animate the map').toBe(fitMotion.settled);
    await expect(page.locator('.map-pin.is-selected')).toHaveCount(1);

    const resetMotion = await clickAndWatchTileTransforms(
        'button[aria-label="Reset map view to show all places and clear selection"]'
    );
    expect(resetMotion.later, 'resetting the map should not animate the map').toBe(resetMotion.settled);
    await expect(page.locator('.map-selected')).toHaveCount(0);
});

test('events: Gurudev’s 6 Jan masterclass has location, schedule and can be planned', async ({ page }) => {
    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await page.goto('/');

    // Search finds the event by its popular name.
    await page.getByLabel('Search places').fill('gurudev');
    await expect(page.locator('.place-card')).toHaveCount(1);
    const eventCard = page
        .locator('.place-card')
        .filter({ has: page.getByRole('heading', { name: /Gurudev’s Masterclass/ }) });
    await expect(eventCard).toBeVisible();
    await expect(eventCard.locator('.badge--category')).toHaveText('Events');
    await expect(eventCard).toContainText('Ticketed · from €350');
    await expect(eventCard).toContainText('Sheraton Grand Warsaw');
    await expect(eventCard).toContainText('Wed 6 Jan 2027');
    await expect(eventCard).toContainText('11:00–13:00 Session 1 with Gurudev');
    await expect(eventCard).toContainText('16:00–18:00 Session 2 with Gurudev');
    await expect(eventCard).toContainText('19:00–21:00 Satsang with Gurudev');

    // Events category filter.
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.locator('.place-card')).toHaveCount(40);
    await page
        .locator('.filter-chips')
        .getByRole('button', { name: /^Events/ })
        .click();
    await expect(page.locator('.place-card')).toHaveCount(4);

    // Detail dialog: venue, full schedule, price tiers and official link.
    await eventCard.locator('.place-card__title-btn').click();
    const detailDialog = page.getByRole('dialog', {
        name: 'Gurudev’s Masterclass: The Power of Inner Peace',
    });
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog).toContainText('Wed 6 Jan 2027');
    await expect(detailDialog).toContainText('Session 1 with Gurudev');
    await expect(detailDialog).toContainText('Session 2 with Gurudev');
    await expect(detailDialog).toContainText('Satsang with Gurudev');
    await expect(detailDialog).toContainText('11:00–13:00');
    await expect(detailDialog).toContainText('16:00–18:00');
    await expect(detailDialog).toContainText('19:00–21:00');
    await expect(detailDialog).toContainText('Sheraton Grand Warsaw, Bolesława Prusa 2, 00-493 Warszawa');
    await expect(detailDialog).toContainText('live Polish translation');
    await expect(detailDialog).toContainText('Silver €350');
    await expect(detailDialog).toContainText('One ticket covers the whole day, including the evening Satsang.');
    await expect(detailDialog.locator('a[href="https://masterclass.artofliving.pl/en"]')).toHaveCount(1);

    // Scheduling suggests the fixed 11:00 start and warns about clashes with the starter Day 1.
    await detailDialog.getByRole('button', { name: /Choose day and time for Gurudev/ }).click();
    await expect(detailDialog).toBeVisible();
    const scheduleDialog = page.getByRole('dialog', { name: 'Pick a day & time' });
    await expect(scheduleDialog).toBeVisible();
    await expect(scheduleDialog.getByRole('radio', { name: /Day 1/ })).toBeChecked();
    await expect(scheduleDialog.getByLabel('Start time')).toHaveValue('11:00');
    await expect(scheduleDialog).toContainText('Fixed date: Wed 6 Jan 2027');
    await expect(scheduleDialog.locator('.event-date-note')).toContainText('fixed calendar date');
    await expect(scheduleDialog.locator('.conflict-box')).toContainText('Walkative Free Walking Tour: 09:00–11:30');
    await expect(scheduleDialog.locator('.conflict-box')).toContainText('Royal Castle: 13:30–15:00');
    await scheduleDialog.getByRole('button', { name: 'Save anyway' }).click();
    await expect(scheduleDialog).toBeHidden();
    await expect(detailDialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('added to Day 1 at 11:00');
    await page.locator('.toast').getByRole('button', { name: 'View plan' }).click();

    // The plan shows the event’s fixed date, full time range and price tier.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');
    const eventTimelineCard = page.locator('.day-plan--1 .timeline__card').filter({ hasText: 'Gurudev’s Masterclass' });
    await expect(eventTimelineCard).toContainText('11:00–21:00');
    await expect(eventTimelineCard).toContainText('Fixed date: Wed 6 Jan 2027');
    await expect(eventTimelineCard).toContainText('Ticketed · from €350');
    await expect(page.locator('.timeline__item')).toHaveCount(13);

    // The map lists and selects the event under the Events filter.
    await page.locator('.primary-nav').getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await page
        .locator('.map-toolbar')
        .getByRole('button', { name: /^Events/ })
        .click();
    await expect(page.locator('.map-list-item')).toHaveCount(4);
    const mapEventItem = page.locator('.map-list-item').filter({ hasText: 'Gurudev’s Masterclass' });
    await expect(mapEventItem).toContainText('Wed 6 Jan 2027');
    await mapEventItem.click();
    await expect(page.locator('.map-selected__title')).toContainText('Gurudev’s Masterclass');
    await expect(page.locator('.map-pin.is-selected')).toHaveCount(1);
    await expect(page.locator('.map-selected')).toContainText('Planned for Day 1 at 11:00');
});

test('share: build a compact link, open it read-only, import, undo and resolve conflicts', async ({
    page,
    browser,
}) => {
    await page.goto('/');
    await page.evaluate(
        ({ keys, schedule, tripDates, hotel, flights }) => {
            window.localStorage.setItem(keys.schedule, JSON.stringify(schedule));
            window.localStorage.setItem(keys.tripDates, JSON.stringify(tripDates));
            window.localStorage.setItem(keys.hotel, JSON.stringify(hotel));
            window.localStorage.setItem(keys.flights, JSON.stringify(flights));
        },
        {
            keys: STORAGE,
            schedule: [
                { id: 'seed-kanonia', placeId: 'kanonia', day: 1, time: '09:00' },
                { id: 'seed-castle', placeId: 'royal-castle', day: 1, time: '10:30' },
            ],
            tripDates: { startDate: '2027-04-10', endDate: '2027-04-12' },
            hotel: {
                name: 'Hotel Bristol Warsaw',
                address: 'Krakowskie Przedmieście 42/44, 00-325 Warszawa, Poland',
                lat: 52.2427,
                lng: 21.0157,
            },
            flights: [
                {
                    id: 'seed-flight',
                    direction: 'incoming',
                    flightNumber: 'LO 280',
                    airport: 'WAW',
                    city: 'London Heathrow (LHR)',
                    date: '2027-04-10',
                    departureTime: '08:15',
                    arrivalTime: '11:35',
                },
            ],
        }
    );
    await page.goto('/#/warsaw/plan');
    await page.reload();
    await expect(page.locator('.timeline__item')).toHaveCount(2);

    await page.getByRole('button', { name: 'Share plan' }).click();
    const shareDialog = page.getByRole('dialog', { name: 'Share your plan' });
    await expect(shareDialog).toBeVisible();
    await expect(shareDialog).toContainText('not encrypted');
    const includeHotel = shareDialog.getByRole('checkbox', { name: /Include hotel/ });
    const includeFlights = shareDialog.getByRole('checkbox', { name: /Include flights/ });
    await expect(includeHotel).not.toBeChecked();
    await expect(includeFlights).not.toBeChecked();

    const shareInput = shareDialog.getByLabel('Share link');
    expect(await shareInput.evaluate(element => (element as HTMLInputElement).readOnly)).toBe(true);
    await expect.poll(async () => shareInput.inputValue()).toMatch(/#\/warsaw\/share\/[A-Za-z0-9_-]+$/);
    const planOnlyLink = await shareInput.inputValue();
    await expect(shareDialog.locator('#share-link-hint')).toContainText('Self-contained link');
    await page.waitForTimeout(300);
    await expectNoAccessibilityViolations(page, 'Share dialog');

    await includeHotel.check();
    await includeFlights.check();
    await expect.poll(async () => shareInput.inputValue()).not.toBe(planOnlyLink);
    const sharedLink = await shareInput.inputValue();
    expect(sharedLink.length).toBeGreaterThan(planOnlyLink.length);
    await expect(shareDialog.locator('#share-link-hint')).toContainText('Self-contained link');
    await shareDialog.getByRole('button', { name: 'Done' }).click();
    await expect(shareDialog).toBeHidden();

    const recipientContext = await browser.newContext();
    const recipient = await recipientContext.newPage();
    await recipient.goto(sharedLink);
    await expect(recipient.getByRole('heading', { level: 1 })).toHaveText('Shared trip');
    await expect(recipient.locator('.shared-banner__note')).toContainText(
        'Read-only — nothing is saved on this device yet'
    );
    await expect(recipient.locator('.nav-link.is-active')).toHaveCount(0);
    await expect(recipient.locator('.plan-overview')).toContainText('2');
    await expect(recipient.locator('.timeline__item')).toHaveCount(2);
    await expect(recipient.locator('.timeline__tools')).toHaveCount(0);
    await expect(recipient.getByRole('button', { name: 'Find places to add' })).toHaveCount(0);
    await expect(recipient.locator('.day-empty--readonly')).toHaveCount(2);
    await expect(recipient.locator('.day-empty--readonly').first()).toContainText('Nothing is planned for this day');
    const sharedMeta = recipient.locator('.shared-meta');
    await expect(sharedMeta).toContainText('Sat 10 – Mon 12 Apr 2027');
    await expect(sharedMeta).toContainText('Hotel Bristol Warsaw');
    await expect(sharedMeta).toContainText('LO 280');
    await expect(sharedMeta.getByRole('button')).toHaveCount(0);
    await expect(recipient.locator('.flight-card__tools')).toHaveCount(0);

    const beforeDetail = await recipient.evaluate(() => ({ ...window.localStorage }));
    await recipient.locator('.timeline__title-btn').filter({ hasText: 'Royal Castle' }).click();
    const detailDialog = recipient.getByRole('dialog', { name: 'Royal Castle' });
    await expect(detailDialog).toBeVisible();
    await expect(detailDialog.getByRole('button', { name: /favourites/ })).toHaveCount(0);
    await expect(detailDialog.getByRole('button', { name: 'Add Royal Castle to your plan' })).toHaveCount(0);
    await expect(detailDialog.getByRole('button', { name: 'Show on map' })).toHaveCount(0);
    await detailDialog.getByRole('button', { name: 'Close place details' }).click();
    await expect(detailDialog).toBeHidden();
    expect(await recipient.evaluate(() => ({ ...window.localStorage }))).toEqual(beforeDetail);
    await recipient.waitForTimeout(300);
    await expectNoAccessibilityViolations(recipient, 'Shared trip page');

    await recipient.getByRole('button', { name: 'Import to my trip' }).click();
    await expect(recipient).toHaveURL(/#\/warsaw\/plan$/);
    await expect(recipient.locator('.toast')).toContainText('Imported shared trip (2 stops)');
    await expect(recipient.locator('.timeline__item')).toHaveCount(2);
    expect(await readStorage<Array<{ placeId: string }>>(recipient, STORAGE.schedule)).toHaveLength(2);
    expect(await readStorage(recipient, STORAGE.tripDates)).toEqual({
        startDate: '2027-04-10',
        endDate: '2027-04-12',
    });
    expect(await readStorage(recipient, STORAGE.hotel)).toMatchObject({ name: 'Hotel Bristol Warsaw' });
    expect(await readStorage<unknown[]>(recipient, STORAGE.flights)).toHaveLength(1);

    await recipient.locator('.toast').getByRole('button', { name: 'Undo' }).click();
    await expect(recipient.locator('.timeline__item')).toHaveCount(0);
    expect(await readStorage<unknown[]>(recipient, STORAGE.schedule)).toEqual([]);

    const badPage = await recipientContext.newPage();
    await badPage.goto('/#/warsaw/share/A');
    await expect(badPage.getByRole('heading', { level: 1 })).toHaveText('This shared link can’t be opened');
    await expect(badPage.getByRole('alert')).toContainText('damaged or incomplete');
    await recipientContext.close();

    const conflictContext = await browser.newContext();
    const conflict = await conflictContext.newPage();
    await conflict.goto(sharedLink);
    await conflict.evaluate(key => {
        window.localStorage.setItem(
            key,
            JSON.stringify([{ id: 'local-castle', placeId: 'royal-castle', day: 1, time: '13:30' }])
        );
    }, STORAGE.schedule);
    await conflict.reload();
    await expect(conflict.getByRole('heading', { level: 1 })).toHaveText('Shared trip');
    await conflict.getByRole('button', { name: 'Import to my trip' }).click();
    const importDialog = conflict.getByRole('dialog', { name: 'Import shared trip' });
    await expect(importDialog).toBeVisible();
    await expect(importDialog).toContainText('On this device');
    await expect(importDialog).toContainText('Hotel Bristol Warsaw');
    await conflict.waitForTimeout(300);
    await expectNoAccessibilityViolations(conflict, 'Shared import dialog');
    await importDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(importDialog).toBeHidden();
    expect(await readStorage<Array<{ id: string }>>(conflict, STORAGE.schedule)).toEqual([
        expect.objectContaining({ id: 'local-castle', placeId: 'royal-castle', day: 1, time: '13:30' }),
    ]);

    await conflict.getByRole('button', { name: 'Import to my trip' }).click();
    await conflict.getByRole('button', { name: 'Add missing stops' }).click();
    await expect(conflict).toHaveURL(/#\/warsaw\/plan$/);
    await expect(conflict.locator('.toast')).toContainText('Added 1 missing stop from the shared trip');
    await expect(conflict.locator('.timeline__item')).toHaveCount(2);
    await expect(conflict.locator('.day-plan--1 .timeline__card').filter({ hasText: 'Royal Castle' })).toContainText(
        '13:30'
    );
    await expect(conflict.locator('.day-plan--1 .timeline__title-btn').filter({ hasText: 'Kanonia' })).toBeVisible();
    const mergedSchedule = await readStorage<Array<{ id: string; placeId: string; time: string }>>(
        conflict,
        STORAGE.schedule
    );
    expect(mergedSchedule).toEqual(
        expect.arrayContaining([
            expect.objectContaining({ id: 'local-castle', placeId: 'royal-castle', time: '13:30' }),
            expect.objectContaining({ placeId: 'kanonia', time: '09:00' }),
        ])
    );
    expect(await readStorage(conflict, STORAGE.tripDates)).toEqual({
        startDate: '2027-04-10',
        endDate: '2027-04-12',
    });
    expect(await readStorage(conflict, STORAGE.hotel)).toMatchObject({ name: 'Hotel Bristol Warsaw' });
    expect(await readStorage<unknown[]>(conflict, STORAGE.flights)).toHaveLength(1);
    await conflictContext.close();
});

test('accessibility: no automated WCAG A/AA violations on tabs or dialogs', async ({ page }) => {
    test.setTimeout(90_000);
    const audit = (label: string) => expectNoAccessibilityViolations(page, label);

    await page.goto('/');
    await page.waitForTimeout(700);
    await audit('Explore');

    await page.getByRole('button', { name: 'Exchange rate details' }).click();
    await expect(page.getByRole('region', { name: 'EUR conversion rate' })).toBeVisible();
    await audit('Currency popover');
    await page.keyboard.press('Escape');

    await page.goto('/#/warsaw/trip');
    await page.waitForTimeout(500);
    await audit('Trip');

    await page.goto('/#/warsaw/plan');
    await page.waitForTimeout(500);
    await audit('Plan');

    await page.goto('/#/warsaw/essentials');
    await page.waitForTimeout(500);
    await audit('Essentials');

    await page.goto('/#/warsaw/map');
    await page.waitForSelector('.leaflet-container');
    await page.waitForTimeout(1600);
    await page.locator('.map-layout').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await audit('Map');

    // Hotel dialog (opened from the Trip tab).
    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Add hotel' }).click();
    await page.waitForTimeout(350);
    await audit('Hotel dialog');
    await page
        .getByRole('dialog', { name: 'Pin your hotel' })
        .getByRole('button', { name: 'Close hotel dialog' })
        .click();

    // Map hotel pick confirmation panel.
    await page.locator('.trip-panel .hotel-card').getByRole('button', { name: 'Add hotel' }).click();
    await page.getByRole('dialog', { name: 'Pin your hotel' }).getByRole('button', { name: 'Pick on map' }).click();
    await page.waitForSelector('.map-pick-panel');
    await page.waitForTimeout(400);
    await audit('Map hotel pick');
    await page.locator('.map-pick-panel').getByRole('button', { name: 'Cancel' }).click();
    await page.locator('.primary-nav').getByRole('link', { name: 'Trip', exact: true }).click();

    // Flight dialog.
    await page.getByRole('button', { name: 'Add incoming' }).click();
    await page.waitForTimeout(350);
    await audit('Flight dialog');
    await page
        .getByRole('dialog', { name: 'Add incoming flight' })
        .getByRole('button', { name: 'Close flight dialog' })
        .click();

    // Schedule dialog.
    await page.goto('/#/warsaw/explore');
    await card(page, 'Barbican & City Walls')
        .getByRole('button', { name: 'Choose day and time for Barbican & City Walls' })
        .click();
    await page.waitForTimeout(350);
    await audit('Schedule dialog');
    await page.getByRole('dialog').getByRole('button', { name: 'Close schedule dialog' }).click();

    // Place detail dialog.
    await card(page, 'Royal Castle').locator('.place-card__title-btn').click();
    await page.waitForTimeout(350);
    await audit('Place detail dialog');
});

test('install prompt: offers app install, handles acceptance and remembers dismissal', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    await expect(page.locator('.install-card')).toHaveCount(0);
    await emitInstallPrompt(page);

    const installCard = page.locator('.install-card');
    await expect(installCard).toContainText('Install Travel Otter');
    await installCard.getByRole('button', { name: 'Install app' }).click();
    await expect
        .poll(async () =>
            page.evaluate(() => (window as Window & { __installPromptCalls?: number }).__installPromptCalls)
        )
        .toBe(1);
    await expect(installCard).toHaveCount(0);
    await emitInstallPrompt(page);
    await expect(installCard).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    await emitInstallPrompt(page);
    await expect(installCard).toContainText('Install Travel Otter');
    await installCard.getByRole('button', { name: 'Dismiss install prompt' }).click();
    await expect(installCard).toHaveCount(0);
    expect(await readStorage<boolean>(page, STORAGE.installDismissed)).toBe(true);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    await emitInstallPrompt(page);
    await expect(page.locator('.install-card')).toHaveCount(0);
});

test('install prompt: shows Add to Home Screen hint on iOS', async ({ browser }) => {
    const context = await browser.newContext({
        userAgent: devices['iPhone 13'].userAgent,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');

    const installCard = page.locator('.install-card');
    await expect(installCard).toContainText('Add to Home Screen');
    await expect(installCard.getByRole('button', { name: 'Install app' })).toHaveCount(0);
    await installCard.getByRole('button', { name: 'Dismiss install prompt' }).click();
    await expect(installCard).toHaveCount(0);
    await context.close();
});

test.describe('PWA', () => {
    test.use({ serviceWorkers: 'allow' });

    test('installable manifest, icons, service worker and offline reload', async ({ page, context, request }) => {
        await page.goto('/');
        await page.evaluate(async () => {
            await navigator.serviceWorker.ready;
        });
        if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
            await page.reload({ waitUntil: 'domcontentloaded' });
        }
        await expect
            .poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
                timeout: 10_000,
            })
            .toBe(true);

        // The release version is injected from package.json and shown in the footer.
        await expect(page.locator('.site-footer__meta')).toContainText(/App v\d+\.\d+\.\d+/);

        // Manifest and its assets are reachable and well-formed.
        await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
        const manifestResponse = await request.get('/manifest.webmanifest');
        expect(manifestResponse.ok()).toBe(true);
        const manifest = (await manifestResponse.json()) as {
            name: string;
            display: string;
            start_url: string;
            icons: Array<{ src: string; sizes: string }>;
            screenshots?: Array<{ src: string; form_factor?: string }>;
        };
        expect(manifest.name).toContain('Travel Otter');
        expect(manifest.display).toBe('standalone');
        expect(manifest.start_url).toBe('/');
        expect(manifest.icons.map(icon => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
        for (const asset of [...manifest.icons, ...(manifest.screenshots ?? [])]) {
            const assetResponse = await request.get(`/${asset.src}`);
            expect(assetResponse.status(), asset.src).toBe(200);
        }
        expect(manifest.screenshots?.map(shot => shot.form_factor)).toEqual(['wide', 'narrow']);
        await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#a33f28');

        // Populate the recommended plan before going offline, then save a favourite.
        await addRecommendedPlan(page);
        await expect.poll(async () => (await readStorage<unknown[]>(page, STORAGE.schedule))?.length ?? 0).toBe(12);
        await page.getByRole('button', { name: 'Save Royal Castle to favourites' }).click();
        await context.setOffline(true);
        await page.reload({ waitUntil: 'domcontentloaded' });

        await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
        await expect(page.locator('.status-chip--offline')).toContainText('Offline');
        await expect(page.locator('.place-card')).toHaveCount(40);
        await expect(page.getByRole('button', { name: 'Remove Royal Castle from favourites' })).toHaveAttribute(
            'aria-pressed',
            'true'
        );

        // Client-side navigation to the plan works offline, including a deep-link reload.
        await page.locator('.primary-nav').getByRole('link', { name: 'My plan' }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');
        await expect(page.locator('.timeline__item')).toHaveCount(12);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your days, your way');
        await expect(page.locator('.plan-overview .stat-card').first()).toContainText('12');

        const cacheNames = await page.evaluate(() => caches.keys());
        expect(cacheNames.some(name => name.includes('workbox-precache'))).toBe(true);

        await context.setOffline(false);
    });
});

test('mobile: primary touch targets are at least 44px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');

    const expectTarget = async (selector: string) => {
        const target = page.locator(selector).first();
        await expect(target, `${selector} exists`).toBeVisible();
        await expect
            .poll(
                async () => {
                    const box = await target.boundingBox();
                    return box ? Math.min(box.width, box.height) : 0;
                },
                { message: `${selector} should be at least 44px wide and tall` }
            )
            .toBeGreaterThanOrEqual(44);
    };

    for (const selector of [
        '.currency-toggle__option',
        '.currency-info-btn',
        '.chip',
        '.place-card .heart-btn',
        '.mobile-nav__link',
        '.footer-link',
    ]) {
        await expectTarget(selector);
    }

    await page.getByLabel('Search places').fill('paczki');
    await expectTarget('.search-field__clear');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await page.getByRole('button', { name: 'Save Royal Castle to favourites' }).click();
    const toastClose = page.locator('.toast__close');
    await expect(toastClose).toBeVisible();
    const toastCloseBox = await toastClose.boundingBox();
    expect(toastCloseBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(toastCloseBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    const toastTextBox = await page.locator('.toast__text').boundingBox();
    expect(toastTextBox).not.toBeNull();
    if (toastTextBox && toastCloseBox) {
        expect(toastTextBox.x + toastTextBox.width, 'toast text stays clear of close button').toBeLessThanOrEqual(
            toastCloseBox.x
        );
    }

    await page.goto('/#/warsaw/plan');
    await addRecommendedPlan(page);
    await expectTarget('.icon-btn--sm');

    await page.goto('/#/warsaw/essentials');
    await expectTarget('.chip--toc');

    await page.goto('/#/warsaw/trip');
    await page.locator('.trip-panel').first().getByRole('button', { name: 'Add hotel' }).click();
    const hotelDialog = page.getByRole('dialog', { name: 'Pin your hotel' });
    await expect(hotelDialog).toBeVisible();
    await expectTarget('.modal .icon-btn');
    await expectTarget('.modal .chip--tiny');

    await page.goto('/#/warsaw/map');
    await expect(page.locator('.map-shell .leaflet-container')).toBeVisible();
    await expect.poll(async () => page.locator('.map-marker').count()).toBeGreaterThan(0);
    await page.locator('.map-marker').first().click({ force: true });
    await expect(page.locator('.map-selected')).toBeVisible();
    await expectTarget('.map-selected .heart-btn');

    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    const desktopSizes = await page.evaluate(() => {
        const selectors = [
            '.currency-toggle__option',
            '.currency-info-btn',
            '.chip',
            '.place-card .heart-btn',
            '.footer-link',
        ];
        return selectors.map(selector => {
            const element = document.querySelector(selector);
            return { selector, height: element?.getBoundingClientRect().height ?? 0 };
        });
    });
    for (const size of desktopSizes) {
        expect(size.height, `${size.selector} exists on desktop`).toBeGreaterThan(0);
        expect(size.height, `${size.selector} keeps desktop sizing`).toBeLessThan(44);
    }

    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/#/warsaw/explore');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Warsaw, up close');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
});

test('responsive: offline header fits at narrow widths', async ({ browser }) => {
    for (const width of [320, 421, 440, 460, 480, 500, 520, 521]) {
        const context = await browser.newContext({ viewport: { width, height: 800 } });
        const page = await context.newPage();
        await page.goto('/', { waitUntil: 'networkidle' });
        await expect(page.locator('main')).toBeVisible();
        await context.setOffline(true);
        await expect(page.locator('.status-chip--offline')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `offline header overflows by ${overflow}px at ${width}px`).toBeLessThanOrEqual(1);
        await context.close();
    }
});

async function expectRoutesFitWidth(page: Page, width: number): Promise<void> {
    const routes = ['', '#/warsaw/trip', '#/warsaw/plan', '#/warsaw/essentials', '#/warsaw/map'];
    for (const hash of routes) {
        await page.goto(`/${hash}`, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main')).toBeVisible();
        if (hash === '#/warsaw/map') {
            await page.waitForSelector('.leaflet-container');
            await page.waitForTimeout(500);
        }
        const overflow = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
        }));
        expect(
            overflow.scrollWidth,
            `${hash || '#/warsaw/explore'} overflows by ${overflow.scrollWidth - overflow.innerWidth}px at ${width}px`
        ).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }
}

test('responsive: no horizontal overflow at 320, 768, 1024 and 1440 px', async ({ browser }) => {
    test.setTimeout(90_000);

    for (const width of [320, 768, 1024, 1440]) {
        const context = await browser.newContext({ viewport: { width, height: 900 } });
        const page = await context.newPage();

        await expectRoutesFitWidth(page, width);

        await page.goto('/');
        if (width < 900) {
            await expect(page.locator('.mobile-nav')).toBeVisible();
            await expect(page.locator('.mobile-nav__link')).toHaveCount(5);
            await expect(page.locator('.primary-nav')).toBeHidden();
            await expect(page.locator('.brand__name')).toBeVisible();
            const stampLines = await page.locator('.hero__stamp strong').evaluate(el => {
                const range = document.createRange();
                range.selectNodeContents(el);
                return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
            });
            expect(stampLines, `city stamp wraps at ${width}px`).toBe(1);

            if (width === 320) {
                // The compact offline chip must still fit beside the brand at 320 px.
                await context.setOffline(true);
                await expect(page.locator('.status-chip--offline')).toBeVisible();
                const offlineOverflow = await page.evaluate(
                    () => document.documentElement.scrollWidth - window.innerWidth
                );
                expect(offlineOverflow, 'offline header overflows at 320px').toBeLessThanOrEqual(1);
                await context.setOffline(false);
            }
        } else {
            await expect(page.locator('.primary-nav')).toBeVisible();
            await expect(page.locator('.mobile-nav')).toBeHidden();
        }
        await context.close();
    }
});
