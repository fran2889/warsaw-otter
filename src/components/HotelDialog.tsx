import {
    AlertCircle,
    BedDouble,
    Crosshair,
    LoaderCircle,
    LocateFixed,
    MapPin,
    Search,
    ShieldCheck,
    X,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import { type GeocodeResult, reverseGeocode, searchWarsaw } from '../lib/geocoding';
import type { Hotel } from '../types';
import { Modal } from './Modal';

interface HotelDialogProps {
    open: boolean;
    hotel: Hotel | null;
    onClose: () => void;
    onSave: (hotel: Hotel) => void;
    onRemove: () => void;
    onPickOnMap: () => void;
}

const QUICK_SEARCHES = ['Hotel Bristol', 'Krakowskie Przedmieście 42', 'Rynek Starego Miasta'];

export function HotelDialog({ open, hotel, onClose, onSave, onRemove, onPickOnMap }: HotelDialogProps) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<GeocodeResult[]>([]);
    const [searching, setSearching] = useState(false);
    const [searched, setSearched] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [locating, setLocating] = useState(false);
    const [geoError, setGeoError] = useState<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const openRef = useRef(open);
    openRef.current = open;

    useEffect(() => {
        if (open) {
            setQuery('');
            setResults([]);
            setSearching(false);
            setSearched(false);
            setSearchError(null);
            setLocating(false);
            setGeoError(null);
        }
        return () => {
            abortRef.current?.abort();
        };
    }, [open]);

    const runSearch = async (rawQuery: string) => {
        const trimmed = rawQuery.trim();
        if (trimmed.length < 2) {
            setResults([]);
            setSearched(false);
            setSearchError('Type at least 2 characters — a hotel name or a street address.');
            return;
        }

        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setSearching(true);
        setSearched(true);
        setSearchError(null);

        try {
            const found = await searchWarsaw(trimmed, controller.signal);
            if (controller.signal.aborted) return;
            setResults(found);
        } catch {
            if (controller.signal.aborted) return;
            setResults([]);
            setSearchError(
                'Couldn’t reach the address lookup. Check your connection, or pick the spot on the map instead.'
            );
        } finally {
            if (!controller.signal.aborted) setSearching(false);
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void runSearch(query);
    };

    const handleQuickSearch = (term: string) => {
        setQuery(term);
        void runSearch(term);
    };

    const handleLocate = () => {
        setGeoError(null);
        if (!('geolocation' in navigator)) {
            setGeoError('Location is not available in this browser. Search for your hotel or pick it on the map.');
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            position => {
                void (async () => {
                    const lat = position.coords.latitude;
                    const lng = position.coords.longitude;
                    try {
                        const result = await reverseGeocode(lat, lng);
                        if (!openRef.current) return;
                        onSave({ name: result.name, address: result.address, lat, lng });
                    } catch {
                        if (!openRef.current) return;
                        onSave({
                            name: 'My location',
                            address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                            lat,
                            lng,
                        });
                    } finally {
                        if (openRef.current) setLocating(false);
                    }
                })();
            },
            error => {
                if (!openRef.current) return;
                setLocating(false);
                setGeoError(
                    error.code === error.PERMISSION_DENIED
                        ? 'Location permission was blocked. Search for your hotel or pick it on the map instead.'
                        : 'We couldn’t get your location. Search for your hotel or pick it on the map instead.'
                );
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    };

    const handlePickOnMap = () => {
        onPickOnMap();
    };

    return (
        <Modal open={open} onClose={onClose} labelledBy="hotel-dialog-title">
            <div className="modal__head">
                <div>
                    <p className="eyebrow">Your base</p>
                    <h2 id="hotel-dialog-title" className="modal__title">
                        Pin your hotel
                    </h2>
                </div>
                <button type="button" className="icon-btn" onClick={onClose} aria-label="Close hotel dialog">
                    <X size={19} aria-hidden="true" />
                </button>
            </div>

            <p className="modal__lede">
                Search for a hotel or address in Warsaw, use your current location, or drop a pin on the map. We’ll use
                it to estimate walking distances — nothing leaves this device.
            </p>

            {hotel ? (
                <div className="hotel-current">
                    <div className="hotel-current__text">
                        <span className="eyebrow">Currently pinned</span>
                        <strong>{hotel.name}</strong>
                        <small>{hotel.address}</small>
                    </div>
                    <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={onRemove}>
                        Remove
                    </button>
                </div>
            ) : null}

            <form
                className="hotel-search"
                onSubmit={handleSubmit}
                role="search"
                aria-label="Search for your hotel in Warsaw"
            >
                <label htmlFor="hotel-search-input" className="field-label">
                    Hotel name or address
                </label>
                <div className="hotel-search__row">
                    <div className="input-with-icon">
                        <Search size={17} aria-hidden="true" />
                        <input
                            id="hotel-search-input"
                            className="text-input"
                            type="search"
                            value={query}
                            onChange={event => setQuery(event.target.value)}
                            placeholder="e.g. Hotel Bristol or Krakowskie Przedmieście 42"
                            autoComplete="off"
                            enterKeyHint="search"
                        />
                    </div>
                    <button type="submit" className="btn btn--primary" disabled={searching}>
                        {searching ? (
                            <LoaderCircle size={17} className="spin" aria-hidden="true" />
                        ) : (
                            <Search size={16} aria-hidden="true" />
                        )}
                        {searching ? 'Searching' : 'Search'}
                    </button>
                </div>
            </form>

            <div className="quick-searches" aria-label="Example searches">
                <span className="quick-searches__label">Try:</span>
                {QUICK_SEARCHES.map(term => (
                    <button
                        key={term}
                        type="button"
                        className="chip chip--tiny"
                        onClick={() => handleQuickSearch(term)}
                        disabled={searching}
                    >
                        {term}
                    </button>
                ))}
            </div>

            <div className="hotel-results-region" aria-live="polite">
                {searching ? (
                    <p className="hotel-status" role="status">
                        <LoaderCircle size={16} className="spin" aria-hidden="true" />
                        Searching Warsaw…
                    </p>
                ) : null}

                {searchError ? (
                    <p className="form-error" role="alert">
                        <AlertCircle size={16} aria-hidden="true" />
                        {searchError}
                    </p>
                ) : null}

                {searched && !searching && !searchError && results.length === 0 ? (
                    <p className="hotel-empty" role="status">
                        No matches inside Warsaw. Try a street address, or pick the spot on the map instead.
                    </p>
                ) : null}

                {results.length > 0 ? (
                    <ul className="hotel-results" aria-label="Search results">
                        {results.map((result, index) => (
                            <li key={`${result.lat}-${result.lng}-${index}`}>
                                <button
                                    type="button"
                                    className="hotel-result"
                                    onClick={() =>
                                        onSave({
                                            name: result.name,
                                            address: result.address,
                                            lat: result.lat,
                                            lng: result.lng,
                                        })
                                    }
                                >
                                    <MapPin size={18} aria-hidden="true" />
                                    <span className="hotel-result__text">
                                        <strong>{result.name}</strong>
                                        <small>{result.address}</small>
                                    </span>
                                    <span className="hotel-result__use">Use</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>

            {geoError ? (
                <p className="form-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    {geoError}
                </p>
            ) : null}

            <div className="hotel-alt">
                <button type="button" className="btn btn--secondary" onClick={handleLocate} disabled={locating}>
                    {locating ? (
                        <LoaderCircle size={16} className="spin" aria-hidden="true" />
                    ) : (
                        <LocateFixed size={16} aria-hidden="true" />
                    )}
                    {locating ? 'Locating…' : 'Use my location'}
                </button>
                <button type="button" className="btn btn--secondary" onClick={handlePickOnMap}>
                    <Crosshair size={16} aria-hidden="true" />
                    Pick on map
                </button>
            </div>

            <p className="hotel-privacy">
                <ShieldCheck size={14} aria-hidden="true" />
                Address lookup by OpenStreetMap Nominatim. Your hotel is saved locally in this browser.
            </p>

            <div className="hotel-preview">
                <BedDouble size={18} aria-hidden="true" />
                <span>Tip: pick a base near the Old Town or Krakowskie Przedmieście for the shortest walks.</span>
            </div>
        </Modal>
    );
}
