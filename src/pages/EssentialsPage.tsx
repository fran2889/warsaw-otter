import {
    Bike,
    CalendarDays,
    CheckCircle2,
    Droplets,
    ExternalLink,
    Footprints,
    type LucideIcon,
    Phone,
    Plug,
    Shield,
    Ticket,
    TrainFront,
    TramFront,
    TriangleAlert,
    Wallet,
    Wine,
} from 'lucide-react';
import { useEffect } from 'react';

import { useCity } from '../cities/CityContext';
import type { InfoCard } from '../cities/types';
import { convertMoneyText, formatExchangeRateDescription, formatMoney } from '../lib/currency';
import type { Currency, ExchangeRate } from '../types';

interface EssentialsPageProps {
    currency: Currency;
    exchangeRate: ExchangeRate;
    focusSection?: string | null;
    onFocusSectionHandled?: () => void;
}

const INFO_ICONS: Record<InfoCard['icon'], LucideIcon> = {
    footprints: Footprints,
    tram: TramFront,
    metro: TrainFront,
    bike: Bike,
    phone: Phone,
    wallet: Wallet,
    calendar: CalendarDays,
    wine: Wine,
    shield: Shield,
    droplets: Droplets,
    plug: Plug,
};

const TOC = [
    { label: 'Getting around', target: 'getting-around-heading' },
    { label: 'Tickets', target: 'tickets-heading' },
    { label: 'Airport arrivals', target: 'arrivals-heading' },
    { label: 'Free days', target: 'free-days-heading' },
    { label: 'Good to know', target: 'good-to-know-heading' },
    { label: 'Phrases', target: 'phrases-heading' },
    { label: 'Sources', target: 'sources-heading' },
];

function jumpTo(headingId: string) {
    const target = document.getElementById(headingId);
    if (!target) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
}

export function EssentialsPage({
    currency,
    exchangeRate,
    focusSection = null,
    onFocusSectionHandled,
}: EssentialsPageProps) {
    const city = useCity();
    const copy = city.copy.essentials;
    const { tickets, freeDays, gettingAround, arrivals, phrases, touristInfo, sources } = city.essentials;
    const money = (text: string) => convertMoneyText(text, currency, exchangeRate);

    useEffect(() => {
        if (!focusSection) return undefined;
        const timer = window.setTimeout(() => {
            jumpTo(focusSection);
            onFocusSectionHandled?.();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [focusSection, onFocusSectionHandled]);

    return (
        <div className="page essentials-page">
            <header className="page-head">
                <p className="eyebrow">
                    <Ticket size={14} aria-hidden="true" />
                    Practicalities
                </p>
                <h1>{copy.title}</h1>
                <p className="page-head__lede">{copy.lede}</p>
            </header>

            <nav className="toc" aria-label="On this page">
                {TOC.map(item => (
                    <button
                        key={item.target}
                        type="button"
                        className="chip chip--toc"
                        onClick={() => jumpTo(item.target)}
                    >
                        {item.label}
                    </button>
                ))}
            </nav>

            <section className="essentials-section" aria-labelledby="getting-around-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">01 · Getting around</p>
                    <h2 id="getting-around-heading" tabIndex={-1}>
                        Feet first, transit second
                    </h2>
                    <p className="section-head__lede">{copy.gettingAroundLede}</p>
                </div>
                <div className="info-grid">
                    {gettingAround.map(card => {
                        const Icon = INFO_ICONS[card.icon];
                        return (
                            <article key={card.id} className="info-card">
                                <div className="info-card__head">
                                    <span className="info-card__icon" aria-hidden="true">
                                        <Icon size={20} />
                                    </span>
                                    <h3>{card.title}</h3>
                                </div>
                                <ul>
                                    {card.points.map(point => (
                                        <li key={point}>{money(point)}</li>
                                    ))}
                                </ul>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="essentials-section" aria-labelledby="tickets-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">02 · Tickets</p>
                    <h2 id="tickets-heading" tabIndex={-1}>
                        What a ticket costs
                    </h2>
                    <p className="section-head__lede">
                        {copy.ticketsLede}
                        {currency === 'EUR' ? ` Shown in euros at ${formatExchangeRateDescription(exchangeRate)}.` : ''}
                    </p>
                </div>

                <div className="table-wrap">
                    <table className="ticket-table">
                        <caption className="sr-only">{copy.ticketsCaption}</caption>
                        <thead>
                            <tr>
                                <th scope="col">Ticket</th>
                                <th scope="col">Standard</th>
                                <th scope="col">Reduced</th>
                                <th scope="col">Good to know</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tickets.map(row => (
                                <tr key={row.ticket}>
                                    <th scope="row">{row.ticket}</th>
                                    <td className="ticket-table__price">
                                        {formatMoney(row.pricePln, currency, exchangeRate, {
                                            alwaysTwoDecimals: true,
                                        })}
                                    </td>
                                    <td>
                                        {formatMoney(row.reducedPln, currency, exchangeRate, {
                                            alwaysTwoDecimals: true,
                                        })}
                                    </td>
                                    <td className="ticket-table__note">{row.note}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="callout callout--teal">
                    <Ticket size={20} aria-hidden="true" />
                    <div>
                        <strong>For your stay:</strong> {money(copy.ticketsCallout)}
                    </div>
                </div>
            </section>

            <section className="essentials-section" aria-labelledby="arrivals-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">03 · Arrivals</p>
                    <h2 id="arrivals-heading" tabIndex={-1}>
                        {copy.arrivalsHeading}
                    </h2>
                </div>
                <div className="arrival-grid">
                    {arrivals.map(airport => (
                        <article key={airport.id} className="arrival-card">
                            <div className="arrival-card__head">
                                <h3>{airport.name}</h3>
                                <span className="arrival-card__distance">{airport.distance}</span>
                            </div>
                            <ul>
                                {airport.lines.map(line => (
                                    <li key={line}>{money(line)}</li>
                                ))}
                            </ul>
                        </article>
                    ))}
                </div>
            </section>

            <section className="essentials-section" aria-labelledby="free-days-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">04 · Free days</p>
                    <h2 id="free-days-heading" tabIndex={-1}>
                        When entry is free
                    </h2>
                    <p className="section-head__lede">{copy.freeDaysLede}</p>
                </div>

                <ul className="cheat-list">
                    {freeDays.map(row => (
                        <li key={row.when} className="cheat-list__item">
                            <span className="cheat-list__when">{row.when}</span>
                            <div className="cheat-list__body">
                                <strong>{row.what}</strong>
                                <p>{money(row.detail)}</p>
                            </div>
                        </li>
                    ))}
                </ul>

                <div className="callout callout--warn">
                    <TriangleAlert size={20} aria-hidden="true" />
                    <div>
                        <strong>Closure traps to dodge:</strong> {copy.closureTraps}
                    </div>
                </div>
            </section>

            <section className="essentials-section" aria-labelledby="good-to-know-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">05 · Good to know</p>
                    <h2 id="good-to-know-heading" tabIndex={-1}>
                        Money, Sundays, safety &amp; small print
                    </h2>
                </div>
                <div className="info-grid">
                    {touristInfo.map(card => {
                        const Icon = INFO_ICONS[card.icon];
                        return (
                            <article key={card.id} className="info-card">
                                <div className="info-card__head">
                                    <span className="info-card__icon" aria-hidden="true">
                                        <Icon size={20} />
                                    </span>
                                    <h3>{card.title}</h3>
                                </div>
                                <ul>
                                    {card.points.map(point => (
                                        <li key={point}>{money(point)}</li>
                                    ))}
                                </ul>
                            </article>
                        );
                    })}
                </div>
            </section>

            <section className="essentials-section" aria-labelledby="phrases-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">06 · Phrases</p>
                    <h2 id="phrases-heading" tabIndex={-1}>
                        Eight words that open doors
                    </h2>
                    <p className="section-head__lede">{copy.phrasesLede}</p>
                </div>
                <ul className="phrase-grid">
                    {phrases.map(phrase => (
                        <li key={phrase.polish} className="phrase-card">
                            <span className="phrase-card__pl">{phrase.polish}</span>
                            <span className="phrase-card__say">“{phrase.say}”</span>
                            <span className="phrase-card__en">{phrase.english}</span>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="essentials-section" aria-labelledby="sources-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">07 · Sources</p>
                    <h2 id="sources-heading" tabIndex={-1}>
                        Checked, linked &amp; easy to verify
                    </h2>
                </div>
                <div className="sources-note">
                    <CheckCircle2 size={19} aria-hidden="true" />
                    <p>{copy.sourcesNote.replace('{date}', copy.sourcesCheckedOn)}</p>
                </div>
                <ul className="sources-list">
                    {sources.map(source => (
                        <li key={source.url}>
                            <a className="source-link" href={source.url} target="_blank" rel="noreferrer noopener">
                                <span>{source.label}</span>
                                <ExternalLink size={15} aria-hidden="true" />
                            </a>
                        </li>
                    ))}
                </ul>
                <p className="sources-footnote">
                    Map data © OpenStreetMap contributors (ODbL). Address search and map picking use OpenStreetMap
                    Nominatim. This guide is independent and unsponsored; prices are per person unless stated.
                </p>
            </section>
        </div>
    );
}
