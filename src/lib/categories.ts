import { Building2, CalendarHeart, Landmark, type LucideIcon, Sparkles, Trees, UtensilsCrossed } from 'lucide-react';

import type { Category } from '../types';

export const CATEGORY_ORDER: Category[] = ['sights', 'museums', 'events', 'food', 'outdoors', 'offbeat'];

export const CATEGORY_LABELS: Record<Category, string> = {
    sights: 'Sights',
    museums: 'Museums',
    events: 'Events',
    food: 'Food & drink',
    outdoors: 'Outdoors',
    offbeat: 'Offbeat',
};

export interface CategoryMeta {
    id: Category;
    label: string;
    pluralLabel: string;
    icon: LucideIcon;
    /** Strong colour for markers and icon strokes. */
    color: string;
    /** Soft background for chips and badges. */
    soft: string;
    /** Ink colour with AA contrast on the soft background. */
    ink: string;
}

export const CATEGORY_META: Record<Category, CategoryMeta> = {
    sights: {
        id: 'sights',
        label: CATEGORY_LABELS.sights,
        pluralLabel: 'Sights',
        icon: Landmark,
        color: '#a33f28',
        soft: '#f4ded5',
        ink: '#6d2718',
    },
    museums: {
        id: 'museums',
        label: CATEGORY_LABELS.museums,
        pluralLabel: 'Museums',
        icon: Building2,
        color: '#35616f',
        soft: '#dce9ed',
        ink: '#203f49',
    },
    events: {
        id: 'events',
        label: CATEGORY_LABELS.events,
        pluralLabel: 'Events',
        icon: CalendarHeart,
        color: '#9a3b52',
        soft: '#f3dfe4',
        ink: '#632233',
    },
    food: {
        id: 'food',
        label: CATEGORY_LABELS.food,
        pluralLabel: 'Food & drink',
        icon: UtensilsCrossed,
        color: '#9a6517',
        soft: '#f5e7c8',
        ink: '#5e3c09',
    },
    outdoors: {
        id: 'outdoors',
        label: CATEGORY_LABELS.outdoors,
        pluralLabel: 'Outdoors',
        icon: Trees,
        color: '#53724f',
        soft: '#dee9d8',
        ink: '#32482f',
    },
    offbeat: {
        id: 'offbeat',
        label: CATEGORY_LABELS.offbeat,
        pluralLabel: 'Offbeat',
        icon: Sparkles,
        color: '#7c4c60',
        soft: '#efdfe6',
        ink: '#4e2b3b',
    },
};

export const CATEGORY_LIST: CategoryMeta[] = CATEGORY_ORDER.map(id => CATEGORY_META[id]);
