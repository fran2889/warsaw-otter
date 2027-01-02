/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarRange, CalendarX2, X } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';

import { addDays, formatTripLength, isValidIsoDate, isValidTripDates, MAX_TRIP_DAYS } from '../lib/dates';
import type { TripDates } from '../types';
import { Modal } from './Modal';

interface TripDatesDialogProps {
    open: boolean;
    tripDates: TripDates | null;
    onClose: () => void;
    onSave: (dates: TripDates) => void;
    onClear: () => void;
}

const DEFAULT_TRIP_NIGHTS = 3;
const QUICK_TRIP_NIGHTS = [2, 3, 5] as const;

function validateDraft(startDate: string, endDate: string): string | null {
    if (!startDate || !endDate) return 'Choose both your first and last day.';
    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return 'Enter both dates as real calendar dates.';
    if (endDate < startDate) return 'The last day can’t be before the first day.';
    if (!isValidTripDates({ startDate, endDate })) return `Keep the trip to ${MAX_TRIP_DAYS} days or fewer.`;
    return null;
}

function shouldShowError(
    liveError: string | null,
    submitted: boolean,
    touchedStart: boolean,
    touchedEnd: boolean
): boolean {
    return liveError !== null && (submitted || touchedStart || touchedEnd);
}

function datesDescriptionIds(showError: boolean): string {
    return showError ? 'trip-dates-error trip-dates-hint' : 'trip-dates-hint';
}

interface QuickDurationPickerProps {
    startDate: string;
    endDate: string;
    onApplyDuration: (nights: number) => void;
}

function QuickDurationPicker({ startDate, endDate, onApplyDuration }: QuickDurationPickerProps): ReactNode {
    if (!isValidIsoDate(startDate)) return null;
    return (
        <div className="quick-durations" role="group" aria-label="Quick trip lengths">
            <span className="quick-durations__label">Quick pick</span>
            {QUICK_TRIP_NIGHTS.map(nights => {
                const active = endDate === addDays(startDate, nights);
                return (
                    <button
                        key={nights}
                        type="button"
                        className={`chip chip--tiny${active ? ' is-active' : ''}`}
                        aria-pressed={active}
                        onClick={() => onApplyDuration(nights)}
                    >
                        {nights} nights
                    </button>
                );
            })}
        </div>
    );
}

export function TripDatesDialog({ open, tripDates, onClose, onSave, onClear }: TripDatesDialogProps): ReactNode {
    const [startDate, setStartDate] = useState(tripDates?.startDate ?? '');
    const [endDate, setEndDate] = useState(tripDates?.endDate ?? '');
    const [touchedStart, setTouchedStart] = useState(false);
    const [touchedEnd, setTouchedEnd] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    useEffect(() => {
        if (!open) return;
        setStartDate(tripDates?.startDate ?? '');
        setEndDate(tripDates?.endDate ?? '');
        setTouchedStart(false);
        setTouchedEnd(false);
        setSubmitted(false);
    }, [open, tripDates]);

    const liveError = validateDraft(startDate, endDate);
    const valid = liveError === null;
    const draft: TripDates | null = valid ? { startDate, endDate } : null;
    const showError = shouldShowError(liveError, submitted, touchedStart, touchedEnd);
    const errorMessage = showError ? liveError : null;
    const describedBy = datesDescriptionIds(showError);

    const handleStartChange = (value: string): void => {
        setStartDate(value);
        setTouchedStart(true);
        if (isValidIsoDate(value) && (!isValidIsoDate(endDate) || endDate < value)) {
            setEndDate(addDays(value, DEFAULT_TRIP_NIGHTS));
        }
    };

    const handleEndChange = (value: string): void => {
        setEndDate(value);
        setTouchedEnd(true);
    };

    const applyDuration = (nights: number): void => {
        if (!isValidIsoDate(startDate)) return;
        setEndDate(addDays(startDate, nights));
        setTouchedEnd(true);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        setSubmitted(true);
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
                            onChange={event => handleStartChange(event.target.value)}
                            aria-invalid={showError}
                            aria-describedby={describedBy}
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
                            onChange={event => handleEndChange(event.target.value)}
                            aria-invalid={showError}
                            aria-describedby={describedBy}
                        />
                    </div>
                </div>

                <QuickDurationPicker startDate={startDate} endDate={endDate} onApplyDuration={applyDuration} />

                <p className="form-hint" id="trip-dates-hint">
                    {draft
                        ? `${formatTripLength(draft)} — both dates are included.`
                        : `Both dates are included. Trips can span up to ${MAX_TRIP_DAYS} days.`}
                </p>
                <p className="form-hint">
                    Stops you already planned stay saved; any that fall outside the new range appear under “Outside your
                    trip dates” so you can move or remove them.
                </p>

                {errorMessage ? (
                    <p className="form-error" id="trip-dates-error" role="alert">
                        {errorMessage}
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
                        <button type="submit" className="btn btn--primary" disabled={!valid}>
                            <CalendarRange size={16} aria-hidden="true" />
                            Save dates
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
