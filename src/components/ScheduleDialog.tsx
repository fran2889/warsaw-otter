/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { AlertTriangle, CalendarCheck, Clock, MapPin, Plus, Trash2, X } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import type { City } from '../cities/types';
import { CATEGORY_META, categoryStyle } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayDate, getDayDate, getDayIds, MAX_TRIP_DAYS } from '../lib/dates';
import { type DateAdviceStatus, getPlaceDateStatus } from '../lib/dateStatus';
import { formatDuration, pluralize } from '../lib/format';
import {
    countEntriesByDay,
    DEFAULT_START_TIME,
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
import { CategoryBadge, PlaceTimingMeta } from './PlacePrimitives';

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

function initialScheduleState(
    existingEntry: ScheduleEntry | null,
    suggested: { day: DayId; time: string }
): { day: DayId; time: string } {
    return {
        day: existingEntry?.day ?? suggested.day,
        time: existingEntry?.time ?? suggested.time,
    };
}

function combineDayOptions(existingEntry: ScheduleEntry | null, baseDays: DayId[], extraDays: DayId[]): DayId[] {
    const combined = Array.from(new Set([...baseDays, ...extraDays])).sort((a, b) => a - b);
    if (!existingEntry || combined.includes(existingEntry.day)) return combined;
    return [...combined, existingEntry.day].sort((a, b) => a - b);
}

function canAddExtraDay(tripDates: TripDates | null, nextDayToAdd: number): boolean {
    return !tripDates && nextDayToAdd <= MAX_TRIP_DAYS;
}

function getSubmitLabel(existingEntry: ScheduleEntry | null, hasConflicts: boolean): string {
    if (hasConflicts) return 'Save anyway';
    if (existingEntry) return 'Save changes';
    return 'Add to plan';
}

interface PreviewScheduleEntryInput {
    existingEntry: ScheduleEntry | null;
    place: Place;
    day: DayId;
    valid: boolean;
    time: string;
}

function previewScheduleEntry({ existingEntry, place, day, valid, time }: PreviewScheduleEntryInput): ScheduleEntry {
    return {
        id: existingEntry?.id ?? 'preview',
        placeId: place.id,
        day,
        time: valid ? time : DEFAULT_START_TIME,
    };
}

interface DayOptionProps {
    option: DayId;
    selected: boolean;
    tripDates: TripDates | null;
    count: number;
    place: Place;
    city: City;
    onSelect: (day: DayId) => void;
}

function DayOption({ option, selected, tripDates, count, place, city, onSelect }: DayOptionProps): ReactNode {
    const optionDate = getDayDate(tripDates, option);
    const outsideTrip = Boolean(tripDates && optionDate === null);
    const optionAdvice = getPlaceDateStatus(place, optionDate);
    const adviceLabel = dayAdviceLabel(optionAdvice.status);
    const stopCount = pluralize(count, 'stop', 'stops');
    let optionDetail = `${city.getDayMeta(option).title} · ${stopCount}`;
    if (optionDate) {
        optionDetail = `Day ${option} · ${stopCount}`;
    } else if (outsideTrip) {
        optionDetail = `Outside trip dates · ${stopCount}`;
    }
    return (
        <label className="segmented__option">
            <input
                type="radio"
                name="schedule-day"
                value={option}
                checked={selected}
                onChange={() => onSelect(option)}
            />
            <span className="segmented__box">
                <strong>{optionDate ? formatDayDate(optionDate) : `Day ${option}`}</strong>
                <small>{optionDetail}</small>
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
}

interface ScheduleDayPickerProps {
    tripDates: TripDates | null;
    dayOptions: DayId[];
    day: DayId;
    counts: Record<number, number>;
    place: Place;
    city: City;
    canAddAnotherDay: boolean;
    nextDayToAdd: number;
    onDayChange: (day: DayId) => void;
    onAddAnotherDay: () => void;
}

function ScheduleDayPicker({
    tripDates,
    dayOptions,
    day,
    counts,
    place,
    city,
    canAddAnotherDay,
    nextDayToAdd,
    onDayChange,
    onAddAnotherDay,
}: ScheduleDayPickerProps): ReactNode {
    const [daysScrollable, setDaysScrollable] = useState(false);
    const daysRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const picker = daysRef.current;
        if (!picker) return undefined;
        const update = (): void => setDaysScrollable(picker.scrollHeight > picker.clientHeight + 1);
        update();
        const observer = new ResizeObserver(update);
        observer.observe(picker);
        return (): void => observer.disconnect();
    }, [dayOptions.length]);

    return (
        <fieldset className="field-group">
            <legend className="field-label">{tripDates ? 'Which date?' : 'Which day?'}</legend>
            <div ref={daysRef} className="segmented segmented--days">
                {dayOptions.map(option => (
                    <DayOption
                        key={option}
                        option={option}
                        selected={day === option}
                        tripDates={tripDates}
                        count={counts[option] ?? 0}
                        place={place}
                        city={city}
                        onSelect={onDayChange}
                    />
                ))}
            </div>
            {daysScrollable ? (
                <p className="form-hint segmented-days-hint">
                    Scroll to see all {pluralize(dayOptions.length, 'day', 'days')}.
                </p>
            ) : null}
            {canAddAnotherDay ? (
                <button type="button" className="btn btn--ghost btn--sm add-day-btn" onClick={onAddAnotherDay}>
                    <Plus size={15} aria-hidden="true" />
                    Add another day (Day {nextDayToAdd})
                </button>
            ) : null}
        </fieldset>
    );
}

interface SelectedDayStopsProps {
    day: DayId;
    selectedDate: string | null;
    existingEntry: ScheduleEntry | null;
    allEntries: ScheduleEntry[];
    placesById: Record<string, Place>;
}

function SelectedDayStops({
    day,
    selectedDate,
    existingEntry,
    allEntries,
    placesById,
}: SelectedDayStopsProps): ReactNode {
    const entries = entriesForDay(allEntries, day).filter(
        entry => entry.id !== existingEntry?.id && Boolean(placesById[entry.placeId])
    );
    const label = selectedDate ? formatDayDate(selectedDate) : `Day ${day}`;
    return (
        <section className="schedule-day-stops" aria-labelledby="schedule-day-stops-title">
            <h3 id="schedule-day-stops-title" className="schedule-day-stops__title">
                {label} · {pluralize(entries.length, 'stop', 'stops')}
            </h3>
            {entries.length === 0 ? (
                <p className="schedule-day-stops__empty">Nothing else planned for this day yet.</p>
            ) : (
                <ul className="schedule-day-stops__list">
                    {entries.map(entry => {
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
    );
}

function EventDateNote({ place, tripDates }: { place: Place; tripDates: TripDates | null }): ReactNode {
    if (!place.eventDate || tripDates) return null;
    return (
        <div className="date-advice date-advice--warning event-date-note" role="status">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
                <p>
                    <strong>This event has a fixed calendar date.</strong>
                </p>
                <p>
                    {place.eventDate} can’t be matched to a trip day until you set your dates. The day above is only a
                    provisional choice — the stop stays on the day number you pick and won’t move automatically when you
                    set trip dates.
                </p>
            </div>
        </div>
    );
}

function OutOfRangeNotice({
    tripDates,
    selectedDate,
}: {
    tripDates: TripDates | null;
    selectedDate: string | null;
}): ReactNode {
    if (!tripDates || selectedDate !== null) return null;
    return (
        <div className="conflict-box" role="status">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
                <strong>This stop is outside your current trip dates.</strong>
                <span>Pick a date inside the trip to move it back onto the plan.</span>
            </div>
        </div>
    );
}

function DateAdviceBox({ advice }: { advice: ReturnType<typeof getPlaceDateStatus> }): ReactNode {
    if (advice.messages.length === 0) return null;
    return (
        <div className={`date-advice date-advice--${advice.status}`} role="status">
            {advice.status === 'good' ? (
                <CalendarCheck size={18} aria-hidden="true" />
            ) : (
                <AlertTriangle size={18} aria-hidden="true" />
            )}
            <div>
                {advice.messages.map(message => (
                    <p key={message}>{message}</p>
                ))}
            </div>
        </div>
    );
}

interface ConflictBoxProps {
    conflicts: ScheduleEntry[];
    placesById: Record<string, Place>;
    nextFreeTime: string | null;
    onUseTime: (time: string) => void;
}

function ConflictBox({ conflicts, placesById, nextFreeTime, onUseTime }: ConflictBoxProps): ReactNode {
    if (conflicts.length === 0) return null;
    const conflictLabel = conflicts.length === 1 ? 'another stop' : `${conflicts.length} other stops`;
    return (
        <div className="conflict-box" role="status">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
                <strong>This overlaps with {conflictLabel}.</strong>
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
                        onClick={() => onUseTime(nextFreeTime)}
                    >
                        <Clock size={14} aria-hidden="true" />
                        Use {nextFreeTime} instead
                    </button>
                ) : null}
            </div>
        </div>
    );
}

interface ScheduleTimeFieldProps {
    valid: boolean;
    place: Place;
    range: string;
    time: string;
    onTimeChange: (time: string) => void;
}

function ScheduleTimeField({ valid, place, range, time, onTimeChange }: ScheduleTimeFieldProps): ReactNode {
    return (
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
                onChange={event => onTimeChange(event.target.value)}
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
                    Fixed date: {place.eventDate} · timetable {place.eventSchedule?.map(slot => slot.time).join(', ')}
                </p>
            ) : null}
        </div>
    );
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
}: ScheduleDialogProps): ReactNode {
    const city = useCity();
    const { placesById } = city;
    const existingId = existingEntry?.id;
    const suggested = getSuggestedSlot(allEntries, tripDates, place, {
        placesById,
        fallbackDays: city.defaultDayCount,
        ignoreId: existingId,
    });
    const initial = initialScheduleState(existingEntry, suggested);
    const [day, setDay] = useState<DayId>(initial.day);
    const [extraDays, setExtraDays] = useState<DayId[]>([]);
    const [time, setTime] = useState<string>(initial.time);

    const meta = CATEGORY_META[place.category];
    const valid = isValidTime(time);
    const conflicts = valid
        ? findConflicts(
              allEntries,
              {
                  id: existingId,
                  placeId: place.id,
                  day,
                  time,
              },
              placesById
          )
        : [];
    const nextFreeTime =
        conflicts.length > 0
            ? findNextFreeTime(allEntries, { id: existingId, placeId: place.id, day, time }, placesById)
            : null;

    const counts = countEntriesByDay(allEntries);
    const baseDays = getDayIds(tripDates, allEntries, city.defaultDayCount);
    const dayOptions = combineDayOptions(existingEntry, baseDays, extraDays);
    const nextDayToAdd = Math.max(...dayOptions, city.defaultDayCount) + 1;
    const canAddAnotherDay = canAddExtraDay(tripDates, nextDayToAdd);

    const selectedDate = getDayDate(tripDates, day);
    const selectedAdvice = getPlaceDateStatus(place, selectedDate);
    const submitLabel = getSubmitLabel(existingEntry, conflicts.length > 0);

    const placeStyle = categoryStyle(meta);

    const previewEntry = previewScheduleEntry({ existingEntry, place, day, valid, time });
    const range = formatTimeRange(previewEntry, place);

    const handleDayChange = (nextDay: DayId): void => {
        setDay(nextDay);
        setTime(place.suggestedTime ?? getSuggestedTime(allEntries, nextDay, placesById, existingEntry?.id));
    };

    const addAnotherDay = (): void => {
        if (!canAddAnotherDay) return;
        setExtraDays(days => [...days, nextDayToAdd]);
        handleDayChange(nextDayToAdd);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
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

            <div className="schedule-place" style={placeStyle}>
                <CategoryBadge meta={meta} />
                <h3>{place.name}</h3>
                <p className="schedule-place__meta">
                    <span>
                        <MapPin size={14} aria-hidden="true" />
                        {place.area}
                    </span>
                    <PlaceTimingMeta place={place} />
                    <span>{convertMoneyText(place.costLabel, currency, exchangeRate)}</span>
                </p>
            </div>

            <form onSubmit={handleSubmit} noValidate>
                <ScheduleDayPicker
                    tripDates={tripDates}
                    dayOptions={dayOptions}
                    day={day}
                    counts={counts}
                    place={place}
                    city={city}
                    canAddAnotherDay={canAddAnotherDay}
                    nextDayToAdd={nextDayToAdd}
                    onDayChange={handleDayChange}
                    onAddAnotherDay={addAnotherDay}
                />

                <SelectedDayStops
                    day={day}
                    selectedDate={selectedDate}
                    existingEntry={existingEntry}
                    allEntries={allEntries}
                    placesById={placesById}
                />

                <EventDateNote place={place} tripDates={tripDates} />

                <ScheduleTimeField valid={valid} place={place} range={range} time={time} onTimeChange={setTime} />

                <OutOfRangeNotice tripDates={tripDates} selectedDate={selectedDate} />
                <DateAdviceBox advice={selectedAdvice} />
                <ConflictBox
                    conflicts={conflicts}
                    placesById={placesById}
                    nextFreeTime={nextFreeTime}
                    onUseTime={setTime}
                />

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
                            {submitLabel}
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
