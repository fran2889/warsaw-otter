/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { AlertTriangle, CalendarCheck, PlaneLanding, PlaneTakeoff, Trash2, X } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useState } from 'react';

import { useCity } from '../cities/CityContext';
import type { CityAirport } from '../cities/types';
import { useListboxNavigation } from '../hooks/useListboxNavigation';
import type { AirportOption } from '../lib/airportSearch';
import { isValidIsoDate } from '../lib/dates';
import {
    defaultFlightDate,
    DIRECTION_LABELS,
    FLIGHT_DIRECTIONS,
    type FlightDateTripNote,
    flightDateTripNote,
    type FlightDraft,
} from '../lib/flights';
import { isValidTime } from '../lib/schedule';
import type { Flight, FlightDirection, TripDates } from '../types';
import { ComboboxListbox } from './ComboboxListbox';
import { Modal } from './Modal';

type FieldKey = 'flightNumber' | 'city' | 'date' | 'departureTime' | 'arrivalTime';
type FormErrors = Partial<Record<FieldKey, string>>;
interface AirportSearchModule {
    searchAirports: (query: string, limit?: number) => AirportOption[];
}

const FIELD_IDS: Record<FieldKey, string> = {
    flightNumber: 'flight-number',
    city: 'flight-city',
    date: 'flight-date',
    departureTime: 'flight-depart',
    arrivalTime: 'flight-arrive',
};

const FIELD_KEYS: readonly FieldKey[] = ['flightNumber', 'city', 'date', 'departureTime', 'arrivalTime'];

interface FlightDialogProps {
    initialDirection: FlightDirection;
    tripDates: TripDates | null;
    flight?: Flight | null;
    onClose: () => void;
    onSave: (draft: FlightDraft, flightId?: string) => void;
    onDelete: (flightId: string) => void;
}

interface FlightValidationInput {
    direction: FlightDirection;
    flightNumber: string;
    city: string;
    date: string;
    departureTime: string;
    arrivalTime: string;
}

function flightNumberError(value: string): string | undefined {
    return value.trim() === '' ? 'Enter a flight number (e.g. LO 280).' : undefined;
}

function cityError(value: string, direction: FlightDirection): string | undefined {
    if (value.trim() !== '') return undefined;
    return direction === 'incoming'
        ? 'Enter the city or airport you are flying from.'
        : 'Enter the city or airport you are flying to.';
}

function dateError(value: string): string | undefined {
    if (value.trim() === '') return 'Choose the flight date.';
    return isValidIsoDate(value) ? undefined : 'Enter a valid date.';
}

function departureTimeError(value: string): string | undefined {
    return value.trim() === '' || !isValidTime(value) ? 'Choose the departure time.' : undefined;
}

function arrivalTimeError(value: string): string | undefined {
    if (value.trim() === '') return undefined;
    return isValidTime(value) ? undefined : 'Enter a valid arrival time or leave it empty.';
}

function validateFlightInput(input: FlightValidationInput): FormErrors {
    const errors: FormErrors = {};
    const checks: Array<[FieldKey, string | undefined]> = [
        ['flightNumber', flightNumberError(input.flightNumber)],
        ['city', cityError(input.city, input.direction)],
        ['date', dateError(input.date)],
        ['departureTime', departureTimeError(input.departureTime)],
        ['arrivalTime', arrivalTimeError(input.arrivalTime)],
    ];
    for (const [key, message] of checks) {
        if (message) errors[key] = message;
    }
    return errors;
}

interface InitialFlightState {
    direction: FlightDirection;
    flightNumber: string;
    airport: string;
    city: string;
    date: string;
    departureTime: string;
    arrivalTime: string;
    notes: string;
}

function initialFlightState(
    flight: Flight | null | undefined,
    initialDirection: FlightDirection,
    tripDates: TripDates | null,
    airports: CityAirport[]
): InitialFlightState {
    if (!flight) {
        return {
            direction: initialDirection,
            flightNumber: '',
            airport: airports[0]?.code ?? '',
            city: '',
            date: defaultFlightDate(initialDirection, tripDates),
            departureTime: '',
            arrivalTime: '',
            notes: '',
        };
    }
    return {
        direction: flight.direction,
        flightNumber: flight.flightNumber,
        airport: flight.airport,
        city: flight.city,
        date: flight.date,
        departureTime: flight.departureTime,
        arrivalTime: flight.arrivalTime ?? '',
        notes: flight.notes ?? '',
    };
}

function flightDateDescriptionIds(dateErrorMessage: string | undefined, tripNote: FlightDateTripNote | null): string {
    return [dateErrorMessage ? 'flight-date-error' : null, tripNote ? 'flight-date-trip-hint' : null]
        .filter(Boolean)
        .join(' ');
}

function FieldError({ id, message }: { id: string; message: string | undefined }): ReactNode {
    if (!message) return null;
    return (
        <p className="field-error" id={id}>
            {message}
        </p>
    );
}

function DateTripNote({ note }: { note: FlightDateTripNote | null }): ReactNode {
    if (!note) return null;
    return (
        <p id="flight-date-trip-hint" className={`flight-date-note flight-date-note--${note.status}`} role="status">
            {note.status === 'warning' ? (
                <AlertTriangle size={15} aria-hidden="true" />
            ) : (
                <CalendarCheck size={15} aria-hidden="true" />
            )}
            <span>{note.message}</span>
        </p>
    );
}

interface CitySuggestionsProps {
    showSuggestions: boolean;
    cityListOpen: boolean;
    city: string;
    citySuggestions: AirportOption[];
    activeSuggestion: number;
    onActiveIndexChange: (index: number) => void;
    onSelect: (option: AirportOption) => void;
}

function CitySuggestions({
    showSuggestions,
    cityListOpen,
    city,
    citySuggestions,
    activeSuggestion,
    onActiveIndexChange,
    onSelect,
}: CitySuggestionsProps): ReactNode {
    if (showSuggestions) {
        return (
            <ComboboxListbox
                id="flight-city-listbox"
                label="Airport suggestions"
                className="airport-suggestions"
                optionClassName="airport-option"
                options={citySuggestions}
                activeIndex={activeSuggestion}
                getOptionId={option => `flight-city-option-${option.iata}`}
                getOptionKey={option => option.iata}
                onActiveIndexChange={onActiveIndexChange}
                onSelect={onSelect}
                renderOption={option => (
                    <>
                        <span className="airport-option__code">{option.iata}</span>
                        <span className="airport-option__text">
                            <strong>{option.name}</strong>
                            <small>
                                {option.city}, {option.country}
                            </small>
                        </span>
                    </>
                )}
            />
        );
    }
    if (cityListOpen && city.trim() !== '') {
        return (
            <p className="airport-empty" role="status">
                No European airports match “{city.trim()}” — keep typing to enter it manually.
            </p>
        );
    }
    return null;
}

interface CityComboboxFieldProps {
    city: string;
    cityError: string | undefined;
    isIncoming: boolean;
    cityListOpen: boolean;
    citySuggestions: AirportOption[];
    activeSuggestion: number;
    onCityChange: (value: string) => void;
    onCityFocus: () => void;
    onCityBlur: () => void;
    onCityKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
    onActiveIndexChange: (index: number) => void;
    onSelect: (option: AirportOption) => void;
}

function CityComboboxField({
    city,
    cityError: cityErrorMessage,
    isIncoming,
    cityListOpen,
    citySuggestions,
    activeSuggestion,
    onCityChange,
    onCityFocus,
    onCityBlur,
    onCityKeyDown,
    onActiveIndexChange,
    onSelect,
}: CityComboboxFieldProps): ReactNode {
    const showSuggestions = cityListOpen && citySuggestions.length > 0;
    const activeAirport = showSuggestions ? citySuggestions[activeSuggestion] : undefined;
    return (
        <div className="field-group">
            <label className="field-label" htmlFor="flight-city">
                {isIncoming ? 'From — city or airport' : 'To — city or airport'}
            </label>
            <div className="airport-combobox">
                <input
                    id="flight-city"
                    className="text-input"
                    type="text"
                    role="combobox"
                    value={city}
                    onChange={event => onCityChange(event.target.value)}
                    onFocus={onCityFocus}
                    onBlur={onCityBlur}
                    onKeyDown={onCityKeyDown}
                    placeholder={isIncoming ? 'City, airport or code — e.g. LHR' : 'City, airport or code — e.g. GDN'}
                    autoComplete="off"
                    maxLength={80}
                    aria-expanded={showSuggestions}
                    aria-controls={showSuggestions ? 'flight-city-listbox' : undefined}
                    aria-autocomplete="list"
                    aria-activedescendant={activeAirport ? `flight-city-option-${activeAirport.iata}` : undefined}
                    aria-invalid={Boolean(cityErrorMessage)}
                    aria-describedby={cityErrorMessage ? 'flight-city-error flight-city-hint' : 'flight-city-hint'}
                />
                <CitySuggestions
                    showSuggestions={showSuggestions}
                    cityListOpen={cityListOpen}
                    city={city}
                    citySuggestions={citySuggestions}
                    activeSuggestion={activeSuggestion}
                    onActiveIndexChange={onActiveIndexChange}
                    onSelect={onSelect}
                />
            </div>
            <p className="form-hint" id="flight-city-hint">
                Start typing a city, airport or IATA code (European airports). You can still type any city or airport
                manually.
            </p>
            <FieldError id="flight-city-error" message={cityErrorMessage} />
        </div>
    );
}

export function FlightDialog({
    initialDirection,
    tripDates,
    flight,
    onClose,
    onSave,
    onDelete,
}: FlightDialogProps): ReactNode {
    const activeCity = useCity();
    const initial = initialFlightState(flight, initialDirection, tripDates, activeCity.airports);
    const [direction, setDirection] = useState<FlightDirection>(initial.direction);
    const [flightNumber, setFlightNumber] = useState(initial.flightNumber);
    const [airport, setAirport] = useState<string>(initial.airport);
    const [city, setCity] = useState(initial.city);
    const [date, setDate] = useState(initial.date);
    const [dateEdited, setDateEdited] = useState(false);
    const [departureTime, setDepartureTime] = useState(initial.departureTime);
    const [arrivalTime, setArrivalTime] = useState(initial.arrivalTime);
    const [notes, setNotes] = useState(initial.notes);
    const [errors, setErrors] = useState<FormErrors>({});

    // The European airport index is lazy-loaded so it does not add to the initial page bundle.
    const [airportSearch, setAirportSearch] = useState<AirportSearchModule | null>(null);
    const [citySuggestions, setCitySuggestions] = useState<AirportOption[]>([]);
    const [cityListOpen, setCityListOpen] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);

    useEffect(() => {
        let cancelled = false;
        import('../lib/airportSearch')
            .then(module => {
                if (!cancelled) setAirportSearch(module);
            })
            .catch(() => {
                // Autocomplete is an enhancement; manual typing still works if the chunk cannot load.
            });
        return (): void => {
            cancelled = true;
        };
    }, []);

    const label = DIRECTION_LABELS[direction];
    const isIncoming = direction === 'incoming';
    const DirectionIcon = isIncoming ? PlaneLanding : PlaneTakeoff;
    const dateTripNote = flightDateTripNote(direction, date, tripDates);
    const dateDescriptionIds = flightDateDescriptionIds(errors.date, dateTripNote);

    const clearError = (key: FieldKey): void => {
        setErrors(previous => {
            if (!previous[key]) return previous;
            const next = { ...previous };
            delete next[key];
            return next;
        });
    };

    const handleDirectionChange = (nextDirection: FlightDirection): void => {
        setDirection(nextDirection);
        clearError('city');
        if (!flight && !dateEdited) {
            setDate(defaultFlightDate(nextDirection, tripDates));
            clearError('date');
        }
    };

    const handleCityFocus = (): void => {
        if (!airportSearch) return;
        const results = airportSearch.searchAirports(city);
        setCitySuggestions(results);
        setActiveSuggestion(results.length > 0 ? 0 : -1);
        setCityListOpen(results.length > 0);
    };

    const handleCityChange = (value: string): void => {
        setCity(value);
        clearError('city');
        if (!airportSearch) return;
        const results = airportSearch.searchAirports(value);
        setCitySuggestions(results);
        setActiveSuggestion(results.length > 0 ? 0 : -1);
        setCityListOpen(true);
    };

    const selectAirport = (option: AirportOption): void => {
        setCity(option.label);
        clearError('city');
        setCityListOpen(false);
        setCitySuggestions([]);
        setActiveSuggestion(-1);
    };

    const handleCityKeyDown = useListboxNavigation({
        items: citySuggestions,
        isOpen: cityListOpen,
        activeIndex: activeSuggestion,
        setOpen: setCityListOpen,
        setActiveIndex: setActiveSuggestion,
        onSelect: selectAirport,
        resolveArrowItems: () => {
            if (!airportSearch) return null;
            if (cityListOpen && citySuggestions.length > 0) return citySuggestions;
            const results = airportSearch.searchAirports(city);
            if (results.length === 0) return null;
            setCitySuggestions(results);
            return results;
        },
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        const nextErrors = validateFlightInput({
            direction,
            flightNumber,
            city,
            date,
            departureTime,
            arrivalTime,
        });
        const firstKey = FIELD_KEYS.find(key => Object.hasOwn(nextErrors, key));
        if (firstKey) {
            setErrors(nextErrors);
            document.getElementById(FIELD_IDS[firstKey])?.focus();
            return;
        }

        onSave(
            {
                direction,
                flightNumber: flightNumber.trim().slice(0, 24),
                airport,
                city: city.trim().slice(0, 80),
                date,
                departureTime,
                ...(arrivalTime ? { arrivalTime } : {}),
                ...(notes.trim() ? { notes: notes.trim().slice(0, 240) } : {}),
            },
            flight?.id
        );
    };

    return (
        <Modal open onClose={onClose} labelledBy="flight-dialog-title">
            <div className="modal__head">
                <div>
                    <p className="eyebrow">Flights</p>
                    <h2 id="flight-dialog-title" className="modal__title">
                        {flight ? `Edit ${label.toLowerCase()} flight` : `Add ${label.toLowerCase()} flight`}
                    </h2>
                </div>
                <button type="button" className="icon-btn" onClick={onClose} aria-label="Close flight dialog">
                    <X size={19} aria-hidden="true" />
                </button>
            </div>

            <p className="modal__lede">
                Keep your {label.toLowerCase()} flight with the rest of your trip. Times are local to each airport, and
                everything stays on this device.
            </p>

            <form className="flight-form" onSubmit={handleSubmit} noValidate>
                <fieldset className="field-group">
                    <legend className="field-label">Direction</legend>
                    <div className="segmented">
                        {FLIGHT_DIRECTIONS.map(option => (
                            <label key={option} className="segmented__option">
                                <input
                                    type="radio"
                                    name="flight-direction"
                                    value={option}
                                    checked={direction === option}
                                    onChange={() => handleDirectionChange(option)}
                                />
                                <span className="segmented__box">
                                    <strong>{DIRECTION_LABELS[option]}</strong>
                                    <small>
                                        {option === 'incoming'
                                            ? `Arriving in ${activeCity.name}`
                                            : `Leaving ${activeCity.name}`}
                                    </small>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <div className="form-grid form-grid--2">
                    <div className="field-group">
                        <label className="field-label" htmlFor="flight-number">
                            Flight number
                        </label>
                        <input
                            id="flight-number"
                            className="text-input"
                            type="text"
                            value={flightNumber}
                            onChange={event => {
                                setFlightNumber(event.target.value);
                                clearError('flightNumber');
                            }}
                            placeholder="e.g. LO 280"
                            autoComplete="off"
                            maxLength={24}
                            aria-invalid={Boolean(errors.flightNumber)}
                            aria-describedby={errors.flightNumber ? 'flight-number-error' : undefined}
                        />
                        <FieldError id="flight-number-error" message={errors.flightNumber} />
                    </div>

                    <div className="field-group">
                        <label className="field-label" htmlFor="flight-airport">
                            {activeCity.name} airport
                        </label>
                        <select
                            id="flight-airport"
                            className="text-input"
                            value={airport}
                            onChange={event => setAirport(event.target.value)}
                        >
                            {activeCity.airports.map(item => (
                                <option key={item.code} value={item.code}>
                                    {item.shortName}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <CityComboboxField
                    city={city}
                    cityError={errors.city}
                    isIncoming={isIncoming}
                    cityListOpen={cityListOpen}
                    citySuggestions={citySuggestions}
                    activeSuggestion={activeSuggestion}
                    onCityChange={handleCityChange}
                    onCityFocus={handleCityFocus}
                    onCityBlur={() => setCityListOpen(false)}
                    onCityKeyDown={handleCityKeyDown}
                    onActiveIndexChange={setActiveSuggestion}
                    onSelect={selectAirport}
                />

                <div className="form-grid form-grid--3">
                    <div className="field-group">
                        <label className="field-label" htmlFor="flight-date">
                            Date
                        </label>
                        <input
                            id="flight-date"
                            className="text-input"
                            type="date"
                            value={date}
                            onChange={event => {
                                setDate(event.target.value);
                                setDateEdited(true);
                                clearError('date');
                            }}
                            aria-invalid={Boolean(errors.date)}
                            aria-describedby={dateDescriptionIds || undefined}
                        />
                        <FieldError id="flight-date-error" message={errors.date} />
                        <DateTripNote note={dateTripNote} />
                    </div>

                    <div className="field-group">
                        <label className="field-label" htmlFor="flight-depart">
                            Departs
                        </label>
                        <input
                            id="flight-depart"
                            className="text-input"
                            type="time"
                            step={300}
                            value={departureTime}
                            onChange={event => {
                                setDepartureTime(event.target.value);
                                clearError('departureTime');
                            }}
                            aria-invalid={Boolean(errors.departureTime)}
                            aria-describedby={errors.departureTime ? 'flight-depart-error' : undefined}
                        />
                        <FieldError id="flight-depart-error" message={errors.departureTime} />
                    </div>

                    <div className="field-group">
                        <label className="field-label" htmlFor="flight-arrive">
                            Arrives <span className="field-label__optional">(optional)</span>
                        </label>
                        <input
                            id="flight-arrive"
                            className="text-input"
                            type="time"
                            step={300}
                            value={arrivalTime}
                            onChange={event => {
                                setArrivalTime(event.target.value);
                                clearError('arrivalTime');
                            }}
                            aria-invalid={Boolean(errors.arrivalTime)}
                            aria-describedby={errors.arrivalTime ? 'flight-arrive-error' : undefined}
                        />
                        <FieldError id="flight-arrive-error" message={errors.arrivalTime} />
                    </div>
                </div>

                <div className="field-group">
                    <label className="field-label" htmlFor="flight-notes">
                        Notes <span className="field-label__optional">(optional)</span>
                    </label>
                    <input
                        id="flight-notes"
                        className="text-input"
                        type="text"
                        value={notes}
                        onChange={event => setNotes(event.target.value)}
                        placeholder="Terminal, booking reference, baggage…"
                        autoComplete="off"
                        maxLength={160}
                    />
                </div>

                <div className="modal__footer">
                    {flight ? (
                        <button
                            type="button"
                            className="btn btn--ghost btn--sm btn--danger"
                            onClick={() => onDelete(flight.id)}
                        >
                            <Trash2 size={15} aria-hidden="true" />
                            Delete flight
                        </button>
                    ) : (
                        <span className="modal__footer-spacer" />
                    )}
                    <div className="modal__footer-right">
                        <button type="button" className="btn btn--secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn--primary">
                            <DirectionIcon size={16} aria-hidden="true" />
                            Save flight
                        </button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
