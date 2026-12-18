import { AlertTriangle, CalendarCheck, CalendarDays, Clock, MapPin, Trash2, X } from 'lucide-react';
import { type CSSProperties, type FormEvent, useState } from 'react';

import { DAY_META, PLACES_BY_ID } from '../data/places';
import { CATEGORY_META } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDuration } from '../lib/format';
import { findConflicts, formatTimeRange, getSuggestedTime, isValidTime } from '../lib/schedule';
import type { Currency, DayId, ExchangeRate, Place, ScheduleEntry } from '../types';
import { Modal } from './Modal';

interface ScheduleDialogProps {
    place: Place;
    existingEntry: ScheduleEntry | null;
    allEntries: ScheduleEntry[];
    currency: Currency;
    exchangeRate: ExchangeRate;
    onClose: () => void;
    onSave: (day: DayId, time: string) => void;
    onRemove: () => void;
}

function pickInitialDay(allEntries: ScheduleEntry[]): DayId {
    const day1Count = allEntries.filter(entry => entry.day === 1).length;
    const day2Count = allEntries.filter(entry => entry.day === 2).length;
    return day2Count < day1Count ? 2 : 1;
}

export function ScheduleDialog({
    place,
    existingEntry,
    allEntries,
    currency,
    exchangeRate,
    onClose,
    onSave,
    onRemove,
}: ScheduleDialogProps) {
    const [day, setDay] = useState<DayId>(() => existingEntry?.day ?? pickInitialDay(allEntries));
    const [time, setTime] = useState<string>(() => {
        const initialDay = existingEntry?.day ?? pickInitialDay(allEntries);
        return (
            existingEntry?.time ??
            place.suggestedTime ??
            getSuggestedTime(allEntries, initialDay, PLACES_BY_ID, existingEntry?.id)
        );
    });

    const meta = CATEGORY_META[place.category];
    const Icon = meta.icon;
    const valid = isValidTime(time);
    const conflicts = valid
        ? findConflicts(allEntries, {
              id: existingEntry?.id,
              placeId: place.id,
              day,
              time,
          })
        : [];

    const counts: Record<DayId, number> = {
        1: allEntries.filter(entry => entry.day === 1).length,
        2: allEntries.filter(entry => entry.day === 2).length,
    };

    const categoryStyle = {
        '--cat-color': meta.color,
        '--cat-soft': meta.soft,
        '--cat-ink': meta.ink,
    } as CSSProperties;

    const previewEntry: ScheduleEntry = {
        id: existingEntry?.id ?? 'preview',
        placeId: place.id,
        day,
        time: valid ? time : '09:00',
    };
    const range = formatTimeRange(previewEntry, place);

    const handleDayChange = (nextDay: DayId) => {
        setDay(nextDay);
        setTime(place.suggestedTime ?? getSuggestedTime(allEntries, nextDay, PLACES_BY_ID, existingEntry?.id));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!valid) return;
        onSave(day, time);
    };

    return (
        <Modal open onClose={onClose} labelledBy="schedule-dialog-title">
            <div className="modal__head">
                <div>
                    <p className="eyebrow">{existingEntry ? 'Edit scheduled stop' : 'Add to your plan'}</p>
                    <h2 id="schedule-dialog-title" className="modal__title">
                        {existingEntry ? 'Move this stop' : 'Pick a day & time'}
                    </h2>
                </div>
                <button type="button" className="icon-btn" onClick={onClose} aria-label="Close schedule dialog">
                    <X size={19} aria-hidden="true" />
                </button>
            </div>

            <div className="schedule-place" style={categoryStyle}>
                <span className="badge badge--category">
                    <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
                    {meta.label}
                </span>
                <h3>{place.name}</h3>
                <p className="schedule-place__meta">
                    <span>
                        <MapPin size={14} aria-hidden="true" />
                        {place.area}
                    </span>
                    {place.eventDate ? (
                        <span>
                            <CalendarDays size={14} aria-hidden="true" />
                            {place.eventDate}
                        </span>
                    ) : (
                        <span>
                            <Clock size={14} aria-hidden="true" />
                            {formatDuration(place.durationMin)}
                        </span>
                    )}
                    <span>{convertMoneyText(place.costLabel, currency, exchangeRate)}</span>
                </p>
            </div>

            <form onSubmit={handleSubmit} noValidate>
                <fieldset className="field-group">
                    <legend className="field-label">Which day?</legend>
                    <div className="segmented">
                        {([1, 2] as DayId[]).map(option => (
                            <label key={option} className="segmented__option">
                                <input
                                    type="radio"
                                    name="schedule-day"
                                    value={option}
                                    checked={day === option}
                                    onChange={() => handleDayChange(option)}
                                />
                                <span className="segmented__box">
                                    <strong>{DAY_META[option].label}</strong>
                                    <small>
                                        {DAY_META[option].title} · {counts[option]}{' '}
                                        {counts[option] === 1 ? 'stop' : 'stops'}
                                    </small>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <div className="field-group">
                    <label htmlFor="schedule-time" className="field-label">
                        Start time
                    </label>
                    <input
                        id="schedule-time"
                        className="text-input text-input--time"
                        type="time"
                        step={300}
                        value={time}
                        onChange={event => setTime(event.target.value)}
                        aria-describedby="schedule-time-hint"
                        required
                    />
                    <p id="schedule-time-hint" className="form-hint">
                        {valid
                            ? `Runs about ${formatDuration(place.durationMin)}: ${range}.`
                            : 'Enter a start time in 24-hour format to continue.'}
                    </p>
                    {place.eventDate ? (
                        <p className="form-hint form-hint--event">
                            Fixed date: {place.eventDate} · timetable{' '}
                            {place.eventSchedule?.map(slot => slot.time).join(', ')}
                        </p>
                    ) : null}
                </div>

                {conflicts.length > 0 ? (
                    <div className="conflict-box" role="status">
                        <AlertTriangle size={18} aria-hidden="true" />
                        <div>
                            <strong>
                                This overlaps with{' '}
                                {conflicts.length === 1 ? 'another stop' : `${conflicts.length} other stops`}.
                            </strong>
                            <ul>
                                {conflicts.map(conflict => {
                                    const conflictPlace = PLACES_BY_ID[conflict.placeId];
                                    return (
                                        <li key={conflict.id}>
                                            {conflictPlace?.name}: {formatTimeRange(conflict, conflictPlace)}
                                        </li>
                                    );
                                })}
                            </ul>
                            <span>You can still save it — or pick a time after the clash.</span>
                        </div>
                    </div>
                ) : null}

                <div className="modal__footer">
                    {existingEntry ? (
                        <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={onRemove}>
                            <Trash2 size={15} aria-hidden="true" />
                            Remove from plan
                        </button>
                    ) : (
                        <span className="modal__footer-spacer" />
                    )}
                    <div className="modal__footer-right">
                        <button type="button" className="btn btn--secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn--primary" disabled={!valid}>
                            <CalendarCheck size={16} aria-hidden="true" />
                            {existingEntry ? 'Save changes' : 'Add to plan'}
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
