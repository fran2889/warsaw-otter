/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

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
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { useListboxNavigation } from '../hooks/useListboxNavigation';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { type GeocodeResult, hotelFromCoordinates, reverseGeocode, searchCity } from '../lib/geocoding';
import type { Hotel } from '../types';
import { ComboboxListbox } from './ComboboxListbox';
import { Modal } from './Modal';

interface HotelDialogProps {
    open: boolean;
    hotel: Hotel | null;
    onClose: () => void;
    onSave: (hotel: Hotel) => void;
    onRemove: () => void;
    onPickOnMap: () => void;
}

function hasVisibleSearchResults(listOpen: boolean, searching: boolean, resultCount: number): boolean {
    return listOpen && !searching && resultCount > 0;
}

function activeResultId(showResults: boolean, activeSuggestion: number): string | undefined {
    return showResults && activeSuggestion >= 0 ? `hotel-result-${activeSuggestion}` : undefined;
}

function OfflineHotelNote({ online }: { online: boolean }): ReactNode {
    if (online) return null;
    return (
        <p className="hotel-offline-note" role="status">
            <WifiOff size={15} aria-hidden="true" />
            <span>
                You’re offline — address lookup needs a connection. You can still pick a spot on the map; it will save
                the coordinates so you can rename the hotel in Trip.
            </span>
        </p>
    );
}

interface PinnedHotelCardProps {
    hotel: Hotel | null;
    hotelName: string;
    nameError: string | null;
    onRemove: () => void;
    onRename: (event: FormEvent<HTMLFormElement>) => void;
    onNameChange: (value: string) => void;
}

function PinnedHotelCard({
    hotel,
    hotelName,
    nameError,
    onRemove,
    onRename,
    onNameChange,
}: PinnedHotelCardProps): ReactNode {
    if (!hotel) return null;
    return (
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
            <form className="hotel-rename" onSubmit={onRename} noValidate>
                <label className="field-label" htmlFor="hotel-rename-input">
                    Hotel name
                </label>
                <div className="hotel-rename__row">
                    <input
                        id="hotel-rename-input"
                        className="text-input"
                        type="text"
                        value={hotelName}
                        onChange={event => onNameChange(event.target.value)}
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
    );
}

function SearchSubmitButton({ searching }: { searching: boolean }): ReactNode {
    return (
        <button type="submit" className="btn btn--primary" disabled={searching}>
            {searching ? (
                <LoaderCircle size={17} className="spin" aria-hidden="true" />
            ) : (
                <Search size={16} aria-hidden="true" />
            )}
            {searching ? 'Searching' : 'Search'}
        </button>
    );
}

function HotelSearchStatus({ searching, cityName }: { searching: boolean; cityName: string }): ReactNode {
    if (!searching) return null;
    return (
        <p className="hotel-status" role="status">
            <LoaderCircle size={16} className="spin" aria-hidden="true" />
            Searching {cityName}…
        </p>
    );
}

interface HotelSearchErrorProps {
    searchError: string | null;
    canRetry: boolean;
    onRetry: () => void;
}

function HotelSearchError({ searchError, canRetry, onRetry }: HotelSearchErrorProps): ReactNode {
    if (!searchError) return null;
    return (
        <div className="form-error hotel-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span className="hotel-error__text">{searchError}</span>
            {canRetry ? (
                <button type="button" className="btn btn--ghost btn--sm hotel-error__retry" onClick={onRetry}>
                    <RefreshCw size={14} aria-hidden="true" />
                    Try again
                </button>
            ) : null}
        </div>
    );
}

interface HotelNoResultsProps {
    searched: boolean;
    searching: boolean;
    searchError: string | null;
    resultCount: number;
    cityName: string;
}

function HotelNoResults({ searched, searching, searchError, resultCount, cityName }: HotelNoResultsProps): ReactNode {
    if (!searched || searching || searchError || resultCount > 0) return null;
    return (
        <p className="hotel-empty" role="status">
            No matches inside {cityName}. Try a street address, or pick the spot on the map instead.
        </p>
    );
}

interface HotelResultListProps {
    showResults: boolean;
    results: GeocodeResult[];
    activeSuggestion: number;
    onActiveIndexChange: (index: number) => void;
    onSelect: (result: GeocodeResult) => void;
}

function HotelResultList({
    showResults,
    results,
    activeSuggestion,
    onActiveIndexChange,
    onSelect,
}: HotelResultListProps): ReactNode {
    if (!showResults) return null;
    return (
        <ComboboxListbox
            id="hotel-search-listbox"
            label="Search results"
            className="hotel-results"
            optionClassName="hotel-result"
            options={results}
            activeIndex={activeSuggestion}
            getOptionId={(_result, index) => `hotel-result-${index}`}
            getOptionKey={(result, index) => `${result.lat}-${result.lng}-${index}`}
            onActiveIndexChange={onActiveIndexChange}
            onSelect={onSelect}
            renderOption={result => (
                <>
                    <MapPin size={18} aria-hidden="true" />
                    <span className="hotel-result__text">
                        <strong>{result.name}</strong>
                        <small>{result.address}</small>
                    </span>
                    <span className="hotel-result__use">Use</span>
                </>
            )}
        />
    );
}

function HotelGeoError({ geoError }: { geoError: string | null }): ReactNode {
    if (!geoError) return null;
    return (
        <p className="form-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            {geoError}
        </p>
    );
}

function LocateButton({ locating, onClick }: { locating: boolean; onClick: () => void }): ReactNode {
    return (
        <button type="button" className="btn btn--secondary" onClick={onClick} disabled={locating}>
            {locating ? (
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
            ) : (
                <LocateFixed size={16} aria-hidden="true" />
            )}
            {locating ? 'Locating…' : 'Use my location'}
        </button>
    );
}

export function HotelDialog({ open, hotel, onClose, onSave, onRemove, onPickOnMap }: HotelDialogProps): ReactNode {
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
        return (): void => {
            abortRef.current?.abort();
        };
    }, [open]);

    useEffect(() => {
        setHotelName(hotel?.name ?? '');
        setNameError(null);
    }, [hotel, open]);

    const runSearch = async (rawQuery: string): Promise<void> => {
        abortRef.current?.abort();
        const trimmed = rawQuery.trim();
        if (trimmed.length < 2) {
            setSearching(false);
            setResults([]);
            setSearched(false);
            setCanRetry(false);
            setListOpen(false);
            setActiveSuggestion(-1);
            setSearchError('Type at least 2 characters — a hotel name or a street address.');
            return;
        }

        const controller = new AbortController();
        abortRef.current = controller;
        setSearching(true);
        setSearched(true);
        setSearchError(null);
        setCanRetry(false);
        setListOpen(false);
        setActiveSuggestion(-1);
        setResults([]);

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

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        void runSearch(query);
    };

    const handleQuickSearch = (term: string): void => {
        setQuery(term);
        void runSearch(term);
    };

    const handleQueryChange = (value: string): void => {
        abortRef.current?.abort();
        setQuery(value);
        setResults([]);
        setSearching(false);
        setSearched(false);
        setSearchError(null);
        setCanRetry(false);
        setListOpen(false);
        setActiveSuggestion(-1);
    };

    const chooseResult = (result: GeocodeResult): void => {
        onSave({
            name: result.name,
            address: result.address,
            lat: result.lat,
            lng: result.lng,
        });
    };

    const showResults = hasVisibleSearchResults(listOpen, searching, results.length);

    const handleSearchKeyDown = useListboxNavigation({
        items: results,
        isOpen: listOpen,
        activeIndex: activeSuggestion,
        setOpen: setListOpen,
        setActiveIndex: setActiveSuggestion,
        onSelect: chooseResult,
    });

    const handleRename = (event: FormEvent<HTMLFormElement>): void => {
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

    const handleNameChange = (value: string): void => {
        setHotelName(value);
        if (nameError) setNameError(null);
    };

    const handleLocate = (): void => {
        setGeoError(null);
        if (!('geolocation' in navigator)) {
            setGeoError('Location is not available in this browser. Search for your hotel or pick it on the map.');
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            position => {
                void (async (): Promise<void> => {
                    const lat = position.coords.latitude;
                    const lng = position.coords.longitude;
                    try {
                        const result = await reverseGeocode(lat, lng);
                        if (!openRef.current) return;
                        onSave({ name: result.name, address: result.address, lat, lng });
                    } catch {
                        if (!openRef.current) return;
                        onSave(hotelFromCoordinates(lat, lng, 'My location'));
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

            <OfflineHotelNote online={online} />

            <PinnedHotelCard
                hotel={hotel}
                hotelName={hotelName}
                nameError={nameError}
                onRemove={onRemove}
                onRename={handleRename}
                onNameChange={handleNameChange}
            />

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
                            onBlur={() => setListOpen(false)}
                            onKeyDown={handleSearchKeyDown}
                            placeholder={city.copy.hotelSearchPlaceholder}
                            autoComplete="off"
                            enterKeyHint="search"
                            aria-expanded={showResults}
                            aria-controls={showResults ? 'hotel-search-listbox' : undefined}
                            aria-autocomplete="list"
                            aria-activedescendant={activeResultId(showResults, activeSuggestion)}
                        />
                    </div>
                    <SearchSubmitButton searching={searching} />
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
                <HotelSearchStatus searching={searching} cityName={city.name} />
                <HotelSearchError searchError={searchError} canRetry={canRetry} onRetry={() => void runSearch(query)} />
                <HotelNoResults
                    searched={searched}
                    searching={searching}
                    searchError={searchError}
                    resultCount={results.length}
                    cityName={city.name}
                />
                <HotelResultList
                    showResults={showResults}
                    results={results}
                    activeSuggestion={activeSuggestion}
                    onActiveIndexChange={setActiveSuggestion}
                    onSelect={chooseResult}
                />
            </div>

            <HotelGeoError geoError={geoError} />

            <div className="hotel-alt">
                <LocateButton locating={locating} onClick={handleLocate} />
                <button type="button" className="btn btn--secondary" onClick={onPickOnMap}>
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
