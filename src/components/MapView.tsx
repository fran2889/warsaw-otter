/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import 'leaflet/dist/leaflet.css';

import * as L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import { Crosshair, LoaderCircle, LocateFixed, Maximize2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { CATEGORY_META } from '../lib/categories';
import { prefersReducedMotion } from '../lib/motion';
import type { Category, Hotel, Place } from '../types';

interface MapViewProps {
    places: Place[];
    selectedId: string | null;
    favouriteIds: string[];
    hotel: Hotel | null;
    pickMode: boolean;
    pendingPick: { lat: number; lng: number } | null;
    pinning: boolean;
    onSelect: (placeId: string | null) => void;
    onPickCoordinate: (lat: number, lng: number) => void;
    onConfirmPick: () => void;
    onChooseAnotherSpot: () => void;
    onCancelPick: () => void;
    onHotelClick: () => void;
}

const CATEGORY_PIN_PATHS: Record<Category, string> = {
    sights: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 11h6"/>',
    museums: '<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18"/>',
    events: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18M12 18.2c-1.8-1.5-3-2.7-3-4a1.6 1.6 0 0 1 3-.5 1.6 1.6 0 0 1 3 .5c0 1.3-1.2 2.5-3 4Z"/>',
    food: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 3c-1.3 2-2 4-2 7h4V3M17 10v11"/>',
    outdoors: '<path d="M12 3 6 11h4l-3 5h10l-3-5h4L12 3ZM12 16v5"/>',
    offbeat:
        '<path d="m12 3 1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3ZM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/>',
};

const HEART_BADGE = `<span class="map-pin__heart" aria-hidden="true"><svg viewBox="0 0 24 24" width="9" height="9" fill="currentColor"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg></span>`;

const HOTEL_GLYPH = `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18V7M3 14h18v4M21 18v-4a2 2 0 0 0-2-2h-8v2M7 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>`;

const PENDING_GLYPH = `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>`;

function pickPanelHint(hasPendingPick: boolean, online: boolean): string {
    if (hasPendingPick) {
        return online
            ? 'Check the pin on the map, then confirm this spot to save it as your hotel.'
            : 'You’re offline — address lookup needs a connection. Confirming saves these coordinates so you can rename the hotel in Trip.';
    }
    return online
        ? 'Click or tap anywhere on the map to place a temporary pin. You’ll confirm the spot before it saves.'
        : 'You’re offline — address lookup needs a connection. Pick a spot on the map and it will save coordinates to rename in Trip.';
}

function placeIcon(place: Place, selected: boolean, favourite: boolean): L.DivIcon {
    const meta = CATEGORY_META[place.category];
    const glyph = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CATEGORY_PIN_PATHS[place.category]}</svg>`;
    const html = `<span class="map-pin${selected ? ' is-selected' : ''}" style="--pin:${meta.color}">${glyph}${favourite ? HEART_BADGE : ''}</span>`;
    return L.divIcon({
        className: 'map-marker',
        html,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
    });
}

function hotelIcon(): L.DivIcon {
    return L.divIcon({
        className: 'map-marker',
        html: `<span class="map-pin map-pin--hotel">${HOTEL_GLYPH}</span>`,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
    });
}

function pendingIcon(): L.DivIcon {
    return L.divIcon({
        className: 'map-marker',
        html: `<span class="map-pin map-pin--pending">${PENDING_GLYPH}</span>`,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
    });
}

function clusterIcon(count: number): L.DivIcon {
    let size = 42;
    let sizeClass = '';
    if (count >= 4) {
        size = 48;
        sizeClass = ' map-cluster--md';
    }
    if (count >= 8) {
        size = 58;
        sizeClass = ' map-cluster--lg';
    }
    return L.divIcon({
        className: 'map-cluster-icon',
        html: `<span class="map-cluster${sizeClass}"><strong>${count}</strong><small>places</small></span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
    });
}

function mapPoints(places: readonly Place[], hotel: Hotel | null): L.LatLngTuple[] {
    const points: L.LatLngTuple[] = places.map(place => [place.lat, place.lng]);
    if (hotel) points.push([hotel.lat, hotel.lng]);
    return points;
}

function fitMapPoints(map: L.Map, points: L.LatLngTuple[], padding: number, animate: boolean): void {
    map.fitBounds(L.latLngBounds(points), { padding: [padding, padding], maxZoom: 13, animate });
}

function moveMapTo(map: L.Map, target: L.LatLngExpression, zoom: number, animate: boolean): void {
    if (animate) {
        map.flyTo(target, zoom, { duration: 0.55 });
    } else {
        map.setView(target, zoom, { animate: false });
    }
}

interface MapPickPanelProps {
    pendingPick: { lat: number; lng: number } | null;
    pinning: boolean;
    online: boolean;
    onConfirmPick: () => void;
    onChooseAnotherSpot: () => void;
    onCancelPick: () => void;
}

function MapPickPanel({
    pendingPick,
    pinning,
    online,
    onConfirmPick,
    onChooseAnotherSpot,
    onCancelPick,
}: MapPickPanelProps): ReactNode {
    return (
        <div className="map-pick-panel" role="region" aria-label="Choose hotel location">
            <span className="map-pick-panel__icon" aria-hidden="true">
                <Crosshair size={19} />
            </span>
            <div className="map-pick-panel__text" role="status" aria-live="polite">
                <strong>{pendingPick ? 'Temporary pin placed' : 'Drop your hotel pin'}</strong>
                <span>{pickPanelHint(pendingPick !== null, online)}</span>
            </div>
            <div className="map-pick-panel__actions">
                {pendingPick ? (
                    <>
                        <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            onClick={onConfirmPick}
                            disabled={pinning}
                        >
                            {pinning ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : null}
                            Use this spot
                        </button>
                        <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={onChooseAnotherSpot}
                            disabled={pinning}
                        >
                            Choose another spot
                        </button>
                    </>
                ) : null}
                <button type="button" className="btn btn--ghost btn--sm" onClick={onCancelPick} disabled={pinning}>
                    Cancel
                </button>
            </div>
        </div>
    );
}

function MapLoadingNote(): ReactNode {
    return (
        <div className="map-loading" role="status">
            <LoaderCircle size={17} className="spin" aria-hidden="true" />
            Pinning your hotel…
        </div>
    );
}

function MapTileNote({ tileIssue, pinning }: { tileIssue: boolean; pinning: boolean }): ReactNode {
    if (!tileIssue || pinning) return null;
    return (
        <div className="map-tile-note" role="status">
            Map tiles need a connection — your pins still work. Previously viewed tiles may still show.
        </div>
    );
}

export function MapView({
    places,
    selectedId,
    favouriteIds,
    hotel,
    pickMode,
    pendingPick,
    pinning,
    onSelect,
    onPickCoordinate,
    onConfirmPick,
    onChooseAnotherSpot,
    onCancelPick,
    onHotelClick,
}: MapViewProps): ReactNode {
    const city = useCity();
    const online = useOnlineStatus();
    const mapConfig = city.map;
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const placesLayerRef = useRef<MarkerClusterGroup | null>(null);
    const hotelLayerRef = useRef<L.LayerGroup | null>(null);
    const hotelMarkerRef = useRef<L.Marker | null>(null);
    const pendingLayerRef = useRef<L.LayerGroup | null>(null);
    const lastFlownIdRef = useRef<string | null>(null);
    const didInitialFitRef = useRef(false);
    const [tileIssue, setTileIssue] = useState(false);

    const onSelectRef = useRef(onSelect);
    const onPickCoordinateRef = useRef(onPickCoordinate);
    const onHotelClickRef = useRef(onHotelClick);
    const pickModeRef = useRef(pickMode);
    const pinningRef = useRef(pinning);
    const hotelRef = useRef(hotel);
    onSelectRef.current = onSelect;
    onPickCoordinateRef.current = onPickCoordinate;
    onHotelClickRef.current = onHotelClick;
    pickModeRef.current = pickMode;
    pinningRef.current = pinning;
    hotelRef.current = hotel;

    // Initialise Leaflet once.
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return undefined;

        const map = L.map(container, {
            center: mapConfig.center,
            zoom: mapConfig.zoom,
            zoomSnap: 0.5,
            minZoom: mapConfig.minZoom,
            maxZoom: 18,
            zoomControl: true,
            scrollWheelZoom: false,
            attributionControl: true,
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);

        const clusterGroup = new MarkerClusterGroup({
            maxClusterRadius: 46,
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            zoomToBoundsOnClick: true,
            disableClusteringAtZoom: 17,
            spiderfyDistanceMultiplier: 1.35,
            iconCreateFunction: (cluster): L.DivIcon => clusterIcon(cluster.getChildCount()),
            clusterLabel: (cluster): string => `${cluster.getChildCount()} places`,
        });
        if (!(clusterGroup instanceof L.Layer)) {
            throw new Error('Marker cluster group is not a Leaflet layer.');
        }
        map.addLayer(clusterGroup);
        placesLayerRef.current = clusterGroup;
        hotelLayerRef.current = L.layerGroup().addTo(map);
        pendingLayerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;

        map.on('click', (event: L.LeafletMouseEvent) => {
            if (pickModeRef.current && !pinningRef.current) {
                onPickCoordinateRef.current(event.latlng.lat, event.latlng.lng);
            }
        });
        map.on('tileerror', () => setTileIssue(true));

        const resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(container);
        const timer = window.setTimeout(() => map.invalidateSize(), 80);

        return (): void => {
            window.clearTimeout(timer);
            resizeObserver.disconnect();
            map.remove();
            mapRef.current = null;
            placesLayerRef.current = null;
            hotelLayerRef.current = null;
            hotelMarkerRef.current = null;
            pendingLayerRef.current = null;
            lastFlownIdRef.current = null;
            didInitialFitRef.current = false;
        };
    }, []);

    // Place markers (rebuilt when the visible set, selection or favourites change).
    useEffect(() => {
        const layer = placesLayerRef.current;
        if (!layer) return;
        layer.clearLayers();
        const favourites = new Set(favouriteIds);
        const markers: L.Marker[] = [];

        for (const place of places) {
            const selected = place.id === selectedId;
            const marker = L.marker([place.lat, place.lng], {
                icon: placeIcon(place, selected, favourites.has(place.id)),
                title: `${place.name} — ${CATEGORY_META[place.category].label}`,
                alt: place.name,
                keyboard: true,
                interactive: !pickMode,
                riseOnHover: true,
                zIndexOffset: selected ? 1000 : 0,
            });
            marker.on('click', (event: L.LeafletMouseEvent) => {
                L.DomEvent.stopPropagation(event.originalEvent);
                onSelectRef.current(place.id);
            });
            markers.push(marker);
        }

        layer.addLayers(markers);

        // On first load, frame every place (and the hotel, if pinned) so nothing hides off-screen —
        // on a narrow phone this naturally picks a slightly wider zoom than on desktop.
        const map = mapRef.current;
        if (!didInitialFitRef.current && map && places.length > 0) {
            didInitialFitRef.current = true;
            const points = mapPoints(places, hotelRef.current);
            if (points.length > 1) {
                fitMapPoints(map, points, 44, false);
            }
        }
    }, [places, selectedId, favouriteIds, pickMode]);

    // Hotel marker.
    useEffect(() => {
        const layer = hotelLayerRef.current;
        if (!layer) return;

        // Permanently bound Leaflet tooltips do not always disappear with their marker,
        // so close and remove the previous tooltip explicitly before swapping the pin.
        const previousMarker = hotelMarkerRef.current;
        if (previousMarker) {
            const previousTooltip = previousMarker.getTooltip();
            previousMarker.unbindTooltip();
            previousTooltip?.remove();
            layer.removeLayer(previousMarker);
            hotelMarkerRef.current = null;
        }
        layer.clearLayers();
        if (!hotel) return;

        const marker = L.marker([hotel.lat, hotel.lng], {
            icon: hotelIcon(),
            title: `Your hotel: ${hotel.name}`,
            alt: `Your hotel: ${hotel.name}`,
            keyboard: true,
            zIndexOffset: 900,
        });
        marker.bindTooltip('Your hotel', {
            permanent: true,
            direction: 'top',
            offset: L.point(0, -27),
            className: 'hotel-tooltip',
            opacity: 1,
        });
        marker.on('click', (event: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(event.originalEvent);
            if (pickModeRef.current) return;
            onHotelClickRef.current();
        });
        marker.addTo(layer);
        hotelMarkerRef.current = marker;

        const iconElement = marker.getElement();
        if (iconElement) {
            iconElement.setAttribute('aria-label', `Your hotel: ${hotel.name} — open hotel settings`);
            const handleKeyDown = (event: KeyboardEvent): void => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                event.stopPropagation();
                if (pickModeRef.current) return;
                onHotelClickRef.current();
            };
            iconElement.addEventListener('keydown', handleKeyDown);
        }
    }, [hotel]);

    // Temporary pin for the pending hotel spot (saved only after confirmation).
    useEffect(() => {
        const layer = pendingLayerRef.current;
        if (!layer) return;
        layer.clearLayers();
        if (!pendingPick) return;

        const marker = L.marker([pendingPick.lat, pendingPick.lng], {
            icon: pendingIcon(),
            interactive: false,
            keyboard: false,
            zIndexOffset: 1100,
        });
        marker.addTo(layer);
    }, [pendingPick]);

    // Fly to a newly selected place (unless we are currently picking a hotel).
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        if (!selectedId) {
            lastFlownIdRef.current = null;
            return;
        }
        if (pickMode) return;
        const place = places.find(item => item.id === selectedId);
        if (!place) return;
        if (lastFlownIdRef.current === selectedId) return;
        lastFlownIdRef.current = selectedId;
        const target: L.LatLngTuple = [place.lat, place.lng];
        const targetZoom = Math.max(map.getZoom(), 17);
        if (prefersReducedMotion()) {
            map.setView(target, targetZoom, { animate: false });
        } else {
            map.flyTo(target, targetZoom, {
                duration: 0.55,
                easeLinearity: 0.25,
            });
        }
    }, [selectedId, places, pickMode]);

    const fitAllPlaces = (): void => {
        const map = mapRef.current;
        if (!map) return;
        const reducedMotion = prefersReducedMotion();
        const points = mapPoints(places, hotel);
        if (points.length === 0) return;
        if (points.length === 1 && points[0]) {
            lastFlownIdRef.current = null;
            moveMapTo(map, points[0], 17, !reducedMotion);
            return;
        }
        fitMapPoints(map, points, 48, !reducedMotion);
    };

    const handleRecenter = (): void => {
        lastFlownIdRef.current = null;
        onSelectRef.current(null);
        const map = mapRef.current;
        if (!map) return;
        const reducedMotion = prefersReducedMotion();
        const points = mapPoints(places, hotel);
        if (points.length > 1) {
            fitMapPoints(map, points, 48, !reducedMotion);
        } else {
            moveMapTo(map, mapConfig.center, mapConfig.zoom, !reducedMotion);
        }
    };

    return (
        <div
            className={`map-shell${pickMode ? ' map-shell--picking' : ''}`}
            role="region"
            aria-label={`Interactive map of ${city.name} places and your hotel`}
        >
            <div ref={containerRef} className="map-canvas" />

            <div className="map-controls">
                <button
                    type="button"
                    className="map-control-btn"
                    onClick={handleRecenter}
                    aria-label="Reset map view to show all places and clear selection"
                    title="Reset map view"
                >
                    <LocateFixed size={18} aria-hidden="true" />
                </button>
                <button
                    type="button"
                    className="map-control-btn"
                    onClick={fitAllPlaces}
                    aria-label="Fit all visible places on the map"
                    title="Fit all places"
                >
                    <Maximize2 size={18} aria-hidden="true" />
                </button>
            </div>

            {pickMode ? (
                <MapPickPanel
                    pendingPick={pendingPick}
                    pinning={pinning}
                    online={online}
                    onConfirmPick={onConfirmPick}
                    onChooseAnotherSpot={onChooseAnotherSpot}
                    onCancelPick={onCancelPick}
                />
            ) : null}

            {pinning ? <MapLoadingNote /> : null}

            <MapTileNote tileIssue={tileIssue} pinning={pinning} />
        </div>
    );
}
