import { AlertTriangle, CalendarCheck, CalendarDays, Clock, MapPin, Trash2, X } from 'lucide-react';
import { type CSSProperties, type FormEvent, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { CATEGORY_META } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayDate, getDayDate, getDayIds } from '../lib/dates';
import { type DateAdviceStatus, getPlaceDateStatus } from '../lib/dateStatus';
import { formatDuration } from '../lib/format';
import {
    entriesForDay,
    findConflicts,
    findNextFreeTime,
    formatTimeRange,
    getSuggestedSlot,
    getSuggestedTime,
    isValidTime,
} from '../lib/schedule';
import type { Currency, DayId, ExchangeRate, Place, ScheduleEntry, TripDates } from '../types';
import { Modal } from './Modal';

interface ScheduleDialogProps {
    place: Place;
    existingEntry: ScheduleEntry | null;
    allEntries: ScheduleEntry[];
    tripDates: TripDates | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onClose: () => void;
    onSave: (day: DayId, time: string) => void;
    onRemove: () => void;
}

function countEntriesByDay(entries: ScheduleEntry[]): Record<number, number> {
    const counts: Record<number, number> = {};
    for (const entry of entries) {
        counts[entry.day] = (counts[entry.day] ?? 0) + 1;
    }
    return counts;
}

function dayAdviceLabel(status: DateAdviceStatus): string | null {
    switch (status) {
        case 'closed':
            return 'Closed';
        case 'good':
            return 'Free entry';
        case 'warning':
            return 'Different date';
        default:
            return null;
    }
}

export function ScheduleDialog({
    place,
    existingEntry,
    allEntries,
    tripDates,
    currency,
    exchangeRate,
    onClose,
    onSave,
    onRemove,
}: ScheduleDialogProps) {
    const city = useCity();
    const { placesById } = city;
    const suggested = getSuggestedSlot(allEntries, tripDates, place, {
        placesById,
        fallbackDays: city.defaultDayCount,
        ignoreId: existingEntry?.id,
    });
    const defaultDay = existingEntry?.day ?? suggested.day;
    const [day, setDay] = useState<DayId>(defaultDay);
    const [time, setTime] = useState<string>(existingEntry?.time ?? suggested.time);

    const meta = CATEGORY_META[place.category];
    const Icon = meta.icon;
    const valid = isValidTime(time);
    const conflicts = valid
        ? findConflicts(
              allEntries,
              {
                  id: existingEntry?.id,
                  placeId: place.id,
                  day,
                  time,
              },
              placesById
          )
        : [];
    const nextFreeTime =
        conflicts.length > 0
            ? findNextFreeTime(allEntries, { id: existingEntry?.id, placeId: place.id, day, time }, placesById)
            : null;

    const counts = countEntriesByDay(allEntries);
    const baseDays = getDayIds(tripDates, allEntries, city.defaultDayCount);
    const dayOptions =
        existingEntry && !baseDays.includes(existingEntry.day)
            ? [...baseDays, existingEntry.day].sort((a, b) => a - b)
            : baseDays;
    const selectedDate = getDayDate(tripDates, day);
    const selectedAdvice = getPlaceDateStatus(place, selectedDate);
    const selectedOutOfRange = Boolean(tripDates && selectedDate === null);
    const selectedDayEntries = entriesForDay(allEntries, day).filter(
        entry => entry.id !== existingEntry?.id && Boolean(placesById[entry.placeId])
    );
    const selectedDayLabel = selectedDate ? formatDayDate(selectedDate) : `Day ${day}`;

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
        setTime(place.suggestedTime ?? getSuggestedTime(allEntries, nextDay, placesById, existingEntry?.id));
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
                        {existingEntry ? 'Edit stop' : 'Pick a day & time'}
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
                    <legend className="field-label">{tripDates ? 'Which date?' : 'Which day?'}</legend>
                    <div className="segmented segmented--days">
                        {dayOptions.map(option => {
                            const optionDate = getDayDate(tripDates, option);
                            const count = counts[option] ?? 0;
                            const outsideTrip = Boolean(tripDates && optionDate === null);
                            const optionAdvice = getPlaceDateStatus(place, optionDate);
                            const adviceLabel = dayAdviceLabel(optionAdvice.status);
                            return (
                                <label key={option} className="segmented__option">
                                    <input
                                        type="radio"
                                        name="schedule-day"
                                        value={option}
                                        checked={day === option}
                                        onChange={() => handleDayChange(option)}
                                    />
                                    <span className="segmented__box">
                                        <strong>{optionDate ? formatDayDate(optionDate) : `Day ${option}`}</strong>
                                        <small>
                                            {optionDate
                                                ? `Day ${option} · ${count} ${count === 1 ? 'stop' : 'stops'}`
                                                : outsideTrip
                                                  ? `Outside trip dates · ${count} ${count === 1 ? 'stop' : 'stops'}`
                                                  : `${city.getDayMeta(option).title} · ${count} ${count === 1 ? 'stop' : 'stops'}`}
                                        </small>
                                        {adviceLabel ? (
                                            <small
                                                className={`segmented__advice segmented__advice--${optionAdvice.status}`}
                                                title={optionAdvice.messages.join(' ')}
                                            >
                                                {adviceLabel}
                                            </small>
                                        ) : null}
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                </fieldset>

                <section className="schedule-day-stops" aria-labelledby="schedule-day-stops-title">
                    <h3 id="schedule-day-stops-title" className="schedule-day-stops__title">
                        {selectedDayLabel} · {selectedDayEntries.length}{' '}
                        {selectedDayEntries.length === 1 ? 'stop' : 'stops'}
                    </h3>
                    {selectedDayEntries.length === 0 ? (
                        <p className="schedule-day-stops__empty">Nothing else planned for this day yet.</p>
                    ) : (
                        <ul className="schedule-day-stops__list">
                            {selectedDayEntries.map(entry => {
                                const stopPlace = placesById[entry.placeId];
                                if (!stopPlace) return null;
                                return (
                                    <li key={entry.id}>
                                        <span>{stopPlace.name}</span>
                                        <span>{formatTimeRange(entry, stopPlace)}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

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

                {selectedOutOfRange ? (
                    <div className="conflict-box" role="status">
                        <AlertTriangle size={18} aria-hidden="true" />
                        <div>
                            <strong>This stop is outside your current trip dates.</strong>
                            <span>Pick a date inside the trip to move it back onto the plan.</span>
                        </div>
                    </div>
                ) : null}

                {selectedAdvice.messages.length > 0 ? (
                    <div className={`date-advice date-advice--${selectedAdvice.status}`} role="status">
                        {selectedAdvice.status === 'good' ? (
                            <CalendarCheck size={18} aria-hidden="true" />
                        ) : (
                            <AlertTriangle size={18} aria-hidden="true" />
                        )}
                        <div>
                            {selectedAdvice.messages.map(message => (
                                <p key={message}>{message}</p>
                            ))}
                        </div>
                    </div>
                ) : null}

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
                                    const conflictPlace = placesById[conflict.placeId];
                                    return (
                                        <li key={conflict.id}>
                                            {conflictPlace
                                                ? `${conflictPlace.name}: ${formatTimeRange(conflict, conflictPlace)}`
                                                : conflict.placeId}
                                        </li>
                                    );
                                })}
                            </ul>
                            <span>You can still save it — or pick a time after the clash.</span>
                            {nextFreeTime ? (
                                <button
                                    type="button"
                                    className="btn btn--secondary btn--sm conflict-box__action"
                                    onClick={() => setTime(nextFreeTime)}
                                >
                                    <Clock size={14} aria-hidden="true" />
                                    Use {nextFreeTime} instead
                                </button>
                            ) : null}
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
                            {conflicts.length > 0 ? 'Save anyway' : existingEntry ? 'Save changes' : 'Add to plan'}
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
