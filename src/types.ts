export type Category = 'sights' | 'museums' | 'events' | 'food' | 'outdoors' | 'offbeat';

export type CostKind = 'free' | 'free-day' | 'paid' | 'tip';

export type TabId = 'explore' | 'map' | 'trip' | 'plan' | 'essentials';

export type DayId = 1 | 2;

export type FlightDirection = 'incoming' | 'outgoing';

export type WarsawAirportCode = 'WAW' | 'WMI';

export interface Flight {
  id: string;
  direction: FlightDirection;
  /** Airline + number as typed, e.g. "LO 280". */
  flightNumber: string;
  /** Warsaw-side airport: arrival airport for incoming flights, departure airport for outgoing. */
  airport: WarsawAirportCode;
  /** City or airport at the other end of the route, e.g. "London Heathrow (LHR)". */
  city: string;
  /** Local date at the origin airport, YYYY-MM-DD. */
  date: string;
  /** Local departure time, HH:MM. */
  departureTime: string;
  /** Local arrival time, HH:MM (optional). */
  arrivalTime?: string;
  notes?: string;
}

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
  /** Fixed calendar date for one-off events, e.g. "Wed 6 Jan 2027". */
  eventDate?: string;
  /** Timed programme for an event, shown on cards and in the detail dialog. */
  eventSchedule?: Array<{
    time: string;
    label: string;
  }>;
  /** Preferred start time when adding to the plan (defaults to the next free slot). */
  suggestedTime?: string;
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
