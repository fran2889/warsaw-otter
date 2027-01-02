/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { Check, Copy, Info, Share2, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { useCity } from '../cities/CityContext';
import { pluralize } from '../lib/format';
import { buildShareUrl, encodeShareTrip, SHARE_URL_WARNING_LENGTH, ShareError } from '../lib/share';
import type { Flight, Hotel, ScheduleEntry, TripDates } from '../types';
import { Modal } from './Modal';

interface ShareDialogProps {
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    flights: Flight[];
    onClose: () => void;
}

type BuildStatus = 'idle' | 'loading' | 'ready' | 'error';

interface ShareOptionProps {
    id: string;
    checked: boolean;
    title: string;
    detail: string;
    onChange: (checked: boolean) => void;
}

function ShareOption({ id, checked, title, detail, onChange }: ShareOptionProps): ReactNode {
    return (
        <label className="share-option" htmlFor={id}>
            <input id={id} type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
            <span className="share-option__text">
                <strong>{title}</strong>
                <small>{detail}</small>
            </span>
        </label>
    );
}

interface ShareOptionsProps {
    hotel: Hotel | null;
    flights: Flight[];
    includeHotel: boolean;
    includeFlights: boolean;
    onHotelChange: (checked: boolean) => void;
    onFlightsChange: (checked: boolean) => void;
}

function ShareOptions({
    hotel,
    flights,
    includeHotel,
    includeFlights,
    onHotelChange,
    onFlightsChange,
}: ShareOptionsProps): ReactNode {
    if (!hotel && flights.length === 0) return null;
    return (
        <div className="share-options">
            {hotel ? (
                <ShareOption
                    id="share-include-hotel"
                    checked={includeHotel}
                    title="Include hotel"
                    detail={hotel.name}
                    onChange={onHotelChange}
                />
            ) : null}
            {flights.length > 0 ? (
                <ShareOption
                    id="share-include-flights"
                    checked={includeFlights}
                    title="Include flights"
                    detail={pluralize(flights.length, 'flight', 'flights')}
                    onChange={onFlightsChange}
                />
            ) : null}
        </div>
    );
}

function appBaseUrl(): string {
    return new URL(import.meta.env.BASE_URL, window.location.origin).href;
}

interface ShareContentInput {
    schedule: ScheduleEntry[];
    tripDates: TripDates | null;
    hotel: Hotel | null;
    flights: Flight[];
    includeHotel: boolean;
    includeFlights: boolean;
}

function hasLinkContent(input: ShareContentInput): boolean {
    return (
        input.schedule.length > 0 ||
        input.tripDates !== null ||
        (input.includeHotel && input.hotel !== null) ||
        (input.includeFlights && input.flights.length > 0)
    );
}

function buildHint(status: BuildStatus, error: string, copied: boolean, hasContent: boolean): string {
    if (copied) return 'Link copied to clipboard.';
    if (status === 'loading') return 'Building link…';
    if (status === 'error') return error;
    if (!hasContent) return 'Choose at least one thing to include.';
    return 'Self-contained link — the plan travels in the URL fragment, never sent to a server.';
}

interface ShareLinkFieldProps {
    link: string;
    status: BuildStatus;
    hint: string;
    copied: boolean;
    tooLong: boolean;
    canNativeShare: boolean;
    onCopy: () => void;
    onShare: () => void;
}

function ShareLinkField({
    link,
    status,
    hint,
    copied,
    tooLong,
    canNativeShare,
    onCopy,
    onShare,
}: ShareLinkFieldProps): ReactNode {
    const placeholder = status === 'loading' ? 'Building link…' : 'Nothing to share yet';
    return (
        <div className="share-link-field">
            <label className="field-label" htmlFor="share-link">
                Share link
            </label>
            <div className="share-link-row">
                <input
                    id="share-link"
                    className="text-input"
                    type="text"
                    readOnly
                    value={link}
                    placeholder={placeholder}
                    aria-describedby="share-link-hint"
                    onFocus={event => event.currentTarget.select()}
                />
                <button type="button" className="btn btn--primary" onClick={onCopy} disabled={!link}>
                    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    {copied ? 'Copied' : 'Copy link'}
                </button>
                {canNativeShare ? (
                    <button type="button" className="btn btn--secondary" onClick={onShare} disabled={!link}>
                        <Share2 size={16} aria-hidden="true" />
                        Share…
                    </button>
                ) : null}
            </div>
            <p
                id="share-link-hint"
                className={`form-hint${status === 'error' ? ' form-hint--error' : ''}`}
                role="status"
            >
                {hint}
            </p>
            {tooLong ? (
                <p className="form-hint form-hint--warn">
                    This link is {link.length.toLocaleString()} characters long — some messaging apps may truncate it.
                    Including fewer flights or shorter notes keeps it compact.
                </p>
            ) : null}
        </div>
    );
}

export function ShareDialog({ schedule, tripDates, hotel, flights, onClose }: ShareDialogProps): ReactNode {
    const city = useCity();
    const [includeHotel, setIncludeHotel] = useState(false);
    const [includeFlights, setIncludeFlights] = useState(false);
    const [status, setStatus] = useState<BuildStatus>('idle');
    const [link, setLink] = useState('');
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const content: ShareContentInput = { schedule, tripDates, hotel, flights, includeHotel, includeFlights };
    const hasContent = hasLinkContent(content);
    const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

    useEffect(() => {
        let cancelled = false;
        setCopied(false);
        if (!hasContent) {
            setStatus('idle');
            setLink('');
            setError('');
            return undefined;
        }
        setStatus('loading');
        setError('');
        encodeShareTrip({ city, ...content })
            .then(payload => {
                if (cancelled) return;
                setLink(buildShareUrl(appBaseUrl(), city.id, payload));
                setStatus('ready');
            })
            .catch((reason: unknown) => {
                if (cancelled) return;
                setLink('');
                setError(reason instanceof ShareError ? reason.message : 'Could not build a share link.');
                setStatus('error');
            });
        return (): void => {
            cancelled = true;
        };
    }, [city, hasContent, includeHotel, includeFlights, schedule, tripDates, hotel, flights]);

    const copyLink = async (): Promise<void> => {
        if (!link) return;
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setStatus('ready');
        } catch {
            setCopied(false);
            setError('Could not copy automatically — select the link and copy it manually.');
            setStatus('error');
        }
    };

    const shareLink = async (): Promise<void> => {
        if (!link) return;
        try {
            await navigator.share({ title: `Travel Otter — ${city.name} plan`, url: link });
        } catch {
            // The user dismissed the native share sheet or sharing was unavailable.
        }
    };

    return (
        <Modal open onClose={onClose} labelledBy="share-dialog-title">
            <div className="modal__head">
                <div>
                    <p className="eyebrow">Share</p>
                    <h2 id="share-dialog-title" className="modal__title">
                        Share your plan
                    </h2>
                </div>
                <button type="button" className="icon-btn" onClick={onClose} aria-label="Close share dialog">
                    <X size={19} aria-hidden="true" />
                </button>
            </div>

            <p className="modal__lede">
                Your plan and trip dates are included automatically. Choose whether to include extra trip details in the
                link.
            </p>

            <ShareOptions
                hotel={hotel}
                flights={flights}
                includeHotel={includeHotel}
                includeFlights={includeFlights}
                onHotelChange={setIncludeHotel}
                onFlightsChange={setIncludeFlights}
            />

            <p className="share-privacy-note">
                <Info size={16} aria-hidden="true" />
                <span>
                    Links are self-contained and <strong>not encrypted</strong>: anyone holding the link can read the
                    plan and any details you include. Hotel and flights stay out unless you tick them above. Nothing is
                    stored on a server.
                </span>
            </p>

            <ShareLinkField
                link={link}
                status={status}
                hint={buildHint(status, error, copied, hasContent)}
                copied={copied}
                tooLong={link.length > SHARE_URL_WARNING_LENGTH}
                canNativeShare={canNativeShare}
                onCopy={() => {
                    void copyLink();
                }}
                onShare={() => {
                    void shareLink();
                }}
            />

            <div className="modal__footer">
                <span className="modal__footer-spacer" />
                <div className="modal__footer-right">
                    <button type="button" className="btn btn--secondary" onClick={onClose}>
                        Done
                    </button>
                </div>
            </div>
        </Modal>
    );
}
