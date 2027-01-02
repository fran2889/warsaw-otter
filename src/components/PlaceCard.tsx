/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarCheck, Clock, MapPin, Navigation } from 'lucide-react';
import type { ReactNode } from 'react';

import { CATEGORY_META, categoryStyle } from '../lib/categories';
import { distanceFromHotel, formatHotelDistance } from '../lib/itinerary';
import type { Currency, ExchangeRate, Hotel, Place, ScheduleEntry, TripDates } from '../types';
import { CategoryBadge, CostBadge, FavouriteButton, PlaceTimingMeta, PlanActions } from './PlacePrimitives';

interface PlaceCardProps {
    place: Place;
    isFavourite: boolean;
    scheduleEntry?: ScheduleEntry | null | undefined;
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onOpenDetails: (placeId: string) => void;
}

export function PlaceCard({
    place,
    isFavourite,
    scheduleEntry,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onOpenDetails,
}: PlaceCardProps): ReactNode {
    const meta = CATEGORY_META[place.category];
    const fromHotel = distanceFromHotel(hotel, place);

    return (
        <article
            className={`place-card${isFavourite ? ' is-favourite' : ''}${scheduleEntry ? ' is-planned' : ''}`}
            style={categoryStyle(meta)}
        >
            <FavouriteButton place={place} isFavourite={isFavourite} onToggle={onToggleFavourite} />

            <div className="place-card__top">
                <CategoryBadge meta={meta} />
                {scheduleEntry ? (
                    <span className="badge badge--planned">
                        <CalendarCheck size={13} aria-hidden="true" />
                        Planned
                    </span>
                ) : null}
                <CostBadge place={place} currency={currency} exchangeRate={exchangeRate} />
            </div>

            <h3 className="place-card__title">
                <button type="button" className="place-card__title-btn" onClick={() => onOpenDetails(place.id)}>
                    {place.name}
                </button>
            </h3>

            <p className="place-card__summary">{place.summary}</p>

            {place.eventSchedule ? (
                <ul className="event-slots" aria-label={`${place.name} schedule`}>
                    {place.eventSchedule.map(slot => (
                        <li key={slot.time}>
                            <Clock size={13} aria-hidden="true" />
                            <span>
                                <strong>{slot.time}</strong> {slot.label}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : null}

            <div className="place-card__meta">
                <span className="meta-item">
                    <MapPin size={14} aria-hidden="true" />
                    {place.area}
                </span>
                <PlaceTimingMeta place={place} className="meta-item" eventClassName="meta-item--event" />
                {fromHotel ? (
                    <span className="meta-item meta-item--hotel">
                        <Navigation size={13} aria-hidden="true" />
                        {formatHotelDistance(fromHotel, { fromLabel: 'hotel' })}
                    </span>
                ) : null}
            </div>

            <div className="place-card__footer">
                <PlanActions
                    variant="card"
                    place={place}
                    scheduleEntry={scheduleEntry}
                    tripDates={tripDates}
                    onQuickAdd={onQuickAdd}
                    onSchedule={onSchedule}
                />
            </div>
        </article>
    );
}
