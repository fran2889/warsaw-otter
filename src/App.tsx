/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { LoaderCircle } from 'lucide-react';
import { lazy, type MouseEvent, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';

import { CityProvider, useCity } from './cities/CityContext';
import { CITY_META, DEFAULT_CITY_ID, isKnownCityId, loadCity } from './cities/registry';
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
import { hotelFromCoordinates, reverseGeocode } from './lib/geocoding';
import { DEFAULT_EXPLORE_FILTERS } from './lib/placeFilters';
import { registerServiceWorker } from './lib/pwa';
import {
    getSuggestedSlot,
    matchedRecommendedDays,
    nextEntryId,
    recommendedDayIds,
    sanitizeFavourites,
    sanitizeSchedule,
    scheduleForDays,
    sortSchedule,
} from './lib/schedule';
import { mergeSharedTrip, type SharedTripData, type ShareMergeMode, type TripSnapshot } from './lib/share';
import { cityStorageKeys, GLOBAL_STORAGE_KEYS, sanitizeHotel } from './lib/storage';
import { getTabDocumentTitle } from './lib/tabs';
import { APP_VERSION } from './lib/version';
import { EssentialsPage } from './pages/EssentialsPage';
import { ExplorePage } from './pages/ExplorePage';
import { PlanPage } from './pages/PlanPage';
import { SharedTripPage } from './pages/SharedTripPage';
import { TripPage } from './pages/TripPage';
import type {
    Currency,
    DayId,
    ExchangeRate,
    ExploreFilters,
    Flight,
    FlightDirection,
    Hotel,
    Place,
    ScheduleEntry,
    TabId,
    ToastAction,
    ToastMessage,
    TripDates,
} from './types';

// Leaflet, marker clustering and map logic load only when the Map tab is opened.
const MapPage = lazy(async () => import('./pages/MapPage').then(module => ({ default: module.MapPage })));

interface GuideAppProps {
    tab: TabId | null;
    sharePayload: string | null;
    navigate: (tab: TabId) => void;
    cityMetas: CityMeta[];
    onSelectCity: (cityId: string) => void;
}

type ToastOptions = Pick<ToastMessage, 'persistent' | 'durationMs'>;

function normalizeToastActions(action: ToastAction | ToastAction[]): ToastAction[] {
    return Array.isArray(action) ? action : [action];
}

function findPlaceById(placesById: Record<string, Place>, placeId: string | null): Place | undefined {
    return placeId ? placesById[placeId] : undefined;
}

function findFlightById(flights: Flight[], flightId: string | null): Flight | null {
    if (!flightId) return null;
    return flights.find(flight => flight.id === flightId) ?? null;
}

function toastIdentity(toast: ToastMessage | null): number | string {
    return toast ? toast.id : 'dismissed';
}

function pageDocumentTitle(sharePayload: string | null, detailPlace: Place | undefined, tab: TabId | null): string {
    if (sharePayload !== null) return 'Shared trip';
    if (detailPlace) return detailPlace.name;
    return tab ? getTabDocumentTitle(tab) : 'Explore';
}

function UnknownShareCityPage(): ReactNode {
    return (
        <div className="app-shell">
            <main id="main-content" className="site-main">
                <div className="page shared-page">
                    <header className="page-head shared-head">
                        <p className="eyebrow">Shared trip</p>
                        <h1>This shared link can’t be opened</h1>
                        <p className="page-head__lede" role="alert">
                            This shared link is for a city that isn’t available in this version of Travel Otter.
                        </p>
                        <div className="shared-banner">
                            <a className="btn btn--primary" href={`#/${DEFAULT_CITY_ID}/explore`}>
                                Open the guide
                            </a>
                        </div>
                    </header>
                </div>
            </main>
        </div>
    );
}

interface DetailDialogOverlayProps {
    place: Place | undefined;
    favourites: string[];
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onClose: () => void;
    onToggleFavourite: (placeId: string) => void;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
    onShowOnMap: (placeId: string) => void;
}

function DetailDialogOverlay({
    place,
    favourites,
    schedule,
    tripDates,
    hotel,
    currency,
    exchangeRate,
    onClose,
    onToggleFavourite,
    onQuickAdd,
    onSchedule,
    onShowOnMap,
}: DetailDialogOverlayProps): ReactNode {
    if (!place) return null;
    return (
        <PlaceDetailDialog
            key={place.id}
            place={place}
            isFavourite={favourites.includes(place.id)}
            scheduleEntry={schedule.find(entry => entry.placeId === place.id) ?? null}
            tripDates={tripDates}
            hotel={hotel}
            currency={currency}
            exchangeRate={exchangeRate}
            onClose={onClose}
            onToggleFavourite={onToggleFavourite}
            onQuickAdd={onQuickAdd}
            onSchedule={onSchedule}
            onShowOnMap={onShowOnMap}
        />
    );
}

interface ScheduleDialogOverlayProps {
    place: Place | undefined;
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onClose: () => void;
    onSave: (placeId: string, day: DayId, time: string) => void;
    onRemoveEntry: (entryId: string) => void;
}

function ScheduleDialogOverlay({
    place,
    schedule,
    tripDates,
    currency,
    exchangeRate,
    onClose,
    onSave,
    onRemoveEntry,
}: ScheduleDialogOverlayProps): ReactNode {
    if (!place) return null;
    const entry = schedule.find(item => item.placeId === place.id) ?? null;
    return (
        <ScheduleDialog
            key={`${place.id}-${entry?.id ?? 'new'}`}
            place={place}
            existingEntry={entry}
            allEntries={schedule}
            tripDates={tripDates}
            currency={currency}
            exchangeRate={exchangeRate}
            onClose={onClose}
            onSave={(day, time) => onSave(place.id, day, time)}
            onRemove={() => {
                if (entry) onRemoveEntry(entry.id);
            }}
        />
    );
}

interface FlightDialogOverlayProps {
    flightDialog: { direction: FlightDirection; flightId: string | null } | null;
    flights: Flight[];
    tripDates: TripDates | null;
    onClose: () => void;
    onSave: (draft: FlightDraft, flightId?: string) => void;
    onDelete: (flightId: string) => void;
}

function FlightDialogOverlay({
    flightDialog,
    flights,
    tripDates,
    onClose,
    onSave,
    onDelete,
}: FlightDialogOverlayProps): ReactNode {
    if (!flightDialog) return null;
    const editingFlight = flightDialog.flightId ? findFlightById(flights, flightDialog.flightId) : null;
    return (
        <FlightDialog
            key={`${flightDialog.flightId ?? 'new'}-${flightDialog.direction}`}
            initialDirection={flightDialog.direction}
            tripDates={tripDates}
            flight={editingFlight}
            onClose={onClose}
            onSave={onSave}
            onDelete={onDelete}
        />
    );
}

function GuideApp({ tab, sharePayload, navigate, cityMetas, onSelectCity }: GuideAppProps): ReactNode {
    const city = useCity();
    const keys = cityStorageKeys(city.id);
    const online = useOnlineStatus();

    const [favourites, setFavourites] = usePersistentState<string[]>(keys.favourites, [], value =>
        sanitizeFavourites(value, city.placesById)
    );
    const [schedule, setSchedule] = usePersistentState<ScheduleEntry[]>(keys.schedule, [], value =>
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
    const [filters, setFilters] = useState<ExploreFilters>(DEFAULT_EXPLORE_FILTERS);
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
    const [pendingPick, setPendingPick] = useState<{ lat: number; lng: number } | null>(null);
    const [pinningHotel, setPinningHotel] = useState(false);
    const [mapFocusId, setMapFocusId] = useState<string | null>(null);

    const [toast, setToast] = useState<ToastMessage | null>(null);
    const toastCounter = useRef(0);
    const pickSessionRef = useRef(0);
    const firstTabRef = useRef(tab);
    const detailPlace = findPlaceById(city.placesById, detailPlaceId);

    const showToast = useCallback((text: string, action?: ToastAction | ToastAction[], options?: ToastOptions) => {
        const actions = action === undefined ? undefined : normalizeToastActions(action);
        toastCounter.current += 1;
        setToast({
            id: toastCounter.current,
            text,
            ...(actions && actions.length > 0 ? { actions } : {}),
            ...options,
        });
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

    // Reflect the shared view, active tab and any open place detail in the document title.
    useEffect(() => {
        const title = pageDocumentTitle(sharePayload, detailPlace, tab);
        document.title = `${title} · ${city.name} guide · Travel Otter`;
    }, [city.name, detailPlace, sharePayload, tab]);

    // Move focus to the main content after a user-driven tab change, but never
    // on first load (so screen readers aren't interrupted before reading the page).
    useEffect(() => {
        if (firstTabRef.current === tab) return;
        firstTabRef.current = tab;
        if (document.querySelector('dialog[open]')) return;
        document.getElementById('main-content')?.focus({ preventScroll: true });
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
        return (): void => {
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
            const isFavourite = favourites.includes(placeId);

            if (isFavourite) {
                setFavourites(previous => previous.filter(id => id !== placeId));
                showToast(`Removed ${place.name} from favourites`, {
                    label: 'Undo',
                    onClick: () =>
                        setFavourites(previous => (previous.includes(placeId) ? previous : [...previous, placeId])),
                });
            } else {
                setFavourites(previous => (previous.includes(placeId) ? previous : [...previous, placeId]));
                showToast(`${place.name} saved to favourites`, {
                    label: 'View favourites',
                    onClick: () => {
                        setFilters({ ...DEFAULT_EXPLORE_FILTERS, favouritesOnly: true });
                        navigate('explore');
                    },
                });
            }
        },
        [city.placesById, favourites, navigate, setFavourites, showToast]
    );

    const openSchedule = useCallback((placeId: string) => {
        setScheduleTargetId(placeId);
    }, []);

    const addScheduleEntry = useCallback(
        (
            place: Place,
            day: DayId,
            time: string,
            options: {
                toastText: (dayReference: string) => string;
                actions: (entry: ScheduleEntry) => ToastAction | ToastAction[];
            }
        ) => {
            const newEntry: ScheduleEntry = { id: nextEntryId(), placeId: place.id, day, time };
            setSchedule(previous =>
                previous.some(entry => entry.placeId === place.id) ? previous : sortSchedule([...previous, newEntry])
            );
            const dayReference = formatDayReference(day, tripDates);
            showToast(options.toastText(dayReference), options.actions(newEntry));
        },
        [setSchedule, showToast, tripDates]
    );

    const quickAddPlace = useCallback(
        (placeId: string) => {
            const place = city.placesById[placeId];
            if (!place) return;
            if (schedule.some(entry => entry.placeId === placeId)) {
                openSchedule(placeId);
                return;
            }

            const { day, time } = getSuggestedSlot(schedule, tripDates, place, {
                placesById: city.placesById,
                fallbackDays: city.defaultDayCount,
            });
            addScheduleEntry(place, day, time, {
                toastText: dayReference => `Added ${place.name} to ${dayReference} at ${time}`,
                actions: newEntry => [
                    {
                        label: 'Undo',
                        onClick: (): void =>
                            setSchedule(previous => previous.filter(entry => entry.id !== newEntry.id)),
                    },
                    { label: 'Edit', onClick: (): void => openSchedule(placeId) },
                ],
            });
            setDetailPlaceId(null);
        },
        [addScheduleEntry, city.defaultDayCount, city.placesById, openSchedule, schedule, setSchedule, tripDates]
    );

    const saveSchedule = useCallback(
        (placeId: string, day: DayId, time: string) => {
            const place = city.placesById[placeId];
            if (!place) return;

            const existing = schedule.some(entry => entry.placeId === placeId);
            const dayReference = formatDayReference(day, tripDates);
            if (existing) {
                setSchedule(previous =>
                    previous.map(entry => (entry.placeId === placeId ? { ...entry, day, time } : entry))
                );
                showToast(`${place.name} moved to ${dayReference} at ${time}`, {
                    label: 'View plan',
                    onClick: (): void => navigate('plan'),
                });
            } else {
                addScheduleEntry(place, day, time, {
                    toastText: reference => `${place.name} added to ${reference} at ${time}`,
                    actions: () => ({
                        label: 'View plan',
                        onClick: (): void => navigate('plan'),
                    }),
                });
            }
            setScheduleTargetId(null);
            // Return from the nested schedule dialog to the page so its toast action is reachable.
            setDetailPlaceId(null);
        },
        [addScheduleEntry, city.placesById, navigate, schedule, setSchedule, showToast, tripDates]
    );

    const removeEntry = useCallback(
        (entryId: string) => {
            const entry = schedule.find(item => item.id === entryId);
            if (!entry) return;
            const place = city.placesById[entry.placeId];

            setSchedule(previous => previous.filter(item => item.id !== entryId));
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

    const applyRecommendedDays = useCallback(
        (days: number) => {
            const previous = schedule;
            const next = scheduleForDays(city.defaultSchedule, days).map(entry => ({
                ...entry,
                id: nextEntryId(),
            }));
            if (next.length === 0) return;
            setSchedule(next);
            const recommendedDays = recommendedDayIds(city.defaultSchedule).filter(day => day <= days);
            const label =
                recommendedDays.length <= 1
                    ? `Day ${recommendedDays[0] ?? days}`
                    : `${recommendedDays.length}-day plan`;
            showToast(`Added the recommended ${label} (${next.length} ${next.length === 1 ? 'stop' : 'stops'})`, {
                label: 'Undo',
                onClick: () => setSchedule(previous),
            });
        },
        [city.defaultSchedule, schedule, setSchedule, showToast]
    );

    const resetPlan = useCallback(() => {
        const recommendedDays = recommendedDayIds(city.defaultSchedule);
        if (matchedRecommendedDays(schedule, city.defaultSchedule) === recommendedDays.length) return;
        const lastDay = recommendedDays[recommendedDays.length - 1];
        if (lastDay === undefined) return;
        applyRecommendedDays(lastDay);
    }, [applyRecommendedDays, city.defaultSchedule, schedule]);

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
            previous ? { label: 'Undo', onClick: (): void => setTripDates(previous) } : undefined
        );
    }, [setTripDates, showToast, tripDates]);

    const applyFlightDatesToTrip = useCallback(() => {
        const suggestion = suggestTripDatesFromFlights(flights);
        if (!suggestion) return;
        setTripDates(suggestion);
        showToast(`Trip dates set from flights: ${formatTripDateRange(suggestion.startDate, suggestion.endDate)}`);
    }, [flights, setTripDates, showToast]);

    const saveHotel = useCallback(
        (
            nextHotel: Hotel,
            options?: {
                toastText?: string;
                toastAction?: ToastAction;
            }
        ) => {
            setHotel(nextHotel);
            setHotelDialogOpen(false);
            setPickHotelMode(false);
            setPendingPick(null);
            setPinningHotel(false);
            showToast(
                options?.toastText ?? `Hotel pinned: ${nextHotel.name}`,
                options?.toastAction ?? {
                    label: 'Open map',
                    onClick: (): void => navigate('map'),
                }
            );
        },
        [navigate, setHotel, showToast]
    );

    const removeHotel = useCallback(() => {
        const previous = hotel;
        setHotel(null);
        setHotelDialogOpen(false);
        showToast('Hotel removed', previous ? { label: 'Undo', onClick: (): void => setHotel(previous) } : undefined);
    }, [hotel, setHotel, showToast]);

    const openFlightDialog = useCallback((direction: FlightDirection, flightId?: string) => {
        setFlightDialog({ direction, flightId: flightId ?? null });
    }, []);

    const closeFlightDialog = useCallback(() => setFlightDialog(null), []);

    const saveFlight = useCallback(
        (draft: FlightDraft, flightId?: string) => {
            if (flightId) {
                const updatedFlight: Flight = { ...draft, id: flightId };
                setFlights(previous => previous.map(flight => (flight.id === flightId ? updatedFlight : flight)));
                showToast(`${DIRECTION_LABELS[draft.direction]} flight ${draft.flightNumber} updated`);
            } else {
                const newFlight: Flight = { ...draft, id: nextFlightId() };
                setFlights(previous => sortFlights([...previous, newFlight]));
                showToast(`${DIRECTION_LABELS[draft.direction]} flight ${draft.flightNumber} saved`);
            }
            setFlightDialog(null);
        },
        [setFlights, showToast]
    );

    const removeFlight = useCallback(
        (flightId: string) => {
            const existing = flights.find(flight => flight.id === flightId);
            if (!existing) return;
            setFlights(previous => previous.filter(flight => flight.id !== flightId));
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
        setPendingPick(null);
        setPickHotelMode(true);
        setMapFocusId(null);
        navigate('map');
    }, [navigate]);

    const cancelPickOnMap = useCallback(() => {
        pickSessionRef.current += 1;
        setPickHotelMode(false);
        setPinningHotel(false);
        setPendingPick(null);
    }, []);

    const chooseAnotherSpot = useCallback(() => {
        if (pinningHotel) return;
        setPendingPick(null);
    }, [pinningHotel]);

    const pickCoordinate = useCallback(
        (lat: number, lng: number) => {
            if (pinningHotel) return;
            setPendingPick({ lat, lng });
        },
        [pinningHotel]
    );

    const confirmPick = useCallback(async () => {
        if (!pendingPick || pinningHotel) return;
        const { lat, lng } = pendingPick;
        const session = pickSessionRef.current;
        setPinningHotel(true);

        try {
            const result = await reverseGeocode(lat, lng);
            if (pickSessionRef.current !== session) return;
            setPinningHotel(false);
            saveHotel({ name: result.name, address: result.address, lat, lng });
        } catch {
            if (pickSessionRef.current !== session) return;
            setPinningHotel(false);
            saveHotel(hotelFromCoordinates(lat, lng), {
                toastText: 'Address lookup unavailable — pinned at coordinates. Rename it in Trip.',
                toastAction: { label: 'Open Trip', onClick: () => navigate('trip') },
            });
        }
    }, [navigate, pendingPick, pinningHotel, saveHotel]);

    const showOnMap = useCallback(
        (placeId: string) => {
            setDetailPlaceId(null);
            setMapFocusId(placeId);
            navigate('map');
        },
        [navigate]
    );

    const scheduleTarget = findPlaceById(city.placesById, scheduleTargetId);
    const toastKey = toastIdentity(toast);

    const importSharedTrip = useCallback(
        (shared: SharedTripData, mode: ShareMergeMode) => {
            const previous: TripSnapshot = { schedule, tripDates, hotel, flights };
            const merged = mergeSharedTrip(previous, shared, mode);
            setSchedule(merged.schedule);
            setTripDates(merged.tripDates);
            setHotel(merged.hotel);
            setFlights(merged.flights);
            const addedStops = merged.schedule.length - previous.schedule.length;
            let message = `Imported shared trip (${merged.schedule.length} ${
                merged.schedule.length === 1 ? 'stop' : 'stops'
            })`;
            if (mode === 'add') {
                message =
                    addedStops > 0
                        ? `Added ${addedStops} missing ${addedStops === 1 ? 'stop' : 'stops'} from the shared trip`
                        : 'Merged shared trip details';
            }
            showToast(message, {
                label: 'Undo',
                onClick: (): void => {
                    setSchedule(previous.schedule);
                    setTripDates(previous.tripDates);
                    setHotel(previous.hotel);
                    setFlights(previous.flights);
                },
            });
            navigate('plan');
        },
        [flights, hotel, navigate, schedule, setFlights, setHotel, setSchedule, setTripDates, showToast, tripDates]
    );

    const skipToContent = (event: MouseEvent<HTMLAnchorElement>): void => {
        event.preventDefault();
        const main = document.getElementById('main-content');
        if (!main) return;
        main.focus({ preventScroll: true });
        main.scrollIntoView({ block: 'start' });
    };

    let page: ReactNode;
    if (sharePayload !== null) {
        page = (
            <SharedTripPage
                payload={sharePayload}
                localTrip={{ schedule, tripDates, hotel, flights }}
                currency={currency}
                exchangeRate={exchangeRate}
                navigate={navigate}
                onImport={importSharedTrip}
            />
        );
    } else if (tab === 'map') {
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
                    pendingPick={pendingPick}
                    pinning={pinningHotel}
                    initialPlaceId={mapFocusId}
                    filters={filters}
                    onFiltersChange={setFilters}
                    onToggleFavourite={toggleFavourite}
                    onQuickAdd={quickAddPlace}
                    onSchedule={openSchedule}
                    onOpenDetails={openDetails}
                    onOpenTrip={() => navigate('trip')}
                    onOpenHotelDialog={openHotelDialog}
                    onCancelPick={cancelPickOnMap}
                    onPickCoordinate={pickCoordinate}
                    onConfirmPick={() => {
                        void confirmPick();
                    }}
                    onChooseAnotherSpot={chooseAnotherSpot}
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
                onRemoveHotel={removeHotel}
                onEditTripDates={openTripDatesDialog}
                onUseFlightDates={applyFlightDatesToTrip}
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
                onApplyRecommendedDays={applyRecommendedDays}
                onResetPlan={resetPlan}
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
                flightCount={flights.length}
                currency={currency}
                exchangeRate={exchangeRate}
                filters={filters}
                onFiltersChange={setFilters}
                focusSearchRequest={exploreSearchRequest}
                onFocusSearchHandled={handleExploreSearchHandled}
                onToggleFavourite={toggleFavourite}
                onQuickAdd={quickAddPlace}
                onSchedule={openSchedule}
                onApplyRecommendedDays={applyRecommendedDays}
                onOpenDetails={openDetails}
                onOpenTripDatesDialog={openTripDatesDialog}
                onOpenHotelDialog={openHotelDialog}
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
                        <strong>Travel Otter</strong>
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

            <DetailDialogOverlay
                place={detailPlace}
                favourites={favourites}
                schedule={schedule}
                tripDates={tripDates}
                hotel={hotel}
                currency={currency}
                exchangeRate={exchangeRate}
                onClose={closeDetails}
                onToggleFavourite={toggleFavourite}
                onQuickAdd={quickAddPlace}
                onSchedule={openSchedule}
                onShowOnMap={showOnMap}
            />

            <ScheduleDialogOverlay
                place={scheduleTarget}
                schedule={schedule}
                tripDates={tripDates}
                currency={currency}
                exchangeRate={exchangeRate}
                onClose={() => setScheduleTargetId(null)}
                onSave={saveSchedule}
                onRemoveEntry={removeEntry}
            />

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

            <FlightDialogOverlay
                flightDialog={flightDialog}
                flights={flights}
                tripDates={tripDates}
                onClose={closeFlightDialog}
                onSave={saveFlight}
                onDelete={removeFlight}
            />

            <Toast key={toastKey} toast={toast} onDismiss={dismissToast} />
        </div>
    );
}

export default function App(): ReactNode {
    const { cityId, tab, sharePayload, navigate, selectCity } = useAppRoute();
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
        return (): void => {
            cancelled = true;
        };
    }, [cityId]);

    if (sharePayload !== null && !isKnownCityId(cityId)) return <UnknownShareCityPage />;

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
            <GuideApp
                key={city.id}
                tab={tab}
                sharePayload={sharePayload}
                navigate={navigate}
                cityMetas={CITY_META}
                onSelectCity={selectCity}
            />
        </CityProvider>
    );
}
