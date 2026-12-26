import {
    AlertCircle,
    BedDouble,
    Crosshair,
    LoaderCircle,
    LocateFixed,
    MapPin,
    RefreshCw,
    Search,
    ShieldCheck,
    WifiOff,
    X,
} from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { type GeocodeResult, reverseGeocode, searchCity } from '../lib/geocoding';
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

export function HotelDialog({ open, hotel, onClose, onSave, onRemove, onPickOnMap }: HotelDialogProps) {
    const city = useCity();
    const online = useOnlineStatus();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<GeocodeResult[]>([]);
    const [searching, setSearching] = useState(false);
    const [searched, setSearched] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [canRetry, setCanRetry] = useState(false);
    const [listOpen, setListOpen] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const [locating, setLocating] = useState(false);
    const [geoError, setGeoError] = useState<string | null>(null);
    const [hotelName, setHotelName] = useState(hotel?.name ?? '');
    const [nameError, setNameError] = useState<string | null>(null);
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
            setCanRetry(false);
            setListOpen(false);
            setActiveSuggestion(-1);
            setLocating(false);
            setGeoError(null);
        }
        return () => {
            abortRef.current?.abort();
        };
    }, [open]);

    useEffect(() => {
        setHotelName(hotel?.name ?? '');
        setNameError(null);
    }, [hotel, open]);

    const runSearch = async (rawQuery: string) => {
        const trimmed = rawQuery.trim();
        if (trimmed.length < 2) {
            setResults([]);
            setSearched(false);
            setCanRetry(false);
            setListOpen(false);
            setActiveSuggestion(-1);
            setSearchError('Type at least 2 characters — a hotel name or a street address.');
            return;
        }

        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setSearching(true);
        setSearched(true);
        setSearchError(null);
        setCanRetry(false);
        setListOpen(false);
        setActiveSuggestion(-1);

        try {
            const found = await searchCity(trimmed, city.map.bounds, controller.signal);
            if (controller.signal.aborted) return;
            setResults(found);
            setListOpen(found.length > 0);
            setActiveSuggestion(found.length > 0 ? 0 : -1);
        } catch {
            if (controller.signal.aborted) return;
            setResults([]);
            setListOpen(false);
            setActiveSuggestion(-1);
            setSearchError(
                'Couldn’t reach the address lookup. Check your connection, or pick the spot on the map instead.'
            );
            setCanRetry(true);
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

    const handleQueryChange = (value: string) => {
        setQuery(value);
        setSearched(false);
        setSearchError(null);
        setCanRetry(false);
        setListOpen(false);
        setActiveSuggestion(-1);
    };

    const chooseResult = (result: GeocodeResult) => {
        onSave({
            name: result.name,
            address: result.address,
            lat: result.lat,
            lng: result.lng,
        });
    };

    const showResults = listOpen && !searching && results.length > 0;

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
            if (listOpen) {
                event.preventDefault();
                event.stopPropagation();
                setListOpen(false);
            }
            return;
        }

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            if (results.length === 0) return;
            event.preventDefault();
            if (!listOpen) {
                setListOpen(true);
                setActiveSuggestion(event.key === 'ArrowDown' ? 0 : results.length - 1);
                return;
            }
            setActiveSuggestion(previous => {
                const current = previous < 0 ? 0 : previous;
                return event.key === 'ArrowDown'
                    ? (current + 1) % results.length
                    : (current - 1 + results.length) % results.length;
            });
        } else if (event.key === 'Home' || event.key === 'End') {
            if (results.length === 0) return;
            event.preventDefault();
            setListOpen(true);
            setActiveSuggestion(event.key === 'Home' ? 0 : results.length - 1);
        } else if (event.key === 'Enter') {
            const activeResult = listOpen ? results[activeSuggestion] : undefined;
            if (activeResult) {
                event.preventDefault();
                chooseResult(activeResult);
            }
        } else if (event.key === 'Tab') {
            setListOpen(false);
        }
    };

    const handleRename = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!hotel) return;
        const trimmed = hotelName.trim();
        if (trimmed === '') {
            setNameError('Enter a hotel name.');
            document.getElementById('hotel-rename-input')?.focus();
            return;
        }
        if (trimmed === hotel.name) return;
        onSave({ ...hotel, name: trimmed.slice(0, 120) });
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
                Search for a hotel or address in {city.name}, use your current location, or drop a pin on the map. We’ll
                use it to estimate walking distances — nothing leaves this device.
            </p>

            {!online ? (
                <p className="hotel-offline-note" role="status">
                    <WifiOff size={15} aria-hidden="true" />
                    <span>
                        You’re offline — address lookup needs a connection. You can still pick a spot on the map; it
                        will save the coordinates so you can rename the hotel in Trip.
                    </span>
                </p>
            ) : null}

            {hotel ? (
                <div className="hotel-current">
                    <div className="hotel-current__top">
                        <div className="hotel-current__text">
                            <span className="eyebrow">Currently pinned</span>
                            <strong>{hotel.name}</strong>
                            <small>{hotel.address}</small>
                        </div>
                        <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={onRemove}>
                            Remove
                        </button>
                    </div>
                    <form className="hotel-rename" onSubmit={handleRename} noValidate>
                        <label className="field-label" htmlFor="hotel-rename-input">
                            Hotel name
                        </label>
                        <div className="hotel-rename__row">
                            <input
                                id="hotel-rename-input"
                                className="text-input"
                                type="text"
                                value={hotelName}
                                onChange={event => {
                                    setHotelName(event.target.value);
                                    if (nameError) setNameError(null);
                                }}
                                maxLength={120}
                                autoComplete="off"
                                aria-invalid={Boolean(nameError)}
                                aria-describedby={nameError ? 'hotel-rename-error' : undefined}
                            />
                            <button
                                type="submit"
                                className="btn btn--secondary btn--sm"
                                disabled={hotelName.trim() === hotel.name}
                            >
                                Save name
                            </button>
                        </div>
                        {nameError ? (
                            <p className="field-error" id="hotel-rename-error">
                                {nameError}
                            </p>
                        ) : null}
                    </form>
                </div>
            ) : null}

            <form
                className="hotel-search"
                onSubmit={handleSubmit}
                role="search"
                aria-label={`Search for your hotel in ${city.name}`}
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
                            role="combobox"
                            value={query}
                            onChange={event => handleQueryChange(event.target.value)}
                            onKeyDown={handleSearchKeyDown}
                            placeholder={city.copy.hotelSearchPlaceholder}
                            autoComplete="off"
                            enterKeyHint="search"
                            aria-expanded={showResults}
                            aria-controls={showResults ? 'hotel-search-listbox' : undefined}
                            aria-autocomplete="list"
                            aria-activedescendant={
                                showResults && activeSuggestion >= 0 ? `hotel-result-${activeSuggestion}` : undefined
                            }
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
                {city.copy.hotelQuickSearches.map(term => (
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
                        Searching {city.name}…
                    </p>
                ) : null}

                {searchError ? (
                    <div className="form-error hotel-error" role="alert">
                        <AlertCircle size={16} aria-hidden="true" />
                        <span className="hotel-error__text">{searchError}</span>
                        {canRetry ? (
                            <button
                                type="button"
                                className="btn btn--ghost btn--sm hotel-error__retry"
                                onClick={() => void runSearch(query)}
                            >
                                <RefreshCw size={14} aria-hidden="true" />
                                Try again
                            </button>
                        ) : null}
                    </div>
                ) : null}

                {searched && !searching && !searchError && results.length === 0 ? (
                    <p className="hotel-empty" role="status">
                        No matches inside {city.name}. Try a street address, or pick the spot on the map instead.
                    </p>
                ) : null}

                {showResults ? (
                    <ul id="hotel-search-listbox" className="hotel-results" role="listbox" aria-label="Search results">
                        {results.map((result, index) => (
                            <li
                                key={`${result.lat}-${result.lng}-${index}`}
                                id={`hotel-result-${index}`}
                                role="option"
                                aria-selected={index === activeSuggestion}
                                className={`hotel-result${index === activeSuggestion ? ' is-active' : ''}`}
                                onMouseDown={event => event.preventDefault()}
                                onMouseEnter={() => setActiveSuggestion(index)}
                                onClick={() => chooseResult(result)}
                            >
                                <MapPin size={18} aria-hidden="true" />
                                <span className="hotel-result__text">
                                    <strong>{result.name}</strong>
                                    <small>{result.address}</small>
                                </span>
                                <span className="hotel-result__use">Use</span>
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
                <span>Tip: {city.copy.hotelTip}.</span>
            </div>
        </Modal>
    );
}
