/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { CalendarCheck, CalendarDays, CalendarPlus, Clock, Heart, Pencil } from 'lucide-react';
import type { ReactNode } from 'react';

import type { CategoryMeta } from '../lib/categories';
import { convertMoneyText } from '../lib/currency';
import { formatDayReference } from '../lib/dates';
import { formatDuration } from '../lib/format';
import type { Currency, ExchangeRate, Place, ScheduleEntry, TripDates } from '../types';

interface CategoryBadgeProps {
    meta: CategoryMeta;
}

export function CategoryBadge({ meta }: CategoryBadgeProps): ReactNode {
    const Icon = meta.icon;
    return (
        <span className="badge badge--category">
            <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
            {meta.label}
        </span>
    );
}

interface FavouriteButtonProps {
    place: Pick<Place, 'id' | 'name'>;
    isFavourite: boolean;
    onToggle: (placeId: string) => void;
    size?: number;
}

export function FavouriteButton({ place, isFavourite, onToggle, size = 19 }: FavouriteButtonProps): ReactNode {
    return (
        <button
            type="button"
            className={`icon-btn heart-btn${isFavourite ? ' is-active' : ''}`}
            aria-pressed={isFavourite}
            aria-label={isFavourite ? `Remove ${place.name} from favourites` : `Save ${place.name} to favourites`}
            onClick={() => onToggle(place.id)}
        >
            <Heart size={size} fill={isFavourite ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
    );
}

interface CostBadgeProps {
    place: Pick<Place, 'costKind' | 'costLabel'>;
    currency: Currency;
    exchangeRate: ExchangeRate;
    small?: boolean;
}

export function CostBadge({ place, currency, exchangeRate, small = false }: CostBadgeProps): ReactNode {
    return (
        <span className={`cost-badge cost-badge--${place.costKind}${small ? ' cost-badge--small' : ''}`}>
            {convertMoneyText(place.costLabel, currency, exchangeRate)}
        </span>
    );
}

interface PlaceTimingMetaProps {
    place: Pick<Place, 'eventDate' | 'durationMin'>;
    className?: string;
    eventClassName?: string;
}

export function PlaceTimingMeta({ place, className, eventClassName }: PlaceTimingMetaProps): ReactNode {
    if (place.eventDate) {
        const classes = [className, eventClassName].filter(Boolean).join(' ');
        return (
            <span className={classes || undefined}>
                <CalendarDays size={14} aria-hidden="true" />
                {place.eventDate}
            </span>
        );
    }
    return (
        <span className={className}>
            <Clock size={14} aria-hidden="true" />
            {formatDuration(place.durationMin)}
        </span>
    );
}

interface PlanActionsProps {
    variant: 'card' | 'detail' | 'map';
    place: Pick<Place, 'id' | 'name'>;
    scheduleEntry?: ScheduleEntry | null | undefined;
    tripDates: TripDates | null;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
}

interface PlanActionLayout {
    primaryClass: string;
    secondaryClass: string;
    primaryIconSize: number;
    secondaryIconSize: number;
}

const PLAN_ACTION_LAYOUT: Record<'detail' | 'map', PlanActionLayout> = {
    detail: {
        primaryClass: 'btn btn--primary',
        secondaryClass: 'btn btn--secondary',
        primaryIconSize: 17,
        secondaryIconSize: 16,
    },
    map: {
        primaryClass: 'btn btn--primary btn--sm',
        secondaryClass: 'btn btn--secondary btn--sm',
        primaryIconSize: 15,
        secondaryIconSize: 15,
    },
};

function planActionLabel(
    variant: 'detail' | 'map',
    dayReference: string,
    scheduleEntry: ScheduleEntry | null | undefined
): string {
    if (!scheduleEntry) return 'Add to plan';
    if (variant === 'detail') return `Edit schedule · ${dayReference}, ${scheduleEntry.time}`;
    return 'Edit plan';
}

interface CardPlanActionsProps {
    place: Pick<Place, 'id' | 'name'>;
    scheduleEntry: ScheduleEntry | null | undefined;
    dayReference: string;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
}

function CardPlanActions({
    place,
    scheduleEntry,
    dayReference,
    onQuickAdd,
    onSchedule,
}: CardPlanActionsProps): ReactNode {
    if (scheduleEntry) {
        return (
            <button
                type="button"
                className="btn btn--plan btn--sm is-scheduled"
                onClick={() => onSchedule(place.id)}
                aria-label={`Edit schedule for ${place.name} — ${dayReference} at ${scheduleEntry.time}`}
            >
                <CalendarCheck size={16} aria-hidden="true" />
                <span>
                    {dayReference} · {scheduleEntry.time}
                </span>
                <Pencil size={12} aria-hidden="true" />
            </button>
        );
    }
    return (
        <>
            <button
                type="button"
                className="btn btn--plan btn--sm"
                onClick={() => onQuickAdd(place.id)}
                aria-label={`Add ${place.name} to your plan`}
            >
                <CalendarPlus size={16} aria-hidden="true" />
                <span>Add to plan</span>
            </button>
            <button
                type="button"
                className="text-link"
                onClick={() => onSchedule(place.id)}
                aria-label={`Choose day and time for ${place.name}`}
            >
                <CalendarDays size={15} aria-hidden="true" />
                Choose day &amp; time
            </button>
        </>
    );
}

interface NonCardPlanActionsProps {
    variant: 'detail' | 'map';
    place: Pick<Place, 'id' | 'name'>;
    scheduleEntry: ScheduleEntry | null | undefined;
    dayReference: string;
    onQuickAdd: (placeId: string) => void;
    onSchedule: (placeId: string) => void;
}

function NonCardPlanActions({
    variant,
    place,
    scheduleEntry,
    dayReference,
    onQuickAdd,
    onSchedule,
}: NonCardPlanActionsProps): ReactNode {
    const layout = PLAN_ACTION_LAYOUT[variant === 'map' ? 'map' : 'detail'];
    const primaryLabel = planActionLabel(variant, dayReference, scheduleEntry);
    return (
        <>
            <button
                type="button"
                className={layout.primaryClass}
                onClick={() => (scheduleEntry ? onSchedule(place.id) : onQuickAdd(place.id))}
                aria-label={scheduleEntry ? undefined : `Add ${place.name} to your plan`}
            >
                {scheduleEntry ? (
                    <CalendarCheck size={layout.primaryIconSize} aria-hidden="true" />
                ) : (
                    <CalendarPlus size={layout.primaryIconSize} aria-hidden="true" />
                )}
                {primaryLabel}
            </button>
            {scheduleEntry ? null : (
                <button
                    type="button"
                    className={layout.secondaryClass}
                    onClick={() => onSchedule(place.id)}
                    aria-label={`Choose day and time for ${place.name}`}
                >
                    <CalendarDays size={layout.secondaryIconSize} aria-hidden="true" />
                    Choose day &amp; time
                </button>
            )}
        </>
    );
}

export function PlanActions({
    variant,
    place,
    scheduleEntry,
    tripDates,
    onQuickAdd,
    onSchedule,
}: PlanActionsProps): ReactNode {
    const dayReference = scheduleEntry ? formatDayReference(scheduleEntry.day, tripDates) : '';

    if (variant === 'card') {
        return (
            <CardPlanActions
                place={place}
                scheduleEntry={scheduleEntry}
                dayReference={dayReference}
                onQuickAdd={onQuickAdd}
                onSchedule={onSchedule}
            />
        );
    }
    return (
        <NonCardPlanActions
            variant={variant}
            place={place}
            scheduleEntry={scheduleEntry}
            dayReference={dayReference}
            onQuickAdd={onQuickAdd}
            onSchedule={onSchedule}
        />
    );
}
