/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { BedDouble, MapPin, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';

import type { Hotel } from '../types';

interface HotelCardProps {
    hotel: Hotel | null;
    readOnly?: boolean;
    onOpenDialog: () => void;
    onPickOnMap: () => void;
    onRemove?: (() => void) | undefined;
    onShowOnMap?: (() => void) | undefined;
}

export function HotelCard({
    hotel,
    readOnly = false,
    onOpenDialog,
    onPickOnMap,
    onRemove,
    onShowOnMap,
}: HotelCardProps): ReactNode {
    if (!hotel) {
        if (readOnly) return null;
        return (
            <div className="hotel-card hotel-card--empty">
                <div className="hotel-card__icon hotel-card__icon--soft" aria-hidden="true">
                    <BedDouble size={22} />
                </div>
                <div className="hotel-card__body">
                    <p className="eyebrow">Your base</p>
                    <h3 className="hotel-card__name">Where are you staying?</h3>
                    <p className="hotel-card__text">
                        Add your hotel and every place will show how far it is on foot, plus a door-to-door walking
                        estimate.
                    </p>
                    <div className="hotel-card__actions">
                        <button type="button" className="btn btn--primary btn--sm" onClick={onOpenDialog}>
                            <BedDouble size={15} aria-hidden="true" />
                            Add hotel
                        </button>
                        <button type="button" className="btn btn--secondary btn--sm" onClick={onPickOnMap}>
                            <MapPin size={15} aria-hidden="true" />
                            Pick on map
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="hotel-card">
            <div className="hotel-card__icon" aria-hidden="true">
                <BedDouble size={22} />
            </div>
            <div className="hotel-card__body">
                <p className="eyebrow">Your base</p>
                <h3 className="hotel-card__name">{hotel.name}</h3>
                <p className="hotel-card__address">{hotel.address}</p>
                {readOnly ? null : (
                    <div className="hotel-card__actions">
                        <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenDialog}>
                            <Pencil size={14} aria-hidden="true" />
                            Change hotel
                        </button>
                        {onShowOnMap ? (
                            <button type="button" className="btn btn--ghost btn--sm" onClick={onShowOnMap}>
                                <MapPin size={14} aria-hidden="true" />
                                View on map
                            </button>
                        ) : null}
                        {onRemove ? (
                            <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={onRemove}>
                                <Trash2 size={14} aria-hidden="true" />
                                Remove hotel
                            </button>
                        ) : null}
                    </div>
                )}
            </div>
        </div>
    );
}
