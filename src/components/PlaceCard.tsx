import { CalendarCheck, CalendarDays, CalendarPlus, Clock, Heart, MapPin, Navigation, Pencil } from 'lucide-react';
import type { CSSProperties } from 'react';

import { CATEGORY_META } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayReference } from '../lib/dates';
import { formatDuration } from '../lib/format';
import { distanceFromHotel } from '../lib/itinerary';
import type { Currency, ExchangeRate, Hotel, Place, ScheduleEntry, TripDates } from '../types';

interface PlaceCardProps {
    place: Place;
    isFavourite: boolean;
    scheduleEntry?: ScheduleEntry;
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
}: PlaceCardProps) {
    const meta = CATEGORY_META[place.category];
    const Icon = meta.icon;
    const fromHotel = distanceFromHotel(hotel, place);

    const style = {
        '--cat-color': meta.color,
        '--cat-soft': meta.soft,
        '--cat-ink': meta.ink,
    } as CSSProperties;

    return (
        <article className={`place-card${isFavourite ? ' is-favourite' : ''}`} style={style}>
            <button
                type="button"
                className={`icon-btn heart-btn${isFavourite ? ' is-active' : ''}`}
                aria-pressed={isFavourite}
                aria-label={isFavourite ? `Remove ${place.name} from favourites` : `Save ${place.name} to favourites`}
                onClick={() => onToggleFavourite(place.id)}
            >
                <Heart size={19} fill={isFavourite ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>

            <div className="place-card__top">
                <span className="badge badge--category">
                    <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
                    {meta.label}
                </span>
                <span className={`cost-badge cost-badge--${place.costKind}`}>
                    {convertMoneyText(place.costLabel, currency, exchangeRate)}
                </span>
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
                {place.eventDate ? (
                    <span className="meta-item meta-item--event">
                        <CalendarDays size={14} aria-hidden="true" />
                        {place.eventDate}
                    </span>
                ) : (
                    <span className="meta-item">
                        <Clock size={14} aria-hidden="true" />
                        {formatDuration(place.durationMin)}
                    </span>
                )}
                {fromHotel ? (
                    <span className="meta-item meta-item--hotel">
                        <Navigation size={13} aria-hidden="true" />
                        {fromHotel.walkable
                            ? `${fromHotel.minutes} min walk from hotel`
                            : `${fromHotel.km.toFixed(1)} km from hotel`}
                    </span>
                ) : null}
            </div>

            <div className="place-card__footer">
                {scheduleEntry ? (
                    <button
                        type="button"
                        className="btn btn--plan btn--sm is-scheduled"
                        onClick={() => onSchedule(place.id)}
                        aria-label={`Edit schedule for ${place.name} — ${formatDayReference(scheduleEntry.day, tripDates)} at ${scheduleEntry.time}`}
                    >
                        <CalendarCheck size={16} aria-hidden="true" />
                        <span>
                            {formatDayReference(scheduleEntry.day, tripDates)} · {scheduleEntry.time}
                        </span>
                        <Pencil size={12} aria-hidden="true" />
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            className="btn btn--plan btn--sm"
                            onClick={() => onQuickAdd(place.id)}
                            aria-label={`Add ${place.name} to your plan`}
                        >
                            <CalendarPlus size={16} aria-hidden="true" />
                            <span>Add to plan</span>
                        </button>
                        <button
                            type="button"
                            className="text-link"
                            onClick={() => onSchedule(place.id)}
                            aria-label={`Choose day and time for ${place.name}`}
                        >
                            <CalendarDays size={15} aria-hidden="true" />
                            Choose day &amp; time
                        </button>
                    </>
                )}
            </div>
        </article>
    );
}
