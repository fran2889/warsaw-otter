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

import {
    ARRIVALS,
    FREE_DAY_CHEATSHEET,
    GETTING_AROUND,
    type InfoCard,
    PHRASES,
    SOURCES,
    TICKETS,
    TOURIST_INFO,
} from '../data/essentials';
import { convertMoneyText, formatExchangeRateDescription, formatMoney } from '../lib/currency';
import type { Currency, ExchangeRate } from '../types';

interface EssentialsPageProps {
    currency: Currency;
    exchangeRate: ExchangeRate;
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

export function EssentialsPage({ currency, exchangeRate }: EssentialsPageProps) {
    const money = (text: string) => convertMoneyText(text, currency, exchangeRate);
    return (
        <div className="page essentials-page">
            <header className="page-head">
                <p className="eyebrow">
                    <Ticket size={14} aria-hidden="true" />
                    Practicalities
                </p>
                <h1>Warsaw, decoded</h1>
                <p className="page-head__lede">
                    How to get from the airport, which ticket to buy, when the museums are free and how to order a
                    pączek without pointing. The useful stuff, in one place — and it works offline.
                </p>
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
                    <p className="section-head__lede">
                        The Old Town is made for wandering. For everything else, Warsaw’s trams, buses and two metro
                        lines are fast, frequent and easy to use.
                    </p>
                </div>
                <div className="info-grid">
                    {GETTING_AROUND.map(card => {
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
                        All the sights in this guide sit in Zone 1. Prices below are standard and reduced fares, checked
                        against Warsaw’s official tourist information in December 2026.
                        {currency === 'EUR' ? ` Shown in euros at ${formatExchangeRateDescription(exchangeRate)}.` : ''}
                    </p>
                </div>

                <div className="table-wrap">
                    <table className="ticket-table">
                        <caption className="sr-only">Public transport ticket prices in Warsaw</caption>
                        <thead>
                            <tr>
                                <th scope="col">Ticket</th>
                                <th scope="col">Standard</th>
                                <th scope="col">Reduced</th>
                                <th scope="col">Good to know</th>
                            </tr>
                        </thead>
                        <tbody>
                            {TICKETS.map(row => (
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
                        <strong>For this two-day plan:</strong>{' '}
                        {money(
                            'base yourself in Zone 1 and walk the Old Town. If you’ll ride three or more times in one day, the 24-hour ticket (15 zł) pays for itself. A 72-hour ticket (36 zł) is good value if you’re staying three days. Validate paper tickets as soon as you board, and remember the 266 zł fine for travelling without one.'
                        )}
                    </div>
                </div>
            </section>

            <section className="essentials-section" aria-labelledby="arrivals-heading">
                <div className="section-head section-head--compact">
                    <p className="eyebrow">03 · Arrivals</p>
                    <h2 id="arrivals-heading" tabIndex={-1}>
                        From the airport to the Old Town
                    </h2>
                </div>
                <div className="arrival-grid">
                    {ARRIVALS.map(airport => (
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
                    <p className="section-head__lede">
                        These are the windows worth knowing if you want to catch the big sights at their best value —
                        and the closure traps below matter whatever day you visit.
                    </p>
                </div>

                <ul className="cheat-list">
                    {FREE_DAY_CHEATSHEET.map(row => (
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
                        <strong>Closure traps to dodge:</strong> the Royal Castle, the National Museum and Łazienki’s
                        museum buildings are closed on Mondays. Fotoplastikon, POLIN, Wilanów Palace and the Warsaw
                        Rising Museum are closed on Tuesdays. On 6 January (Epiphany) the Royal Castle and Łazienki’s
                        museum buildings are also closed, though Łazienki’s gardens stay open. Wilanów Palace is closed
                        21 Dec 2026–31 Jan 2027 (the park stays open). Free days are busy — arrive at opening or late in
                        the day, and check official sites before you go.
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
                    {TOURIST_INFO.map(card => {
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
                    <p className="section-head__lede">
                        English is widely spoken by younger Varsovians, but a little Polish is always welcome.
                        Pronunciations are approximate.
                    </p>
                </div>
                <ul className="phrase-grid">
                    {PHRASES.map(phrase => (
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
                    <p>
                        Prices, opening hours and seasonal notes were checked on <strong>17–18 December 2026</strong>{' '}
                        against the official pages below. Free days, concert seasons and museum hours do change —
                        reconfirm before you build your day around them.
                    </p>
                </div>
                <ul className="sources-list">
                    {SOURCES.map(source => (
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
