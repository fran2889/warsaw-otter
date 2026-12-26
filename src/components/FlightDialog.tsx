import { AlertTriangle, CalendarCheck, PlaneLanding, PlaneTakeoff, Trash2, X } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useEffect, useState } from 'react';

import { useCity } from '../cities/CityContext';
import type { AirportOption } from '../lib/airportSearch';
import {
    defaultFlightDate,
    DIRECTION_LABELS,
    FLIGHT_DIRECTIONS,
    flightDateTripNote,
    type FlightDraft,
    isValidFlightDate,
} from '../lib/flights';
import { isValidTime } from '../lib/schedule';
import type { Flight, FlightDirection, TripDates } from '../types';
import { Modal } from './Modal';

type FieldKey = 'flightNumber' | 'city' | 'date' | 'departureTime' | 'arrivalTime';
type FormErrors = Partial<Record<FieldKey, string>>;
type AirportSearchModule = typeof import('../lib/airportSearch');

const FIELD_IDS: Record<FieldKey, string> = {
    flightNumber: 'flight-number',
    city: 'flight-city',
    date: 'flight-date',
    departureTime: 'flight-depart',
    arrivalTime: 'flight-arrive',
};

interface FlightDialogProps {
    initialDirection: FlightDirection;
    tripDates: TripDates | null;
    flight?: Flight | null;
    onClose: () => void;
    onSave: (draft: FlightDraft, flightId?: string) => void;
    onDelete: (flightId: string) => void;
}

export function FlightDialog({ initialDirection, tripDates, flight, onClose, onSave, onDelete }: FlightDialogProps) {
    const activeCity = useCity();
    const initialFlightDate = flight?.date ?? defaultFlightDate(flight?.direction ?? initialDirection, tripDates);
    const [direction, setDirection] = useState<FlightDirection>(flight?.direction ?? initialDirection);
    const [flightNumber, setFlightNumber] = useState(flight?.flightNumber ?? '');
    const [airport, setAirport] = useState<string>(flight?.airport ?? activeCity.airports[0]?.code ?? '');
    const [city, setCity] = useState(flight?.city ?? '');
    const [date, setDate] = useState(initialFlightDate);
    const [dateEdited, setDateEdited] = useState(false);
    const [departureTime, setDepartureTime] = useState(flight?.departureTime ?? '');
    const [arrivalTime, setArrivalTime] = useState(flight?.arrivalTime ?? '');
    const [notes, setNotes] = useState(flight?.notes ?? '');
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
        return () => {
            cancelled = true;
        };
    }, []);

    const label = DIRECTION_LABELS[direction];
    const isIncoming = direction === 'incoming';
    const DirectionIcon = isIncoming ? PlaneLanding : PlaneTakeoff;
    const showSuggestions = cityListOpen && citySuggestions.length > 0;
    const activeAirport = showSuggestions ? citySuggestions[activeSuggestion] : undefined;
    const dateTripNote = flightDateTripNote(direction, date, tripDates);
    const dateDescriptionIds = [errors.date ? 'flight-date-error' : null, dateTripNote ? 'flight-date-trip-hint' : null]
        .filter(Boolean)
        .join(' ');

    const clearError = (key: FieldKey) => {
        setErrors(previous => {
            if (!previous[key]) return previous;
            const next = { ...previous };
            delete next[key];
            return next;
        });
    };

    const handleDirectionChange = (nextDirection: FlightDirection) => {
        setDirection(nextDirection);
        clearError('city');
        if (!flight && !dateEdited) {
            setDate(defaultFlightDate(nextDirection, tripDates));
            clearError('date');
        }
    };

    const handleCityFocus = () => {
        if (!airportSearch) return;
        const results = airportSearch.searchAirports(city);
        setCitySuggestions(results);
        setActiveSuggestion(results.length > 0 ? 0 : -1);
        setCityListOpen(results.length > 0);
    };

    const handleCityChange = (value: string) => {
        setCity(value);
        clearError('city');
        if (!airportSearch) return;
        const results = airportSearch.searchAirports(value);
        setCitySuggestions(results);
        setActiveSuggestion(results.length > 0 ? 0 : -1);
        setCityListOpen(true);
    };

    const selectAirport = (option: AirportOption) => {
        setCity(option.label);
        clearError('city');
        setCityListOpen(false);
        setCitySuggestions([]);
        setActiveSuggestion(-1);
    };

    const handleCityKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
            if (cityListOpen) {
                event.preventDefault();
                event.stopPropagation();
                setCityListOpen(false);
            }
            return;
        }

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            if (!airportSearch) return;
            if (!cityListOpen || citySuggestions.length === 0) {
                const results = airportSearch.searchAirports(city);
                if (results.length > 0) {
                    event.preventDefault();
                    setCitySuggestions(results);
                    setCityListOpen(true);
                    setActiveSuggestion(event.key === 'ArrowDown' ? 0 : results.length - 1);
                }
                return;
            }
            event.preventDefault();
            setActiveSuggestion(previous => {
                const current = previous < 0 ? 0 : previous;
                return event.key === 'ArrowDown'
                    ? (current + 1) % citySuggestions.length
                    : (current - 1 + citySuggestions.length) % citySuggestions.length;
            });
        } else if (event.key === 'Enter') {
            if (showSuggestions && activeAirport) {
                event.preventDefault();
                selectAirport(activeAirport);
            }
        } else if (event.key === 'Tab') {
            setCityListOpen(false);
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const nextErrors: FormErrors = {};

        if (flightNumber.trim() === '') {
            nextErrors.flightNumber = 'Enter a flight number (e.g. LO 280).';
        }
        if (city.trim() === '') {
            nextErrors.city = isIncoming
                ? 'Enter the city or airport you are flying from.'
                : 'Enter the city or airport you are flying to.';
        }
        if (date.trim() === '') {
            nextErrors.date = 'Choose the flight date.';
        } else if (!isValidFlightDate(date)) {
            nextErrors.date = 'Enter a valid date.';
        }
        if (departureTime.trim() === '' || !isValidTime(departureTime)) {
            nextErrors.departureTime = 'Choose the departure time.';
        }
        if (arrivalTime.trim() !== '' && !isValidTime(arrivalTime)) {
            nextErrors.arrivalTime = 'Enter a valid arrival time or leave it empty.';
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            const firstKey = Object.keys(nextErrors)[0] as FieldKey;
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
                        {errors.flightNumber ? (
                            <p className="field-error" id="flight-number-error">
                                {errors.flightNumber}
                            </p>
                        ) : null}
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
                            onChange={event => handleCityChange(event.target.value)}
                            onFocus={handleCityFocus}
                            onBlur={() => setCityListOpen(false)}
                            onKeyDown={handleCityKeyDown}
                            placeholder={
                                isIncoming ? 'City, airport or code — e.g. LHR' : 'City, airport or code — e.g. GDN'
                            }
                            autoComplete="off"
                            maxLength={80}
                            aria-expanded={showSuggestions}
                            aria-controls={showSuggestions ? 'flight-city-listbox' : undefined}
                            aria-autocomplete="list"
                            aria-activedescendant={
                                activeAirport ? `flight-city-option-${activeAirport.iata}` : undefined
                            }
                            aria-invalid={Boolean(errors.city)}
                            aria-describedby={errors.city ? 'flight-city-error flight-city-hint' : 'flight-city-hint'}
                        />

                        {showSuggestions ? (
                            <ul
                                id="flight-city-listbox"
                                className="airport-suggestions"
                                role="listbox"
                                aria-label="Airport suggestions"
                            >
                                {citySuggestions.map((option, index) => (
                                    <li
                                        key={option.iata}
                                        id={`flight-city-option-${option.iata}`}
                                        role="option"
                                        aria-selected={index === activeSuggestion}
                                        className={`airport-option${index === activeSuggestion ? ' is-active' : ''}`}
                                        onMouseDown={event => event.preventDefault()}
                                        onMouseEnter={() => setActiveSuggestion(index)}
                                        onClick={() => selectAirport(option)}
                                    >
                                        <span className="airport-option__code">{option.iata}</span>
                                        <span className="airport-option__text">
                                            <strong>{option.name}</strong>
                                            <small>
                                                {option.city}, {option.country}
                                            </small>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : cityListOpen && city.trim() !== '' ? (
                            <p className="airport-empty" role="status">
                                No European airports match “{city.trim()}” — keep typing to enter it manually.
                            </p>
                        ) : null}
                    </div>
                    <p className="form-hint" id="flight-city-hint">
                        Start typing a city, airport or IATA code (European airports). You can still type any city or
                        airport manually.
                    </p>
                    {errors.city ? (
                        <p className="field-error" id="flight-city-error">
                            {errors.city}
                        </p>
                    ) : null}
                </div>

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
                        {errors.date ? (
                            <p className="field-error" id="flight-date-error">
                                {errors.date}
                            </p>
                        ) : null}
                        {dateTripNote ? (
                            <p
                                id="flight-date-trip-hint"
                                className={`flight-date-note flight-date-note--${dateTripNote.status}`}
                                role="status"
                            >
                                {dateTripNote.status === 'warning' ? (
                                    <AlertTriangle size={15} aria-hidden="true" />
                                ) : (
                                    <CalendarCheck size={15} aria-hidden="true" />
                                )}
                                <span>{dateTripNote.message}</span>
                            </p>
                        ) : null}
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
                        {errors.departureTime ? (
                            <p className="field-error" id="flight-depart-error">
                                {errors.departureTime}
                            </p>
                        ) : null}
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
                        {errors.arrivalTime ? (
                            <p className="field-error" id="flight-arrive-error">
                                {errors.arrivalTime}
                            </p>
                        ) : null}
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
