import { CalendarDays, Clock, Info, Pencil, PlaneLanding, PlaneTakeoff, Plus, StickyNote, X } from 'lucide-react';

import { useCity } from '../cities/CityContext';
import {
    DIRECTION_LABELS,
    formatFlightDate,
    formatFlightRoute,
    formatFlightTimes,
    getAirport,
    sortFlights,
} from '../lib/flights';
import { pluralize } from '../lib/format';
import type { Flight, FlightDirection } from '../types';

interface FlightGroupProps {
    direction: FlightDirection;
    flights: Flight[];
    onAdd: (direction: FlightDirection) => void;
    onEdit: (flight: Flight) => void;
    onRemove: (flightId: string) => void;
}

export function FlightGroup({ direction, flights, onAdd, onEdit, onRemove }: FlightGroupProps) {
    const city = useCity();
    const isIncoming = direction === 'incoming';
    const Icon = isIncoming ? PlaneLanding : PlaneTakeoff;
    const label = DIRECTION_LABELS[direction];
    const heading = isIncoming ? `Flights to ${city.name}` : `Flights from ${city.name}`;
    const sorted = sortFlights(flights.filter(flight => flight.direction === direction));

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
                        <p>
                            {sorted.length > 0
                                ? `${pluralize(sorted.length, 'flight', 'flights')} saved`
                                : isIncoming
                                  ? `Your arrival in ${city.name}`
                                  : 'Your flight home'}
                        </p>
                    </div>
                </div>
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => onAdd(direction)}>
                    <Plus size={15} aria-hidden="true" />
                    Add {label.toLowerCase()}
                </button>
            </div>

            {sorted.length === 0 ? (
                <div className="flight-empty">
                    {isIncoming
                        ? 'Add your arrival flight so the airport, date and time are easy to find on the day.'
                        : 'Add your return flight to keep the whole trip in one place.'}
                </div>
            ) : (
                <ul className="flight-list">
                    {sorted.map(flight => (
                        <li key={flight.id}>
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
                                    <div className="flight-card__tools">
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn--sm"
                                            onClick={() => onEdit(flight)}
                                            aria-label={`Edit ${label.toLowerCase()} flight ${flight.flightNumber}`}
                                            title="Edit flight"
                                        >
                                            <Pencil size={15} aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            className="icon-btn icon-btn--sm"
                                            onClick={() => onRemove(flight.id)}
                                            aria-label={`Remove ${label.toLowerCase()} flight ${flight.flightNumber}`}
                                            title="Remove flight"
                                        >
                                            <X size={16} aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>

                                <div className="flight-card__main">
                                    <span className="flight-card__number">{flight.flightNumber}</span>
                                    <span
                                        className="flight-card__airport"
                                        aria-label={getAirport(city.airports, flight.airport)?.name ?? flight.airport}
                                    >
                                        {flight.airport}
                                    </span>
                                </div>
                                <p className="flight-card__route">{formatFlightRoute(flight, city.airports)}</p>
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
                                    <span>{getAirport(city.airports, flight.airport)?.transfer ?? ''}</span>
                                </p>
                            </article>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
