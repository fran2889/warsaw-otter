import { PlaneLanding, PlaneTakeoff, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  AIRPORTS,
  AIRPORT_CODES,
  DIRECTION_LABELS,
  FLIGHT_DIRECTIONS,
  isValidFlightDate,
  type FlightDraft,
} from '../lib/flights';
import { isValidTime } from '../lib/schedule';
import type { Flight, FlightDirection, WarsawAirportCode } from '../types';
import { Modal } from './Modal';

type FieldKey = 'flightNumber' | 'city' | 'date' | 'departureTime' | 'arrivalTime';
type FormErrors = Partial<Record<FieldKey, string>>;

const FIELD_IDS: Record<FieldKey, string> = {
  flightNumber: 'flight-number',
  city: 'flight-city',
  date: 'flight-date',
  departureTime: 'flight-depart',
  arrivalTime: 'flight-arrive',
};

interface FlightDialogProps {
  initialDirection: FlightDirection;
  flight?: Flight | null;
  onClose: () => void;
  onSave: (draft: FlightDraft, flightId?: string) => void;
  onDelete: (flightId: string) => void;
}

export function FlightDialog({
  initialDirection,
  flight,
  onClose,
  onSave,
  onDelete,
}: FlightDialogProps) {
  const [direction, setDirection] = useState<FlightDirection>(flight?.direction ?? initialDirection);
  const [flightNumber, setFlightNumber] = useState(flight?.flightNumber ?? '');
  const [airport, setAirport] = useState<WarsawAirportCode>(flight?.airport ?? 'WAW');
  const [city, setCity] = useState(flight?.city ?? '');
  const [date, setDate] = useState(flight?.date ?? '');
  const [departureTime, setDepartureTime] = useState(flight?.departureTime ?? '');
  const [arrivalTime, setArrivalTime] = useState(flight?.arrivalTime ?? '');
  const [notes, setNotes] = useState(flight?.notes ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

  const label = DIRECTION_LABELS[direction];
  const isIncoming = direction === 'incoming';
  const DirectionIcon = isIncoming ? PlaneLanding : PlaneTakeoff;

  const clearError = (key: FieldKey) => {
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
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
      flight?.id,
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
        Keep your {label.toLowerCase()} flight with the rest of your trip. Times are local to each
        airport, and everything stays on this device.
      </p>

      <form className="flight-form" onSubmit={handleSubmit} noValidate>
        <fieldset className="field-group">
          <legend className="field-label">Direction</legend>
          <div className="segmented">
            {FLIGHT_DIRECTIONS.map((option) => (
              <label key={option} className="segmented__option">
                <input
                  type="radio"
                  name="flight-direction"
                  value={option}
                  checked={direction === option}
                  onChange={() => {
                    setDirection(option);
                    clearError('city');
                  }}
                />
                <span className="segmented__box">
                  <strong>{DIRECTION_LABELS[option]}</strong>
                  <small>{option === 'incoming' ? 'Arriving in Warsaw' : 'Leaving Warsaw'}</small>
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
              onChange={(event) => {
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
              Warsaw airport
            </label>
            <select
              id="flight-airport"
              className="text-input"
              value={airport}
              onChange={(event) => setAirport(event.target.value as WarsawAirportCode)}
            >
              {AIRPORT_CODES.map((code) => (
                <option key={code} value={code}>
                  {AIRPORTS[code].shortName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="flight-city">
            {isIncoming ? 'From — city or airport' : 'To — city or airport'}
          </label>
          <input
            id="flight-city"
            className="text-input"
            type="text"
            value={city}
            onChange={(event) => {
              setCity(event.target.value);
              clearError('city');
            }}
            placeholder={isIncoming ? 'e.g. London Heathrow (LHR)' : 'e.g. Gdańsk (GDN)'}
            autoComplete="off"
            maxLength={80}
            aria-invalid={Boolean(errors.city)}
            aria-describedby={errors.city ? 'flight-city-error' : undefined}
          />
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
              onChange={(event) => {
                setDate(event.target.value);
                clearError('date');
              }}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'flight-date-error' : undefined}
            />
            {errors.date ? (
              <p className="field-error" id="flight-date-error">
                {errors.date}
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
              onChange={(event) => {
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
              onChange={(event) => {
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
            onChange={(event) => setNotes(event.target.value)}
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
