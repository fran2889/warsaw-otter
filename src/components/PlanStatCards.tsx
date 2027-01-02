/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarDays, Coins, Footprints, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';

import { formatCostRange, formatExchangeRateDescription } from '../lib/currency';
import { formatDuration } from '../lib/format';
import type { PlanSummary } from '../lib/itinerary';
import type { Currency, ExchangeRate, Hotel } from '../types';

interface PlanStatCardsProps {
    summary: PlanSummary;
    perDayHint: string;
    currency: Currency;
    exchangeRate: ExchangeRate;
    hotel: Hotel | null;
}

export function PlanStatCards({ summary, perDayHint, currency, exchangeRate, hotel }: PlanStatCardsProps): ReactNode {
    return (
        <section className="plan-overview" aria-label="Plan summary">
            <div className="stat-card">
                <p className="stat-card__label">
                    <CalendarDays size={15} aria-hidden="true" />
                    Stops planned
                </p>
                <p className="stat-card__value">{summary.stopCount}</p>
                <p className="stat-card__hint">{perDayHint}</p>
            </div>
            <div className="stat-card">
                <p className="stat-card__label">
                    <Wallet size={15} aria-hidden="true" />
                    Food &amp; entries
                </p>
                <p className="stat-card__value">
                    {formatCostRange(summary.minCost, summary.maxCost, currency, exchangeRate)}
                </p>
                <p className="stat-card__hint">
                    per person · excludes transport
                    {currency === 'EUR' ? ` · converted at ${formatExchangeRateDescription(exchangeRate)}` : ''}
                </p>
            </div>
            <div className="stat-card">
                <p className="stat-card__label">
                    <Footprints size={15} aria-hidden="true" />
                    On foot
                </p>
                <p className="stat-card__value">{summary.stopCount > 0 ? `≈ ${summary.walkKm.toFixed(1)} km` : '—'}</p>
                <p className="stat-card__hint">
                    {summary.walkMin > 0 ? `≈ ${formatDuration(summary.walkMin)} ` : ''}
                    nearby legs{hotel ? ' + hotel' : ''}
                </p>
            </div>
            <div className="stat-card">
                <p className="stat-card__label">
                    <Coins size={15} aria-hidden="true" />
                    Free stops
                </p>
                <p className="stat-card__value">{summary.freeAlwaysCount}</p>
                <p className="stat-card__hint">
                    of {summary.stopCount} stops · {summary.freeDayCount} free-day{' '}
                    {summary.freeDayCount === 1 ? 'pick' : 'picks'}
                </p>
            </div>
        </section>
    );
}
