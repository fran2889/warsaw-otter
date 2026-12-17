export type Category = 'sights' | 'museums' | 'food' | 'outdoors' | 'offbeat';

export type CostKind = 'free' | 'free-day' | 'paid' | 'tip';

export type TabId = 'explore' | 'map' | 'plan' | 'essentials';

export type DayId = 1 | 2;

export interface Place {
  id: string;
  name: string;
  category: Category;
  area: string;
  costKind: CostKind;
  /** Short badge shown on cards, e.g. "Free", "Free Wed", "10 zł · free Thu". */
  costLabel: string;
  /** Full, plain-language price explanation. */
  priceNote: string;
  /** Minimum realistic spend per person in PLN (0 when free or free on some days). */
  minCost: number;
  /** Typical upper-end spend per person in PLN (0 for always-free places). */
  maxCost: number;
  durationMin: number;
  summary: string;
  why: string;
  tip: string;
  address: string;
  hours: string;
  freeDay?: string;
  lat: number;
  lng: number;
  tags: string[];
  website?: {
    label: string;
    url: string;
  };
}

export interface ScheduleEntry {
  id: string;
  placeId: string;
  day: DayId;
  /** Local time in 24-hour "HH:MM" format. */
  time: string;
}

export interface Hotel {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export interface DayMeta {
  id: DayId;
  label: string;
  title: string;
  kicker: string;
  summary: string;
}

export interface ExploreFilters {
  category: 'all' | Category;
  freeOnly: boolean;
  favouritesOnly: boolean;
  query: string;
}
