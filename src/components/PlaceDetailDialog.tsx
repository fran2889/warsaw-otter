/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { ArrowUpRight, Clock, ExternalLink, Lightbulb, MapPin, Navigation, Ticket, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { CATEGORY_META, categoryStyle } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { distanceFromHotel, formatHotelDistance } from '../lib/itinerary';
import { detectMapPlatform, getPlaceMapLink } from '../lib/maps';
import type { Currency, ExchangeRate, Hotel, Place, ScheduleEntry, TripDates } from '../types';
import { Modal } from './Modal';
import { CategoryBadge, CostBadge, FavouriteButton, PlaceTimingMeta, PlanActions } from './PlacePrimitives';

interface PlaceDetailDialogProps {
    place: Place;
    isFavourite: boolean;
    scheduleEntry: ScheduleEntry | null;
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    readOnly?: boolean;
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
    readOnly = false,
    onClose,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onShowOnMap,
}: PlaceDetailDialogProps): ReactNode {
    const meta = CATEGORY_META[place.category];
    const fromHotel = distanceFromHotel(hotel, place);
    const mapLink = getPlaceMapLink(place, detectMapPlatform());

    return (
        <Modal open onClose={onClose} labelledBy="place-detail-title" size="wide">
            <div className="detail-topbar" style={categoryStyle(meta)}>
                <div className="detail-topbar__badges">
                    <CategoryBadge meta={meta} />
                    <CostBadge place={place} currency={currency} exchangeRate={exchangeRate} />
                </div>
                <div className="detail-topbar__actions">
                    {readOnly ? null : (
                        <FavouriteButton place={place} isFavourite={isFavourite} onToggle={onToggleFavourite} />
                    )}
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
                <PlaceTimingMeta place={place} className="meta-item" eventClassName="meta-item--event" />
                {fromHotel ? (
                    <span className="meta-item meta-item--hotel">
                        <Navigation size={13} aria-hidden="true" />
                        {formatHotelDistance(fromHotel, { fromLabel: 'your hotel', includeWalkDistance: true })}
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

            {readOnly ? null : (
                <div className="detail-actions">
                    <PlanActions
                        variant="detail"
                        place={place}
                        scheduleEntry={scheduleEntry}
                        tripDates={tripDates}
                        onQuickAdd={onQuickAdd}
                        onSchedule={onSchedule}
                    />
                    <button type="button" className="btn btn--ghost" onClick={() => onShowOnMap(place.id)}>
                        <MapPin size={16} aria-hidden="true" />
                        Show on map
                    </button>
                </div>
            )}
        </Modal>
    );
}
