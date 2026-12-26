import type { Currency, ExchangeRate, Place } from '../types';
import { CATEGORY_LABELS } from './categories';
import { convertMoneyText } from './currency';
import { normalizeSearchText } from './format';

/** True when the place matches any searchable field, ignoring Polish diacritics. */
export function matchesPlaceSearch(
    place: Place,
    query: string,
    currency: Currency,
    exchangeRate: ExchangeRate
): boolean {
    const normalizedQuery = normalizeSearchText(query.trim());
    if (!normalizedQuery) return true;
    const haystack = normalizeSearchText(
        [
            place.name,
            place.area,
            place.summary,
            place.why,
            place.tip,
            place.tags.join(' '),
            place.address,
            place.hours,
            CATEGORY_LABELS[place.category],
            place.costLabel,
            convertMoneyText(place.costLabel, currency, exchangeRate),
            place.eventDate ?? '',
            place.eventSchedule?.map(slot => `${slot.time} ${slot.label}`).join(' ') ?? '',
        ].join(' ')
    );
    return haystack.includes(normalizedQuery);
}
