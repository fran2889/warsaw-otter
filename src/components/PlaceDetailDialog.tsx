import {
    ArrowUpRight,
    CalendarCheck,
    CalendarDays,
    CalendarPlus,
    Clock,
    ExternalLink,
    Heart,
    Lightbulb,
    MapPin,
    Navigation,
    Ticket,
    X,
} from 'lucide-react';
import type { CSSProperties } from 'react';

import { CATEGORY_META } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayReference } from '../lib/dates';
import { formatDuration } from '../lib/format';
import { distanceFromHotel } from '../lib/itinerary';
import { detectMapPlatform, getPlaceMapLink } from '../lib/maps';
import type { Currency, ExchangeRate, Hotel, Place, ScheduleEntry, TripDates } from '../types';
import { Modal } from './Modal';

interface PlaceDetailDialogProps {
    place: Place;
    isFavourite: boolean;
    scheduleEntry: ScheduleEntry | null;
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onClose: () => void;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onShowOnMap: (placeId: string) => void;
}

export function PlaceDetailDialog({
    place,
    isFavourite,
    scheduleEntry,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    onClose,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onShowOnMap,
}: PlaceDetailDialogProps) {
    const meta = CATEGORY_META[place.category];
    const Icon = meta.icon;
    const fromHotel = distanceFromHotel(hotel, place);
    const style = {
        '--cat-color': meta.color,
        '--cat-soft': meta.soft,
        '--cat-ink': meta.ink,
    } as CSSProperties;
    const mapLink = getPlaceMapLink(place, detectMapPlatform());

    return (
        <Modal open onClose={onClose} labelledBy="place-detail-title" size="wide">
            <div className="detail-topbar" style={style}>
                <div className="detail-topbar__badges">
                    <span className="badge badge--category">
                        <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
                        {meta.label}
                    </span>
                    <span className={`cost-badge cost-badge--${place.costKind}`}>
                        {convertMoneyText(place.costLabel, currency, exchangeRate)}
                    </span>
                </div>
                <div className="detail-topbar__actions">
                    <button
                        type="button"
                        className={`icon-btn heart-btn${isFavourite ? ' is-active' : ''}`}
                        aria-pressed={isFavourite}
                        aria-label={
                            isFavourite ? `Remove ${place.name} from favourites` : `Save ${place.name} to favourites`
                        }
                        onClick={() => onToggleFavourite(place.id)}
                    >
                        <Heart size={19} fill={isFavourite ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                    <button type="button" className="icon-btn" onClick={onClose} aria-label="Close place details">
                        <X size={19} aria-hidden="true" />
                    </button>
                </div>
            </div>

            <h2 id="place-detail-title" className="modal__title modal__title--place">
                {place.name}
            </h2>
            <p className="modal__lede">{place.summary}</p>

            <div className="detail-meta-row">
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
                            ? `${fromHotel.minutes} min walk from your hotel (${fromHotel.km.toFixed(1)} km)`
                            : `${fromHotel.km.toFixed(1)} km from your hotel`}
                    </span>
                ) : null}
            </div>

            {place.eventSchedule ? (
                <section className="detail-section event-detail" aria-labelledby="detail-schedule-heading">
                    <h3 id="detail-schedule-heading">Schedule</h3>
                    <ol className="event-schedule">
                        {place.eventSchedule.map(slot => (
                            <li key={slot.time}>
                                <span className="event-schedule__time">{slot.time}</span>
                                <span>{slot.label}</span>
                            </li>
                        ))}
                    </ol>
                    {place.eventNote ? <p className="event-detail__note">{place.eventNote}</p> : null}
                </section>
            ) : null}

            <section className="detail-section" aria-labelledby="detail-why-heading">
                <h3 id="detail-why-heading">Why it’s worth it</h3>
                <p>{place.why}</p>
            </section>

            <div className="tip-box">
                <Lightbulb size={18} aria-hidden="true" />
                <div>
                    <strong>{place.category === 'events' ? 'Event tip' : 'Local tip'}</strong>
                    <p>{convertMoneyText(place.tip, currency, exchangeRate)}</p>
                </div>
            </div>

            <section className="detail-section" aria-labelledby="detail-practical-heading">
                <h3 id="detail-practical-heading">Good to know</h3>
                <dl className="detail-facts">
                    <div className="detail-fact">
                        <dt>
                            <Ticket size={15} aria-hidden="true" />
                            Cost
                        </dt>
                        <dd>{convertMoneyText(place.priceNote, currency, exchangeRate)}</dd>
                    </div>
                    <div className="detail-fact">
                        <dt>
                            <Clock size={15} aria-hidden="true" />
                            Hours
                        </dt>
                        <dd>{place.hours}</dd>
                    </div>
                    <div className="detail-fact">
                        <dt>
                            <MapPin size={15} aria-hidden="true" />
                            Address
                        </dt>
                        <dd>
                            {place.address}
                            <div className="detail-fact__links">
                                <a
                                    className="text-link text-link--small"
                                    href={mapLink.url}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                >
                                    {mapLink.label}
                                    <ExternalLink size={13} aria-hidden="true" />
                                </a>
                            </div>
                        </dd>
                    </div>
                    {place.website ? (
                        <div className="detail-fact">
                            <dt>
                                <ExternalLink size={15} aria-hidden="true" />
                                Official info
                            </dt>
                            <dd>
                                <a
                                    className="text-link"
                                    href={place.website.url}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                >
                                    {place.website.label}
                                    <ArrowUpRight size={14} aria-hidden="true" />
                                </a>
                                <span className="detail-fact__note">
                                    Prices and hours can change — check before you go.
                                </span>
                            </dd>
                        </div>
                    ) : null}
                </dl>
            </section>

            <div className="detail-actions">
                <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => (scheduleEntry ? onSchedule(place.id) : onQuickAdd(place.id))}
                    aria-label={scheduleEntry ? undefined : `Add ${place.name} to your plan`}
                >
                    {scheduleEntry ? (
                        <CalendarCheck size={17} aria-hidden="true" />
                    ) : (
                        <CalendarPlus size={17} aria-hidden="true" />
                    )}
                    {scheduleEntry
                        ? `Edit schedule · ${formatDayReference(scheduleEntry.day, tripDates)}, ${scheduleEntry.time}`
                        : 'Add to plan'}
                </button>
                {scheduleEntry ? null : (
                    <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => onSchedule(place.id)}
                        aria-label={`Choose day and time for ${place.name}`}
                    >
                        <CalendarDays size={16} aria-hidden="true" />
                        Choose day &amp; time
                    </button>
                )}
                <button type="button" className="btn btn--ghost" onClick={() => onShowOnMap(place.id)}>
                    <MapPin size={16} aria-hidden="true" />
                    Show on map
                </button>
            </div>
        </Modal>
    );
}
