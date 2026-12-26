import { AlertTriangle, CalendarCheck, CalendarDays, Clock, MapPin, Plus, Trash2, X } from 'lucide-react';
import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { CATEGORY_META } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { dayForDate, formatDayDate, getDayDate, getDayIds, MAX_TRIP_DAYS } from '../lib/dates';
import { getPlaceDateStatus } from '../lib/dateStatus';
import { formatDuration } from '../lib/format';
import { findConflicts, formatTimeRange, getSuggestedTime, isValidTime } from '../lib/schedule';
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

function pickInitialDay(
    allEntries: ScheduleEntry[],
    tripDates: TripDates | null,
    place: Place,
    fallbackDays: number
): DayId {
    const days = getDayIds(tripDates, allEntries, fallbackDays);
    const fixedDay = place.eventIsoDate ? dayForDate(tripDates, place.eventIsoDate) : null;
    if (fixedDay) return fixedDay;

    const counts = countEntriesByDay(allEntries);
    return days.reduce((best, day) => ((counts[day] ?? 0) < (counts[best] ?? 0) ? day : best), days[0] ?? 1);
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
    const defaultDay = existingEntry?.day ?? pickInitialDay(allEntries, tripDates, place, city.defaultDayCount);
    const [day, setDay] = useState<DayId>(defaultDay);
    const [extraDays, setExtraDays] = useState<DayId[]>([]);
    const [daysScrollable, setDaysScrollable] = useState(false);
    const daysRef = useRef<HTMLDivElement>(null);
    const [time, setTime] = useState<string>(
        existingEntry?.time ??
            place.suggestedTime ??
            getSuggestedTime(allEntries, defaultDay, placesById, existingEntry?.id)
    );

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

    const counts = countEntriesByDay(allEntries);
    const baseDays = getDayIds(tripDates, allEntries, city.defaultDayCount);
    const combinedDays = Array.from(new Set([...baseDays, ...extraDays])).sort((a, b) => a - b);
    const dayOptions =
        existingEntry && !combinedDays.includes(existingEntry.day)
            ? [...combinedDays, existingEntry.day].sort((a, b) => a - b)
            : combinedDays;
    const nextDayToAdd = Math.max(...dayOptions, city.defaultDayCount) + 1;
    const canAddAnotherDay = !tripDates && nextDayToAdd <= MAX_TRIP_DAYS;

    useEffect(() => {
        const picker = daysRef.current;
        if (!picker) return undefined;
        const update = () => setDaysScrollable(picker.scrollHeight > picker.clientHeight + 1);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(picker);
        return () => observer.disconnect();
    }, [dayOptions.length]);

    const selectedDate = getDayDate(tripDates, day);
    const selectedAdvice = getPlaceDateStatus(place, selectedDate);
    const selectedOutOfRange = Boolean(tripDates && selectedDate === null);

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

    const addAnotherDay = () => {
        if (!canAddAnotherDay) return;
        setExtraDays(days => [...days, nextDayToAdd]);
        handleDayChange(nextDayToAdd);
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
                    <legend className="field-label">{tripDates ? 'Which date?' : 'Which day?'}</legend>
                    <div ref={daysRef} className="segmented segmented--days">
                        {dayOptions.map(option => {
                            const optionDate = getDayDate(tripDates, option);
                            const count = counts[option] ?? 0;
                            const outsideTrip = Boolean(tripDates && optionDate === null);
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
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                    {daysScrollable ? (
                        <p className="form-hint segmented-days-hint">Scroll to see all {dayOptions.length} days.</p>
                    ) : null}
                    {canAddAnotherDay ? (
                        <button type="button" className="btn btn--ghost btn--sm add-day-btn" onClick={addAnotherDay}>
                            <Plus size={15} aria-hidden="true" />
                            Add another day (Day {nextDayToAdd})
                        </button>
                    ) : null}
                </fieldset>

                {place.eventDate && !tripDates ? (
                    <div className="date-advice date-advice--warning event-date-note" role="status">
                        <AlertTriangle size={18} aria-hidden="true" />
                        <div>
                            <p>
                                <strong>This event has a fixed calendar date.</strong>
                            </p>
                            <p>
                                {place.eventDate} can’t be matched to a trip day until you set your dates. The day above
                                is only a provisional choice — the stop stays on the day number you pick and won’t move
                                automatically when you set trip dates.
                            </p>
                        </div>
                    </div>
                ) : null}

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
