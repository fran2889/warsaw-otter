import { LoaderCircle } from 'lucide-react';
import { lazy, type MouseEvent, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';

import { CityProvider, useCity } from './cities/CityContext';
import { CITY_META, loadCity } from './cities/registry';
import type { City, CityMeta } from './cities/types';
import { AppHeader } from './components/AppHeader';
import { FlightDialog } from './components/FlightDialog';
import { HotelDialog } from './components/HotelDialog';
import { InstallPrompt } from './components/InstallPrompt';
import { PlaceDetailDialog } from './components/PlaceDetailDialog';
import { ScheduleDialog } from './components/ScheduleDialog';
import { Toast } from './components/Toast';
import { TripDatesDialog } from './components/TripDatesDialog';
import { useAppRoute } from './hooks/useAppRoute';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePersistentState } from './hooks/usePersistentState';
import {
    DEFAULT_EXCHANGE_RATE,
    fetchLatestExchangeRate,
    isExchangeRateStale,
    sanitizeCurrencyPref,
    sanitizeExchangeRate,
} from './lib/currency';
import { formatDayReference, formatTripDateRange, sanitizeTripDates } from './lib/dates';
import {
    DIRECTION_LABELS,
    type FlightDraft,
    nextFlightId,
    sanitizeFlights,
    sortFlights,
    suggestTripDatesFromFlights,
} from './lib/flights';
import { reverseGeocode } from './lib/geocoding';
import { registerServiceWorker } from './lib/pwa';
import { isCuratedPlan, nextEntryId, sanitizeFavourites, sanitizeSchedule, sortSchedule } from './lib/schedule';
import { cityStorageKeys, GLOBAL_STORAGE_KEYS, sanitizeHotel } from './lib/storage';
import { APP_VERSION } from './lib/version';
import { EssentialsPage } from './pages/EssentialsPage';
import { ExplorePage } from './pages/ExplorePage';
import { PlanPage } from './pages/PlanPage';
import { TripPage } from './pages/TripPage';
import type {
    Currency,
    DayId,
    ExchangeRate,
    ExploreFilters,
    Flight,
    FlightDirection,
    Hotel,
    ScheduleEntry,
    TabId,
    ToastMessage,
    TripDates,
} from './types';

const INITIAL_FILTERS: ExploreFilters = {
    category: 'all',
    freeOnly: false,
    favouritesOnly: false,
    query: '',
};

// Leaflet, marker clustering and map logic load only when the Map tab is opened.
const MapPage = lazy(async () => import('./pages/MapPage').then(module => ({ default: module.MapPage })));

interface GuideAppProps {
    tab: TabId;
    navigate: (tab: TabId) => void;
    cityMetas: CityMeta[];
    onSelectCity: (cityId: string) => void;
}

type ToastOptions = Pick<ToastMessage, 'persistent' | 'durationMs'>;

function GuideApp({ tab, navigate, cityMetas, onSelectCity }: GuideAppProps) {
    const city = useCity();
    const keys = cityStorageKeys(city.id);
    const online = useOnlineStatus();

    const [favourites, setFavourites] = usePersistentState<string[]>(keys.favourites, [], value =>
        sanitizeFavourites(value, city.placesById)
    );
    const [schedule, setSchedule] = usePersistentState<ScheduleEntry[]>(keys.schedule, city.defaultSchedule, value =>
        sanitizeSchedule(value, city.placesById)
    );
    const [hotel, setHotel] = usePersistentState<Hotel | null>(keys.hotel, null, sanitizeHotel);
    const [flights, setFlights] = usePersistentState<Flight[]>(keys.flights, [], value =>
        sanitizeFlights(value, city.airports)
    );
    const [tripDates, setTripDates] = usePersistentState<TripDates | null>(keys.tripDates, null, sanitizeTripDates);
    const [currency, setCurrency] = usePersistentState<Currency>(
        GLOBAL_STORAGE_KEYS.currency,
        city.currency.code,
        sanitizeCurrencyPref
    );
    const [exchangeRate, setExchangeRate] = usePersistentState<ExchangeRate>(
        GLOBAL_STORAGE_KEYS.exchangeRate,
        DEFAULT_EXCHANGE_RATE,
        sanitizeExchangeRate
    );
    const [filters, setFilters] = useState<ExploreFilters>(INITIAL_FILTERS);
    const [essentialsSection, setEssentialsSection] = useState<string | null>(null);
    const [exploreSearchRequest, setExploreSearchRequest] = useState(0);

    const [detailPlaceId, setDetailPlaceId] = useState<string | null>(null);
    const [scheduleTargetId, setScheduleTargetId] = useState<string | null>(null);
    const [hotelDialogOpen, setHotelDialogOpen] = useState(false);
    const [tripDatesDialogOpen, setTripDatesDialogOpen] = useState(false);
    const [flightDialog, setFlightDialog] = useState<{
        direction: FlightDirection;
        flightId: string | null;
    } | null>(null);
    const [pickHotelMode, setPickHotelMode] = useState(false);
    const [pinningHotel, setPinningHotel] = useState(false);
    const [mapFocusId, setMapFocusId] = useState<string | null>(null);

    const [toast, setToast] = useState<ToastMessage | null>(null);
    const toastCounter = useRef(0);
    const pickSessionRef = useRef(0);

    const showToast = useCallback((text: string, action?: ToastMessage['action'], options?: ToastOptions) => {
        toastCounter.current += 1;
        setToast({ id: toastCounter.current, text, action, ...options });
    }, []);

    const dismissToast = useCallback(() => setToast(null), []);

    // Register the service worker once in production so the app works offline.
    // New releases wait for the user to reload instead of taking over silently.
    useEffect(() => {
        registerServiceWorker({
            onOfflineReady() {
                showToast('Offline ready — this guide and your plan now work without a signal.', undefined, {
                    durationMs: 2500,
                });
            },
            onUpdateAvailable(reload) {
                showToast('A new version is available.', { label: 'Reload', onClick: reload }, { persistent: true });
            },
        });
    }, [showToast]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
    }, [tab]);

    // Refresh the single stored EUR→PLN rate at most once per calendar day,
    // and only when euro display is actually selected. A failed refresh
    // (offline) silently keeps the last stored rate.
    useEffect(() => {
        if (currency !== 'EUR' || !isExchangeRateStale(exchangeRate)) return;
        let cancelled = false;
        fetchLatestExchangeRate()
            .then(latest => {
                if (!cancelled && latest) setExchangeRate(latest);
            })
            .catch(() => {
                // fetchLatestExchangeRate already swallows source failures.
            });
        return () => {
            cancelled = true;
        };
    }, [currency, exchangeRate, setExchangeRate]);

    const openHotelDialog = useCallback(() => setHotelDialogOpen(true), []);
    const closeHotelDialog = useCallback(() => setHotelDialogOpen(false), []);
    const openTripDatesDialog = useCallback(() => setTripDatesDialogOpen(true), []);
    const closeTripDatesDialog = useCallback(() => setTripDatesDialogOpen(false), []);
    const openDetails = useCallback((placeId: string) => setDetailPlaceId(placeId), []);
    const closeDetails = useCallback(() => setDetailPlaceId(null), []);
    const clearEssentialsSection = useCallback(() => setEssentialsSection(null), []);
    const openExploreSearch = useCallback(() => {
        setExploreSearchRequest(request => request + 1);
        navigate('explore');
    }, [navigate]);
    const handleExploreSearchHandled = useCallback(() => setExploreSearchRequest(0), []);

    const toggleFavourite = useCallback(
        (placeId: string) => {
            const place = city.placesById[placeId];
            if (!place) return;

            if (favourites.includes(placeId)) {
                setFavourites(favourites.filter(id => id !== placeId));
                showToast(`Removed ${place.name} from favourites`, {
                    label: 'Undo',
                    onClick: () =>
                        setFavourites(previous => (previous.includes(placeId) ? previous : [...previous, placeId])),
                });
            } else {
                setFavourites([...favourites, placeId]);
                showToast(`${place.name} saved to favourites`, {
                    label: 'View favourites',
                    onClick: () => {
                        setFilters({
                            category: 'all',
                            freeOnly: false,
                            favouritesOnly: true,
                            query: '',
                        });
                        navigate('explore');
                    },
                });
            }
        },
        [favourites, navigate, setFavourites, showToast]
    );

    const openSchedule = useCallback((placeId: string) => {
        setScheduleTargetId(placeId);
    }, []);

    const saveSchedule = useCallback(
        (placeId: string, day: DayId, time: string) => {
            const place = city.placesById[placeId];
            if (!place) return;

            const existing = schedule.find(entry => entry.placeId === placeId);
            const dayReference = formatDayReference(day, tripDates);
            if (existing) {
                setSchedule(schedule.map(entry => (entry.placeId === placeId ? { ...entry, day, time } : entry)));
                showToast(`${place.name} moved to ${dayReference} at ${time}`, {
                    label: 'View plan',
                    onClick: () => navigate('plan'),
                });
            } else {
                const newEntry: ScheduleEntry = { id: nextEntryId(), placeId, day, time };
                setSchedule(sortSchedule([...schedule, newEntry]));
                showToast(`${place.name} added to ${dayReference} at ${time}`, {
                    label: 'View plan',
                    onClick: () => navigate('plan'),
                });
            }
            setScheduleTargetId(null);
            // Return from the nested schedule dialog to the page so its toast action is reachable.
            setDetailPlaceId(null);
        },
        [navigate, schedule, setSchedule, showToast, tripDates]
    );

    const removeEntry = useCallback(
        (entryId: string) => {
            const entry = schedule.find(item => item.id === entryId);
            if (!entry) return;
            const place = city.placesById[entry.placeId];

            setSchedule(schedule.filter(item => item.id !== entryId));
            setScheduleTargetId(current => (current === entry.placeId ? null : current));
            showToast(`Removed ${place?.name ?? 'stop'} from your plan`, {
                label: 'Undo',
                onClick: () =>
                    setSchedule(previous =>
                        previous.some(item => item.id === entry.id) ? previous : sortSchedule([...previous, entry])
                    ),
            });
        },
        [schedule, setSchedule, showToast]
    );

    const resetPlan = useCallback(() => {
        if (isCuratedPlan(schedule, city.defaultSchedule)) return;
        const previous = schedule;
        setSchedule(city.defaultSchedule.map(entry => ({ ...entry })));
        showToast('Plan reset to the curated starter plan', {
            label: 'Undo',
            onClick: () => setSchedule(previous),
        });
    }, [city.defaultSchedule, schedule, setSchedule, showToast]);

    const saveTripDates = useCallback(
        (dates: TripDates) => {
            setTripDates(dates);
            setTripDatesDialogOpen(false);
            showToast(`Trip dates set: ${formatTripDateRange(dates.startDate, dates.endDate)}`);
        },
        [setTripDates, showToast]
    );

    const clearTripDates = useCallback(() => {
        const previous = tripDates;
        setTripDates(null);
        setTripDatesDialogOpen(false);
        showToast(
            'Trip dates cleared',
            previous ? { label: 'Undo', onClick: () => setTripDates(previous) } : undefined
        );
    }, [setTripDates, showToast, tripDates]);

    const useFlightDatesForTrip = useCallback(() => {
        const suggestion = suggestTripDatesFromFlights(flights);
        if (!suggestion) return;
        setTripDates(suggestion);
        showToast(`Trip dates set from flights: ${formatTripDateRange(suggestion.startDate, suggestion.endDate)}`);
    }, [flights, setTripDates, showToast]);

    const saveHotel = useCallback(
        (nextHotel: Hotel) => {
            setHotel(nextHotel);
            setHotelDialogOpen(false);
            setPickHotelMode(false);
            setPinningHotel(false);
            showToast(`Hotel pinned: ${nextHotel.name}`, {
                label: 'Open map',
                onClick: () => navigate('map'),
            });
        },
        [navigate, setHotel, showToast]
    );

    const removeHotel = useCallback(() => {
        const previous = hotel;
        setHotel(null);
        setHotelDialogOpen(false);
        showToast('Hotel removed', previous ? { label: 'Undo', onClick: () => setHotel(previous) } : undefined);
    }, [hotel, setHotel, showToast]);

    const openFlightDialog = useCallback((direction: FlightDirection, flightId?: string) => {
        setFlightDialog({ direction, flightId: flightId ?? null });
    }, []);

    const closeFlightDialog = useCallback(() => setFlightDialog(null), []);

    const saveFlight = useCallback(
        (draft: FlightDraft, flightId?: string) => {
            if (flightId) {
                setFlights(flights.map(flight => (flight.id === flightId ? { ...draft, id: flightId } : flight)));
                showToast(`${DIRECTION_LABELS[draft.direction]} flight ${draft.flightNumber} updated`);
            } else {
                setFlights(sortFlights([...flights, { ...draft, id: nextFlightId() }]));
                showToast(`${DIRECTION_LABELS[draft.direction]} flight ${draft.flightNumber} saved`);
            }
            setFlightDialog(null);
        },
        [flights, setFlights, showToast]
    );

    const removeFlight = useCallback(
        (flightId: string) => {
            const existing = flights.find(flight => flight.id === flightId);
            if (!existing) return;
            setFlights(flights.filter(flight => flight.id !== flightId));
            setFlightDialog(current => (current?.flightId === flightId ? null : current));
            showToast(`Removed flight ${existing.flightNumber}`, {
                label: 'Undo',
                onClick: () =>
                    setFlights(previous =>
                        previous.some(flight => flight.id === existing.id)
                            ? previous
                            : sortFlights([...previous, existing])
                    ),
            });
        },
        [flights, setFlights, showToast]
    );

    const startPickOnMap = useCallback(() => {
        pickSessionRef.current += 1;
        setHotelDialogOpen(false);
        setPinningHotel(false);
        setPickHotelMode(true);
        setMapFocusId(null);
        navigate('map');
    }, [navigate]);

    const cancelPickOnMap = useCallback(() => {
        pickSessionRef.current += 1;
        setPickHotelMode(false);
        setPinningHotel(false);
    }, []);

    const pickCoordinate = useCallback(
        async (lat: number, lng: number) => {
            if (pinningHotel) return;
            const session = pickSessionRef.current;
            setPinningHotel(true);

            let nextHotel: Hotel;
            try {
                const result = await reverseGeocode(lat, lng);
                nextHotel = { name: result.name, address: result.address, lat, lng };
            } catch {
                nextHotel = {
                    name: 'Dropped pin',
                    address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                    lat,
                    lng,
                };
            }

            if (pickSessionRef.current !== session) return;
            setPinningHotel(false);
            saveHotel(nextHotel);
        },
        [pinningHotel, saveHotel]
    );

    const showOnMap = useCallback(
        (placeId: string) => {
            setDetailPlaceId(null);
            setMapFocusId(placeId);
            navigate('map');
        },
        [navigate]
    );

    const detailPlace = detailPlaceId ? city.placesById[detailPlaceId] : undefined;
    const scheduleTarget = scheduleTargetId ? city.placesById[scheduleTargetId] : undefined;
    const scheduleTargetEntry = scheduleTarget
        ? (schedule.find(entry => entry.placeId === scheduleTarget.id) ?? null)
        : null;
    const editingFlight = flightDialog?.flightId
        ? (flights.find(flight => flight.id === flightDialog.flightId) ?? null)
        : null;

    const skipToContent = (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        const main = document.getElementById('main-content');
        if (!main) return;
        main.focus({ preventScroll: true });
        main.scrollIntoView({ block: 'start' });
    };

    let page: ReactNode;
    if (tab === 'map') {
        page = (
            <Suspense
                fallback={
                    <div className="page-loading" role="status">
                        <LoaderCircle size={20} className="spin" aria-hidden="true" />
                        Loading the map…
                    </div>
                }
            >
                <MapPage
                    favourites={favourites}
                    schedule={schedule}
                    tripDates={tripDates}
                    hotel={hotel}
                    currency={currency}
                    exchangeRate={exchangeRate}
                    pickMode={pickHotelMode}
                    pinning={pinningHotel}
                    initialPlaceId={mapFocusId}
                    onToggleFavourite={toggleFavourite}
                    onSchedule={openSchedule}
                    onOpenDetails={openDetails}
                    onOpenTrip={() => navigate('trip')}
                    onOpenHotelDialog={openHotelDialog}
                    onCancelPick={cancelPickOnMap}
                    onPickCoordinate={(lat, lng) => {
                        void pickCoordinate(lat, lng);
                    }}
                />
            </Suspense>
        );
    } else if (tab === 'trip') {
        page = (
            <TripPage
                hotel={hotel}
                flights={flights}
                tripDates={tripDates}
                onOpenHotelDialog={openHotelDialog}
                onPickOnMap={startPickOnMap}
                onEditTripDates={openTripDatesDialog}
                onUseFlightDates={useFlightDatesForTrip}
                onAddFlight={direction => openFlightDialog(direction)}
                onEditFlight={flight => openFlightDialog(flight.direction, flight.id)}
                onRemoveFlight={removeFlight}
                onOpenPlaceDetails={openDetails}
                navigate={navigate}
            />
        );
    } else if (tab === 'plan') {
        page = (
            <PlanPage
                schedule={schedule}
                tripDates={tripDates}
                hotel={hotel}
                flights={flights}
                currency={currency}
                exchangeRate={exchangeRate}
                onOpenSchedule={openSchedule}
                onRemoveEntry={removeEntry}
                onResetPlan={resetPlan}
                onEditTripDates={openTripDatesDialog}
                onOpenDetails={openDetails}
                onExploreSearch={openExploreSearch}
                navigate={navigate}
            />
        );
    } else if (tab === 'essentials') {
        page = (
            <EssentialsPage
                currency={currency}
                exchangeRate={exchangeRate}
                focusSection={essentialsSection}
                onFocusSectionHandled={clearEssentialsSection}
            />
        );
    } else {
        page = (
            <ExplorePage
                favourites={favourites}
                schedule={schedule}
                tripDates={tripDates}
                hotel={hotel}
                currency={currency}
                exchangeRate={exchangeRate}
                filters={filters}
                onFiltersChange={setFilters}
                focusSearchRequest={exploreSearchRequest}
                onFocusSearchHandled={handleExploreSearchHandled}
                onToggleFavourite={toggleFavourite}
                onSchedule={openSchedule}
                onOpenDetails={openDetails}
                navigate={navigate}
            />
        );
    }

    return (
        <div className="app-shell">
            <a className="skip-link" href="#main-content" onClick={skipToContent}>
                Skip to main content
            </a>

            <AppHeader
                tab={tab}
                navigate={navigate}
                plannedCount={schedule.length}
                online={online}
                currency={currency}
                exchangeRate={exchangeRate}
                onCurrencyChange={setCurrency}
                cityMetas={cityMetas}
                onSelectCity={onSelectCity}
            />

            <main id="main-content" className="site-main" tabIndex={-1}>
                {page}
            </main>

            <footer className="site-footer">
                <div className="site-footer__inner">
                    <div className="site-footer__brand">
                        <strong>Warsaw Otter</strong>
                        <span>{city.copy.footer}</span>
                    </div>
                    <p className="site-footer__meta">
                        Prices &amp; hours checked December 2026 · App v{APP_VERSION} · Map data © OpenStreetMap
                        contributors ·{' '}
                        <button
                            type="button"
                            className="footer-link"
                            onClick={() => {
                                setEssentialsSection('sources-heading');
                                navigate('essentials');
                            }}
                        >
                            Sources &amp; verification
                        </button>
                    </p>
                    <InstallPrompt />
                </div>
            </footer>

            {detailPlace ? (
                <PlaceDetailDialog
                    key={detailPlace.id}
                    place={detailPlace}
                    isFavourite={favourites.includes(detailPlace.id)}
                    scheduleEntry={schedule.find(entry => entry.placeId === detailPlace.id) ?? null}
                    tripDates={tripDates}
                    hotel={hotel}
                    currency={currency}
                    exchangeRate={exchangeRate}
                    onClose={closeDetails}
                    onToggleFavourite={toggleFavourite}
                    onSchedule={openSchedule}
                    onShowOnMap={showOnMap}
                />
            ) : null}

            {scheduleTarget ? (
                <ScheduleDialog
                    key={`${scheduleTarget.id}-${scheduleTargetEntry?.id ?? 'new'}`}
                    place={scheduleTarget}
                    existingEntry={scheduleTargetEntry}
                    allEntries={schedule}
                    tripDates={tripDates}
                    currency={currency}
                    exchangeRate={exchangeRate}
                    onClose={() => setScheduleTargetId(null)}
                    onSave={(day, time) => saveSchedule(scheduleTarget.id, day, time)}
                    onRemove={() => {
                        if (scheduleTargetEntry) removeEntry(scheduleTargetEntry.id);
                    }}
                />
            ) : null}

            <HotelDialog
                open={hotelDialogOpen}
                hotel={hotel}
                onClose={closeHotelDialog}
                onSave={saveHotel}
                onRemove={removeHotel}
                onPickOnMap={startPickOnMap}
            />

            <TripDatesDialog
                open={tripDatesDialogOpen}
                tripDates={tripDates}
                onClose={closeTripDatesDialog}
                onSave={saveTripDates}
                onClear={clearTripDates}
            />

            {flightDialog ? (
                <FlightDialog
                    key={`${flightDialog.flightId ?? 'new'}-${flightDialog.direction}`}
                    initialDirection={flightDialog.direction}
                    flight={editingFlight}
                    onClose={closeFlightDialog}
                    onSave={saveFlight}
                    onDelete={removeFlight}
                />
            ) : null}

            <Toast toast={toast} onDismiss={dismissToast} />
        </div>
    );
}

export default function App() {
    const { cityId, tab, navigate, selectCity } = useAppRoute();
    const [city, setCity] = useState<City | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        setCity(null);
        setFailed(false);
        loadCity(cityId)
            .then(loaded => {
                if (!cancelled) setCity(loaded);
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [cityId]);

    useEffect(() => {
        if (city) document.title = `${city.name} guide · Warsaw Otter`;
    }, [city]);

    if (failed) {
        return (
            <div className="page-loading" role="alert">
                Couldn’t load the city guide. Try reloading the page.
            </div>
        );
    }

    if (!city) {
        return (
            <div className="page-loading" role="status">
                <LoaderCircle size={20} className="spin" aria-hidden="true" />
                Loading the guide…
            </div>
        );
    }

    return (
        <CityProvider city={city}>
            <GuideApp key={city.id} tab={tab} navigate={navigate} cityMetas={CITY_META} onSelectCity={selectCity} />
        </CityProvider>
    );
}
