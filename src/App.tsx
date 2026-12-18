import { LoaderCircle } from 'lucide-react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { AppHeader } from './components/AppHeader';
import { HotelDialog } from './components/HotelDialog';
import { PlaceDetailDialog } from './components/PlaceDetailDialog';
import { ScheduleDialog } from './components/ScheduleDialog';
import { Toast } from './components/Toast';
import { DEFAULT_SCHEDULE, isCuratedPlan } from './data/defaultPlan';
import { PLACES_BY_ID, getPlace } from './data/places';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePersistentState } from './hooks/usePersistentState';
import { useTabRoute } from './hooks/useTabRoute';
import { reverseGeocode } from './lib/geocoding';
import { registerServiceWorker } from './lib/pwa';
import {
  nextEntryId,
  sanitizeFavourites,
  sanitizeSchedule,
  sortSchedule,
} from './lib/schedule';
import { STORAGE_KEYS, sanitizeHotel } from './lib/storage';
import { EssentialsPage } from './pages/EssentialsPage';
import { ExplorePage } from './pages/ExplorePage';
import { PlanPage } from './pages/PlanPage';
import type {
  DayId,
  ExploreFilters,
  Hotel,
  ScheduleEntry,
  TabId,
  ToastMessage,
} from './types';

const INITIAL_FILTERS: ExploreFilters = {
  category: 'all',
  freeOnly: false,
  favouritesOnly: false,
  query: '',
};

// Leaflet, marker clustering and map logic load only when the Map tab is opened.
const MapPage = lazy(() =>
  import('./pages/MapPage').then((module) => ({ default: module.MapPage })),
);

export default function App() {
  const { tab, navigate } = useTabRoute();
  const online = useOnlineStatus();

  const [favourites, setFavourites] = usePersistentState<string[]>(
    STORAGE_KEYS.favourites,
    [],
    sanitizeFavourites,
  );
  const [schedule, setSchedule] = usePersistentState<ScheduleEntry[]>(
    STORAGE_KEYS.schedule,
    DEFAULT_SCHEDULE,
    sanitizeSchedule,
  );
  const [hotel, setHotel] = usePersistentState<Hotel | null>(
    STORAGE_KEYS.hotel,
    null,
    sanitizeHotel,
  );
  const [filters, setFilters] = useState<ExploreFilters>(INITIAL_FILTERS);

  const [detailPlaceId, setDetailPlaceId] = useState<string | null>(null);
  const [scheduleTargetId, setScheduleTargetId] = useState<string | null>(null);
  const [hotelDialogOpen, setHotelDialogOpen] = useState(false);
  const [pickHotelMode, setPickHotelMode] = useState(false);
  const [pinningHotel, setPinningHotel] = useState(false);
  const [mapFocusId, setMapFocusId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastCounter = useRef(0);
  const pickSessionRef = useRef(0);

  const showToast = useCallback((text: string, action?: ToastMessage['action']) => {
    toastCounter.current += 1;
    setToast({ id: toastCounter.current, text, action });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Register the service worker once in production so the app works offline.
  useEffect(() => {
    registerServiceWorker(() => {
      showToast('Offline ready — this guide and your plan now work without a signal.');
    });
  }, [showToast]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [tab]);

  const openHotelDialog = useCallback(() => setHotelDialogOpen(true), []);
  const closeHotelDialog = useCallback(() => setHotelDialogOpen(false), []);
  const openDetails = useCallback((placeId: string) => setDetailPlaceId(placeId), []);
  const closeDetails = useCallback(() => setDetailPlaceId(null), []);

  const toggleFavourite = useCallback(
    (placeId: string) => {
      const place = getPlace(placeId);
      if (!place) return;

      if (favourites.includes(placeId)) {
        setFavourites(favourites.filter((id) => id !== placeId));
        showToast(`Removed ${place.name} from favourites`, {
          label: 'Undo',
          onClick: () =>
            setFavourites((previous) =>
              previous.includes(placeId) ? previous : [...previous, placeId],
            ),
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
    [favourites, navigate, setFavourites, showToast],
  );

  const openSchedule = useCallback((placeId: string) => {
    setDetailPlaceId(null);
    setScheduleTargetId(placeId);
  }, []);

  const saveSchedule = useCallback(
    (placeId: string, day: DayId, time: string) => {
      const place = getPlace(placeId);
      if (!place) return;

      const existing = schedule.find((entry) => entry.placeId === placeId);
      if (existing) {
        setSchedule(
          schedule.map((entry) => (entry.placeId === placeId ? { ...entry, day, time } : entry)),
        );
        showToast(`${place.name} moved to Day ${day} at ${time}`, {
          label: 'View plan',
          onClick: () => navigate('plan'),
        });
      } else {
        const newEntry: ScheduleEntry = { id: nextEntryId(), placeId, day, time };
        setSchedule(sortSchedule([...schedule, newEntry]));
        showToast(`${place.name} added to Day ${day} at ${time}`, {
          label: 'View plan',
          onClick: () => navigate('plan'),
        });
      }
      setScheduleTargetId(null);
    },
    [navigate, schedule, setSchedule, showToast],
  );

  const removeEntry = useCallback(
    (entryId: string) => {
      const entry = schedule.find((item) => item.id === entryId);
      if (!entry) return;
      const place = getPlace(entry.placeId);

      setSchedule(schedule.filter((item) => item.id !== entryId));
      setScheduleTargetId((current) => (current === entry.placeId ? null : current));
      showToast(`Removed ${place?.name ?? 'stop'} from your plan`, {
        label: 'Undo',
        onClick: () =>
          setSchedule((previous) =>
            previous.some((item) => item.id === entry.id)
              ? previous
              : sortSchedule([...previous, entry]),
          ),
      });
    },
    [schedule, setSchedule, showToast],
  );

  const resetPlan = useCallback(() => {
    if (isCuratedPlan(schedule)) return;
    const previous = schedule;
    setSchedule(DEFAULT_SCHEDULE.map((entry) => ({ ...entry })));
    showToast('Plan reset to the curated two days', {
      label: 'Undo',
      onClick: () => setSchedule(previous),
    });
  }, [schedule, setSchedule, showToast]);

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
    [navigate, setHotel, showToast],
  );

  const removeHotel = useCallback(() => {
    const previous = hotel;
    setHotel(null);
    setHotelDialogOpen(false);
    showToast('Hotel removed', previous
      ? { label: 'Undo', onClick: () => setHotel(previous) }
      : undefined);
  }, [hotel, setHotel, showToast]);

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
    [pinningHotel, saveHotel],
  );

  const showOnMap = useCallback(
    (placeId: string) => {
      setDetailPlaceId(null);
      setMapFocusId(placeId);
      navigate('map');
    },
    [navigate],
  );

  const detailPlace = detailPlaceId ? PLACES_BY_ID[detailPlaceId] : undefined;
  const scheduleTarget = scheduleTargetId ? PLACES_BY_ID[scheduleTargetId] : undefined;
  const scheduleTargetEntry = scheduleTarget
    ? schedule.find((entry) => entry.placeId === scheduleTarget.id) ?? null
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
          hotel={hotel}
          pickMode={pickHotelMode}
          pinning={pinningHotel}
          initialPlaceId={mapFocusId}
          onToggleFavourite={toggleFavourite}
          onSchedule={openSchedule}
          onOpenDetails={openDetails}
          onOpenHotelDialog={openHotelDialog}
          onPickOnMap={startPickOnMap}
          onCancelPick={cancelPickOnMap}
          onPickCoordinate={pickCoordinate}
        />
      </Suspense>
    );
  } else if (tab === 'plan') {
    page = (
      <PlanPage
        schedule={schedule}
        hotel={hotel}
        onOpenSchedule={openSchedule}
        onRemoveEntry={removeEntry}
        onResetPlan={resetPlan}
        onOpenHotelDialog={openHotelDialog}
        onPickOnMap={startPickOnMap}
        onOpenDetails={openDetails}
        navigate={navigate}
      />
    );
  } else if (tab === 'essentials') {
    page = <EssentialsPage />;
  } else {
    page = (
      <ExplorePage
        favourites={favourites}
        schedule={schedule}
        hotel={hotel}
        filters={filters}
        onFiltersChange={setFilters}
        onToggleFavourite={toggleFavourite}
        onSchedule={openSchedule}
        onOpenDetails={openDetails}
        onOpenHotelDialog={openHotelDialog}
        onPickOnMap={startPickOnMap}
        navigate={navigate}
      />
    );
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" onClick={skipToContent}>
        Skip to main content
      </a>

      <AppHeader tab={tab as TabId} navigate={navigate} plannedCount={schedule.length} online={online} />

      <main id="main-content" className="site-main" tabIndex={-1}>
        {page}
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <strong>Warsaw Otter</strong>
            <span>Two slow days in the Old Town — history, food and a little offbeat.</span>
          </div>
          <p className="site-footer__meta">
            Prices &amp; hours checked December 2026 · Map data © OpenStreetMap contributors ·{' '}
            <button type="button" className="footer-link" onClick={() => navigate('essentials')}>
              Sources &amp; verification
            </button>
          </p>
        </div>
      </footer>

      {detailPlace ? (
        <PlaceDetailDialog
          key={detailPlace.id}
          place={detailPlace}
          isFavourite={favourites.includes(detailPlace.id)}
          scheduleEntry={schedule.find((entry) => entry.placeId === detailPlace.id) ?? null}
          hotel={hotel}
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

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
