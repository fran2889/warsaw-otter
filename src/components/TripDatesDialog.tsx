import { CalendarRange, CalendarX2, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

import { formatTripLength, isValidIsoDate, isValidTripDates, MAX_TRIP_DAYS } from '../lib/dates';
import type { TripDates } from '../types';
import { Modal } from './Modal';

interface TripDatesDialogProps {
    open: boolean;
    tripDates: TripDates | null;
    onClose: () => void;
    onSave: (dates: TripDates) => void;
    onClear: () => void;
}

export function TripDatesDialog({ open, tripDates, onClose, onSave, onClear }: TripDatesDialogProps) {
    const [startDate, setStartDate] = useState(tripDates?.startDate ?? '');
    const [endDate, setEndDate] = useState(tripDates?.endDate ?? '');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setStartDate(tripDates?.startDate ?? '');
        setEndDate(tripDates?.endDate ?? '');
        setError(null);
    }, [open, tripDates]);

    const draft: TripDates | null =
        isValidIsoDate(startDate) && isValidIsoDate(endDate) ? { startDate, endDate } : null;
    const valid = draft !== null && isValidTripDates(draft);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!startDate || !endDate) {
            setError('Choose both your first and last day.');
            return;
        }
        if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
            setError('Enter both dates as real calendar dates.');
            return;
        }
        if (endDate < startDate) {
            setError('The last day can’t be before the first day.');
            return;
        }
        if (draft && !isValidTripDates(draft)) {
            setError(`Keep the trip to ${MAX_TRIP_DAYS} days or fewer.`);
            return;
        }
        if (draft) onSave(draft);
    };

    return (
        <Modal open={open} onClose={onClose} labelledBy="trip-dates-dialog-title">
            <div className="modal__head">
                <div>
                    <p className="eyebrow">Your trip</p>
                    <h2 id="trip-dates-dialog-title" className="modal__title">
                        Trip dates
                    </h2>
                </div>
                <button type="button" className="icon-btn" onClick={onClose} aria-label="Close trip dates dialog">
                    <X size={19} aria-hidden="true" />
                </button>
            </div>

            <p className="modal__lede">
                Set the first and last day of your stay. Every date in between becomes a schedulable day, and the Plan
                warns you about weekday closures and free-entry days.
            </p>

            <form onSubmit={handleSubmit} noValidate>
                <div className="form-grid form-grid--2">
                    <div className="field-group">
                        <label className="field-label" htmlFor="trip-start-date">
                            First day
                        </label>
                        <input
                            id="trip-start-date"
                            className="text-input"
                            type="date"
                            value={startDate}
                            onChange={event => {
                                setStartDate(event.target.value);
                                setError(null);
                            }}
                        />
                    </div>
                    <div className="field-group">
                        <label className="field-label" htmlFor="trip-end-date">
                            Last day
                        </label>
                        <input
                            id="trip-end-date"
                            className="text-input"
                            type="date"
                            value={endDate}
                            onChange={event => {
                                setEndDate(event.target.value);
                                setError(null);
                            }}
                        />
                    </div>
                </div>

                <p className="form-hint">
                    {draft && valid
                        ? `${formatTripLength(draft)} — both dates are included.`
                        : `Both dates are included. Trips can span up to ${MAX_TRIP_DAYS} days.`}
                </p>
                <p className="form-hint">
                    Stops you already planned stay saved; any that fall outside the new range appear under “Outside your
                    trip dates” so you can move or remove them.
                </p>

                {error ? (
                    <p className="form-error" role="alert">
                        {error}
                    </p>
                ) : null}

                <div className="modal__footer">
                    {tripDates ? (
                        <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={onClear}>
                            <CalendarX2 size={15} aria-hidden="true" />
                            Clear dates
                        </button>
                    ) : (
                        <span className="modal__footer-spacer" />
                    )}
                    <div className="modal__footer-right">
                        <button type="button" className="btn btn--secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn--primary">
                            <CalendarRange size={16} aria-hidden="true" />
                            Save dates
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
