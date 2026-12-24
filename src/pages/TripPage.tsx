import { CalendarRange, Info, Luggage, PlaneLanding, PlaneTakeoff } from 'lucide-react';
import { type CSSProperties, useMemo } from 'react';

import { useCity } from '../cities/CityContext';
import { FlightGroup } from '../components/FlightGroup';
import { HotelCard } from '../components/HotelCard';
import { CATEGORY_META } from '../lib/categories';
import { formatTripDateRange, formatTripLength } from '../lib/dates';
import { suggestTripDatesFromFlights } from '../lib/flights';
import { pluralize } from '../lib/format';
import { distanceFromHotel } from '../lib/itinerary';
import type { Flight, FlightDirection, Hotel, TabId, TripDates } from '../types';

interface TripPageProps {
    hotel: Hotel | null;
    flights: Flight[];
    tripDates: TripDates | null;
    onOpenHotelDialog: () => void;
    onPickOnMap: () => void;
    onEditTripDates: () => void;
    onUseFlightDates: () => void;
    onAddFlight: (direction: FlightDirection) => void;
    onEditFlight: (flight: Flight) => void;
    onRemoveFlight: (flightId: string) => void;
    onOpenPlaceDetails: (placeId: string) => void;
    navigate: (tab: TabId) => void;
}

export function TripPage({
    hotel,
    flights,
    tripDates,
    onOpenHotelDialog,
    onPickOnMap,
    onEditTripDates,
    onUseFlightDates,
    onAddFlight,
    onEditFlight,
    onRemoveFlight,
    onOpenPlaceDetails,
    navigate,
}: TripPageProps) {
    const city = useCity();
    const nearPlaces = useMemo(() => {
        if (!hotel) return [];
        return city.places
            .flatMap(place => {
                const distance = distanceFromHotel(hotel, place);
                return distance ? [{ place, distance }] : [];
            })
            .sort((a, b) => a.distance.km - b.distance.km)
            .slice(0, 3);
    }, [hotel, city.places]);

    const incomingCount = flights.filter(flight => flight.direction === 'incoming').length;
    const outgoingCount = flights.filter(flight => flight.direction === 'outgoing').length;
    const flightDateSuggestion = useMemo(() => suggestTripDatesFromFlights(flights), [flights]);
    const flightDatesMatchTrip =
        tripDates !== null &&
        flightDateSuggestion?.startDate === tripDates.startDate &&
        flightDateSuggestion?.endDate === tripDates.endDate;

    return (
        <div className="page trip-page">
            <header className="page-head">
                <p className="eyebrow">
                    <Luggage size={14} aria-hidden="true" />
                    Your trip
                </p>
                <h1>Stay &amp; flights</h1>
                <p className="page-head__lede">
                    Pin your hotel and keep your incoming and outgoing flights together — saved on this device and
                    available offline.
                </p>
            </header>

            <div className="trip-summary" aria-label="Trip at a glance">
                <div className="trip-summary__item">
                    <span className="trip-summary__icon" aria-hidden="true">
                        <PlaneLanding size={17} />
                    </span>
                    <div>
                        <span>Incoming</span>
                        <strong>{pluralize(incomingCount, 'flight', 'flights')}</strong>
                    </div>
                </div>
                <div className="trip-summary__item">
                    <span className="trip-summary__icon trip-summary__icon--out" aria-hidden="true">
                        <PlaneTakeoff size={17} />
                    </span>
                    <div>
                        <span>Outgoing</span>
                        <strong>{pluralize(outgoingCount, 'flight', 'flights')}</strong>
                    </div>
                </div>
                <div className="trip-summary__item">
                    <span className="trip-summary__icon trip-summary__icon--base" aria-hidden="true">
                        <Luggage size={17} />
                    </span>
                    <div>
                        <span>Hotel</span>
                        <strong>{hotel ? 'Pinned' : 'Not added yet'}</strong>
                    </div>
                </div>
                <div className="trip-summary__item">
                    <span className="trip-summary__icon trip-summary__icon--dates" aria-hidden="true">
                        <CalendarRange size={17} />
                    </span>
                    <div>
                        <span>Dates</span>
                        <strong>
                            {tripDates ? formatTripDateRange(tripDates.startDate, tripDates.endDate) : 'Not set yet'}
                        </strong>
                    </div>
                </div>
            </div>

            <div className="trip-dates-card">
                <span className="base-link-card__icon" aria-hidden="true">
                    <CalendarRange size={20} />
                </span>
                <div className="base-link-card__text">
                    <p className="eyebrow">Trip dates</p>
                    <p className="base-link-card__title">
                        {tripDates
                            ? `${formatTripDateRange(tripDates.startDate, tripDates.endDate)} · ${formatTripLength(tripDates)}`
                            : `When are you in ${city.name}?`}
                    </p>
                    <p className="base-link-card__sub">
                        {tripDates
                            ? 'Your Plan shows each day by calendar date, with weekday closure and free-entry hints.'
                            : 'Set a first and last day to schedule stops by date and get weekday closure warnings.'}
                    </p>
                </div>
                <div className="trip-date-actions">
                    {flightDatesMatchTrip ? <span className="trip-date-card__match">Matches your flights</span> : null}
                    {flightDateSuggestion && !flightDatesMatchTrip ? (
                        <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={onUseFlightDates}
                            aria-label={`Use flight dates: ${formatTripDateRange(
                                flightDateSuggestion.startDate,
                                flightDateSuggestion.endDate
                            )}`}
                        >
                            <PlaneLanding size={15} aria-hidden="true" />
                            Use flight dates
                        </button>
                    ) : null}
                    <button type="button" className="btn btn--secondary btn--sm" onClick={onEditTripDates}>
                        <CalendarRange size={15} aria-hidden="true" />
                        {tripDates ? 'Edit dates' : 'Set dates'}
                    </button>
                </div>
            </div>

            <div className="trip-layout">
                <section className="trip-panel" aria-labelledby="trip-hotel-heading">
                    <div className="trip-panel__head">
                        <div>
                            <p className="eyebrow">Hotel</p>
                            <h2 id="trip-hotel-heading">Where you’re staying</h2>
                        </div>
                    </div>

                    <HotelCard
                        hotel={hotel}
                        onOpenDialog={onOpenHotelDialog}
                        onPickOnMap={onPickOnMap}
                        onShowOnMap={hotel ? () => navigate('map') : undefined}
                    />

                    {hotel && nearPlaces.length > 0 ? (
                        <div className="nearby-card">
                            <h3>Closest places to your base</h3>
                            <ul className="nearby-list">
                                {nearPlaces.map(({ place, distance }) => {
                                    const meta = CATEGORY_META[place.category];
                                    const Icon = meta.icon;
                                    const style = { background: meta.soft, color: meta.ink } as CSSProperties;
                                    return (
                                        <li key={place.id}>
                                            <button
                                                type="button"
                                                className="nearby-item"
                                                onClick={() => onOpenPlaceDetails(place.id)}
                                            >
                                                <span className="nearby-item__icon" style={style} aria-hidden="true">
                                                    <Icon size={15} />
                                                </span>
                                                <span className="nearby-item__text">
                                                    <strong>{place.name}</strong>
                                                    <small>
                                                        {meta.label} · {place.area}
                                                    </small>
                                                </span>
                                                <span className="nearby-item__distance">
                                                    {distance.walkable
                                                        ? `${distance.minutes} min walk`
                                                        : `${distance.km.toFixed(1)} km`}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ) : (
                        <p className="trip-hint">
                            Tip: {city.copy.hotelTip}. Your hotel pin appears on the map and every suggestion shows its
                            distance from your door.
                        </p>
                    )}
                </section>

                <section className="trip-panel trip-panel--flights" aria-labelledby="trip-flights-heading">
                    <div className="trip-panel__head">
                        <div>
                            <p className="eyebrow">Flights</p>
                            <h2 id="trip-flights-heading">Incoming &amp; outgoing</h2>
                        </div>
                        <p className="trip-panel__note">Add flights manually — times are local to each airport.</p>
                    </div>

                    <FlightGroup
                        direction="incoming"
                        flights={flights}
                        onAdd={onAddFlight}
                        onEdit={onEditFlight}
                        onRemove={onRemoveFlight}
                    />
                    <FlightGroup
                        direction="outgoing"
                        flights={flights}
                        onAdd={onAddFlight}
                        onEdit={onEditFlight}
                        onRemove={onRemoveFlight}
                    />

                    <p className="trip-flight-note">
                        <Info size={15} aria-hidden="true" />
                        <span>
                            {city.name} has{' '}
                            {city.airports.length === 1 ? 'one airport' : `${city.airports.length} airports`}:{' '}
                            {city.airports.map((airport, index) => (
                                <span key={airport.code}>
                                    {index > 0 ? '; ' : ''}
                                    <strong>{airport.shortName}</strong> {airport.blurb}
                                </span>
                            ))}
                            .{' '}
                            <button type="button" className="text-link" onClick={() => navigate('essentials')}>
                                Airport transfers
                            </button>
                        </span>
                    </p>
                </section>
            </div>
        </div>
    );
}
