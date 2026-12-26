import { CalendarDays, Compass, Info, Luggage, Map as MapIcon, MapPin, TriangleAlert, WifiOff } from 'lucide-react';
import { type MouseEvent, useEffect, useRef, useState } from 'react';

import { useCity } from '../cities/CityContext';
import type { CityMeta } from '../cities/types';
import { formatExchangeRateDescription, isExchangeRateStale } from '../lib/currency';
import type { Currency, ExchangeRate, TabId } from '../types';

const BASE_URL = import.meta.env.BASE_URL;

interface AppHeaderProps {
    tab: TabId;
    navigate: (tab: TabId) => void;
    plannedCount: number;
    online: boolean;
    currency: Currency;
    exchangeRate: ExchangeRate;
    onCurrencyChange: (currency: Currency) => void;
    cityMetas: CityMeta[];
    onSelectCity: (cityId: string) => void;
}

const CURRENCY_OPTIONS: Array<{ id: Currency; label: string; ariaLabel: string }> = [
    { id: 'PLN', label: 'zł', ariaLabel: 'Show prices in Polish złoty' },
    { id: 'EUR', label: '€', ariaLabel: 'Show prices in euros' },
];

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Compass }> = [
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'map', label: 'Map', icon: MapIcon },
    { id: 'trip', label: 'Trip', icon: Luggage },
    { id: 'plan', label: 'My plan', icon: CalendarDays },
    { id: 'essentials', label: 'Essentials', icon: Info },
];

export function AppHeader({
    tab,
    navigate,
    plannedCount,
    online,
    currency,
    exchangeRate,
    onCurrencyChange,
    cityMetas,
    onSelectCity,
}: AppHeaderProps) {
    const city = useCity();
    const [rateOpen, setRateOpen] = useState(false);
    const rateContextRef = useRef<HTMLDivElement>(null);
    const rateButtonRef = useRef<HTMLButtonElement>(null);
    const rateStale = isExchangeRateStale(exchangeRate);
    const handleNav = (event: MouseEvent<HTMLAnchorElement>, target: TabId) => {
        event.preventDefault();
        navigate(target);
    };

    useEffect(() => {
        setRateOpen(false);
    }, [tab]);

    useEffect(() => {
        if (!rateOpen) return undefined;
        const handlePointerDown = (event: PointerEvent) => {
            if (!rateContextRef.current?.contains(event.target as Node)) setRateOpen(false);
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setRateOpen(false);
            rateButtonRef.current?.focus();
        };
        document.addEventListener('pointerdown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [rateOpen]);

    return (
        <>
            <header className="site-header">
                <div className="site-header__inner">
                    <a
                        className="brand"
                        href={`#/${city.id}/explore`}
                        onClick={event => handleNav(event, 'explore')}
                        aria-label={`Warsaw Otter — ${city.name} guide, go to Explore`}
                    >
                        <img
                            className="brand__mark"
                            src={`${BASE_URL}icons/icon-192.png`}
                            width="42"
                            height="42"
                            alt=""
                        />
                        <span className="brand__text">
                            <span className="brand__name">Warsaw Otter</span>
                            <span className="brand__tagline">{city.copy.tagline}</span>
                        </span>
                    </a>

                    <div className="site-header__tools">
                        <nav className="primary-nav" aria-label="Primary">
                            {NAV_ITEMS.map(item => {
                                const Icon = item.icon;
                                const active = tab === item.id;
                                return (
                                    <a
                                        key={item.id}
                                        className={`nav-link${active ? ' is-active' : ''}`}
                                        href={`#/${city.id}/${item.id}`}
                                        onClick={event => handleNav(event, item.id)}
                                        aria-current={active ? 'page' : undefined}
                                    >
                                        <Icon size={17} strokeWidth={2} aria-hidden="true" />
                                        <span>{item.label}</span>
                                        {item.id === 'plan' ? (
                                            <span
                                                className="nav-link__count"
                                                aria-label={`${plannedCount} stops planned`}
                                            >
                                                {plannedCount}
                                            </span>
                                        ) : null}
                                    </a>
                                );
                            })}
                        </nav>

                        <label className="city-switcher">
                            <MapPin size={14} aria-hidden="true" />
                            <span className="sr-only">Choose city guide</span>
                            <select
                                className="city-switcher__select"
                                value={city.id}
                                onChange={event => onSelectCity(event.target.value)}
                            >
                                {cityMetas.map(meta => (
                                    <option key={meta.id} value={meta.id}>
                                        {meta.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <div className="currency-context" ref={rateContextRef}>
                            <div
                                className="currency-toggle"
                                role="group"
                                aria-label="Display currency"
                                title={formatExchangeRateDescription(exchangeRate)}
                            >
                                {CURRENCY_OPTIONS.map(option => (
                                    <button
                                        key={option.id}
                                        type="button"
                                        className={`currency-toggle__option${currency === option.id ? ' is-active' : ''}`}
                                        aria-pressed={currency === option.id}
                                        aria-label={option.ariaLabel}
                                        onClick={() => onCurrencyChange(option.id)}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>

                            <button
                                ref={rateButtonRef}
                                type="button"
                                className={`currency-info-btn${rateOpen ? ' is-open' : ''}${rateStale ? ' is-stale' : ''}`}
                                aria-label="Exchange rate details"
                                aria-expanded={rateOpen}
                                aria-controls={rateOpen ? 'exchange-rate-popover' : undefined}
                                onClick={() => setRateOpen(open => !open)}
                            >
                                <Info size={15} aria-hidden="true" />
                            </button>

                            {rateOpen ? (
                                <div
                                    id="exchange-rate-popover"
                                    className="currency-popover"
                                    role="region"
                                    aria-labelledby="exchange-rate-popover-title"
                                >
                                    <p id="exchange-rate-popover-title" className="currency-popover__title">
                                        EUR conversion rate
                                    </p>
                                    <p className="currency-popover__rate">
                                        {formatExchangeRateDescription(exchangeRate)}
                                    </p>
                                    <p className="currency-popover__note">
                                        Used when prices are shown in euros. Prices are stored in złoty.
                                    </p>
                                    {rateStale ? (
                                        <p className="currency-popover__stale">
                                            <TriangleAlert size={14} aria-hidden="true" />
                                            <span>
                                                This rate may be out of date — it refreshes automatically each day when
                                                you’re online.
                                            </span>
                                        </p>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        {!online ? (
                            <span className="status-chip status-chip--offline" role="status">
                                <WifiOff size={14} aria-hidden="true" />
                                <span>
                                    Offline<span className="status-chip__extra"> · saved</span>
                                </span>
                            </span>
                        ) : null}
                    </div>
                </div>
            </header>

            <nav className="mobile-nav" aria-label="Primary mobile">
                {NAV_ITEMS.map(item => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                        <a
                            key={item.id}
                            className={`mobile-nav__link${active ? ' is-active' : ''}`}
                            href={`#/${city.id}/${item.id}`}
                            onClick={event => handleNav(event, item.id)}
                            aria-current={active ? 'page' : undefined}
                        >
                            <span className="mobile-nav__icon">
                                <Icon size={21} strokeWidth={2} aria-hidden="true" />
                                {item.id === 'plan' ? (
                                    <span className="mobile-nav__count" aria-label={`${plannedCount} stops planned`}>
                                        {plannedCount}
                                    </span>
                                ) : null}
                            </span>
                            <span>{item.label}</span>
                        </a>
                    );
                })}
            </nav>
        </>
    );
}
