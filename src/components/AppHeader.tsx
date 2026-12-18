import { CalendarDays, Compass, Info, Luggage, Map as MapIcon, WifiOff } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { TabId } from '../types';

const BASE_URL = import.meta.env.BASE_URL;

interface AppHeaderProps {
  tab: TabId;
  navigate: (tab: TabId) => void;
  plannedCount: number;
  online: boolean;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Compass }> = [
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'map', label: 'Map', icon: MapIcon },
  { id: 'trip', label: 'Trip', icon: Luggage },
  { id: 'plan', label: 'My plan', icon: CalendarDays },
  { id: 'essentials', label: 'Essentials', icon: Info },
];

export function AppHeader({ tab, navigate, plannedCount, online }: AppHeaderProps) {
  const handleNav = (event: MouseEvent<HTMLAnchorElement>, target: TabId) => {
    event.preventDefault();
    navigate(target);
  };

  return (
    <>
      <header className="site-header">
        <div className="site-header__inner">
          <a
            className="brand"
            href="#explore"
            onClick={(event) => handleNav(event, 'explore')}
            aria-label="Warsaw Otter — go to Explore"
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
              <span className="brand__tagline">Two days in the Old Town</span>
            </span>
          </a>

          <nav className="primary-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <a
                  key={item.id}
                  className={`nav-link${active ? ' is-active' : ''}`}
                  href={`#${item.id}`}
                  onClick={(event) => handleNav(event, item.id)}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={17} strokeWidth={2} aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.id === 'plan' ? (
                    <span className="nav-link__count" aria-label={`${plannedCount} stops planned`}>
                      {plannedCount}
                    </span>
                  ) : null}
                </a>
              );
            })}
          </nav>

          {!online ? (
            <span className="status-chip status-chip--offline" role="status">
              <WifiOff size={14} aria-hidden="true" />
              <span>
                Offline<span className="status-chip__extra"> · saved</span>
              </span>
            </span>
          ) : null}
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Primary mobile">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <a
              key={item.id}
              className={`mobile-nav__link${active ? ' is-active' : ''}`}
              href={`#${item.id}`}
              onClick={(event) => handleNav(event, item.id)}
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
