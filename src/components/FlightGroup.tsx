/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarDays, Clock, Info, Pencil, PlaneLanding, PlaneTakeoff, Plus, StickyNote, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { useCity } from '../cities/CityContext';
import type { CityAirport } from '../cities/types';
import { formatFlightDate } from '../lib/dates';
import { DIRECTION_LABELS, formatFlightRoute, formatFlightTimes, getAirport, sortFlights } from '../lib/flights';
import { pluralize } from '../lib/format';
import type { Flight, FlightDirection } from '../types';

interface FlightGroupProps {
    direction: FlightDirection;
    flights: Flight[];
    readOnly?: boolean;
    onAdd?: (direction: FlightDirection) => void;
    onEdit?: (flight: Flight) => void;
    onRemove?: (flightId: string) => void;
}

interface FlightCardProps {
    flight: Flight;
    label: string;
    airports: CityAirport[];
    readOnly: boolean;
    onEdit?: ((flight: Flight) => void) | undefined;
    onRemove?: ((flightId: string) => void) | undefined;
}

interface FlightCardToolsProps {
    flight: Flight;
    label: string;
    onEdit?: ((flight: Flight) => void) | undefined;
    onRemove?: ((flightId: string) => void) | undefined;
}

function FlightCardTools({ flight, label, onEdit, onRemove }: FlightCardToolsProps): ReactNode {
    if (!onEdit && !onRemove) return null;
    return (
        <div className="flight-card__tools">
            {onEdit ? (
                <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    onClick={() => onEdit(flight)}
                    aria-label={`Edit ${label.toLowerCase()} flight ${flight.flightNumber}`}
                    title="Edit flight"
                >
                    <Pencil size={15} aria-hidden="true" />
                </button>
            ) : null}
            {onRemove ? (
                <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    onClick={() => onRemove(flight.id)}
                    aria-label={`Remove ${label.toLowerCase()} flight ${flight.flightNumber}`}
                    title="Remove flight"
                >
                    <X size={16} aria-hidden="true" />
                </button>
            ) : null}
        </div>
    );
}

function flightStatusLabel(count: number, isIncoming: boolean, cityName: string): string {
    if (count > 0) return `${pluralize(count, 'flight', 'flights')} saved`;
    return isIncoming ? `Your arrival in ${cityName}` : 'Your flight home';
}

function flightEmptyText(readOnly: boolean, isIncoming: boolean, label: string): string {
    if (readOnly) return `No ${label.toLowerCase()} flights included.`;
    return isIncoming
        ? 'Add your arrival flight so the airport, date and time are easy to find on the day.'
        : 'Add your return flight to keep the whole trip in one place.';
}

interface FlightGroupAddButtonProps {
    direction: FlightDirection;
    label: string;
    onAdd?: ((direction: FlightDirection) => void) | undefined;
}

function FlightGroupAddButton({ direction, label, onAdd }: FlightGroupAddButtonProps): ReactNode {
    if (!onAdd) return null;
    return (
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onAdd(direction)}>
            <Plus size={15} aria-hidden="true" />
            Add {label.toLowerCase()}
        </button>
    );
}

function FlightCard({ flight, label, airports, readOnly, onEdit, onRemove }: FlightCardProps): ReactNode {
    const Icon = flight.direction === 'incoming' ? PlaneLanding : PlaneTakeoff;
    const airport = getAirport(airports, flight.airport);
    const airportName = airport ? airport.name : flight.airport;
    const transfer = airport ? airport.transfer : '';
    return (
        <li>
            <article className={`flight-card flight-card--${flight.direction}`}>
                <div className="flight-card__top">
                    <div className="flight-card__badges">
                        <span className="flight-badge">
                            <Icon size={13} aria-hidden="true" />
                            {label}
                        </span>
                        <span className="flight-date">
                            <CalendarDays size={13} aria-hidden="true" />
                            {formatFlightDate(flight.date)}
                        </span>
                    </div>
                    {readOnly ? null : (
                        <FlightCardTools flight={flight} label={label} onEdit={onEdit} onRemove={onRemove} />
                    )}
                </div>

                <div className="flight-card__main">
                    <span className="flight-card__number">{flight.flightNumber}</span>
                    <span className="flight-card__airport" aria-label={airportName}>
                        {flight.airport}
                    </span>
                </div>
                <p className="flight-card__route">{formatFlightRoute(flight, airports, airport)}</p>
                <p className="flight-card__times">
                    <Clock size={14} aria-hidden="true" />
                    <span>{formatFlightTimes(flight)}</span>
                    <span className="flight-card__tz">local times</span>
                </p>

                {flight.notes ? (
                    <p className="flight-card__notes">
                        <StickyNote size={13} aria-hidden="true" />
                        <span>{flight.notes}</span>
                    </p>
                ) : null}

                <p className="flight-card__transfer">
                    <Info size={13} aria-hidden="true" />
                    <span>{transfer}</span>
                </p>
            </article>
        </li>
    );
}

export function FlightGroup({
    direction,
    flights,
    readOnly = false,
    onAdd,
    onEdit,
    onRemove,
}: FlightGroupProps): ReactNode {
    const city = useCity();
    const isIncoming = direction === 'incoming';
    const Icon = isIncoming ? PlaneLanding : PlaneTakeoff;
    const label = DIRECTION_LABELS[direction];
    const heading = isIncoming ? `Flights to ${city.name}` : `Flights from ${city.name}`;
    const sorted = sortFlights(flights.filter(flight => flight.direction === direction));
    const statusLabel = flightStatusLabel(sorted.length, isIncoming, city.name);
    const emptyText = flightEmptyText(readOnly, isIncoming, label);

    return (
        <section
            className={`flight-group flight-group--${direction}`}
            aria-labelledby={`flight-group-${direction}-heading`}
        >
            <div className="flight-group__head">
                <div className="flight-group__title">
                    <span className="flight-group__icon" aria-hidden="true">
                        <Icon size={18} />
                    </span>
                    <div>
                        <h3 id={`flight-group-${direction}-heading`}>
                            {label} <span>· {heading}</span>
                        </h3>
                        <p>{statusLabel}</p>
                    </div>
                </div>
                {readOnly ? null : <FlightGroupAddButton direction={direction} label={label} onAdd={onAdd} />}
            </div>

            {sorted.length === 0 ? (
                <div className="flight-empty">{emptyText}</div>
            ) : (
                <ul className="flight-list">
                    {sorted.map(flight => (
                        <FlightCard
                            key={flight.id}
                            flight={flight}
                            label={label}
                            airports={city.airports}
                            readOnly={readOnly}
                            onEdit={onEdit}
                            onRemove={onRemove}
                        />
                    ))}
                </ul>
            )}
        </section>
    );
}
