import {
  ChartColumn,
  House,
  ListChecks,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import Brand from './Brand.jsx'
import { formatLongDate } from '../lib/format.js'

export const NAV_ITEMS = [
  { id: 'today', label: 'Hoy', icon: House },
  { id: 'resumen', label: 'Resumen', icon: ChartColumn },
  { id: 'plan', label: 'Plan', icon: ListChecks },
  { id: 'backup', label: 'Ajustes', icon: SlidersHorizontal },
]

export function MobileHeader({
  isAdmin = false,
  adminActive = false,
  onAdmin,
  locked = false,
  onSignOut,
}) {
  return (
    <header
      className={`mobile-header${isAdmin ? ' mobile-header--admin' : ''}${
        locked ? ' mobile-header--locked' : ''
      }`}
    >
      <Brand />
      {locked ? (
        <button
          type="button"
          className="mobile-header__signout"
          onClick={onSignOut}
        >
          <LogOut size={15} aria-hidden="true" />
          Cerrar sesión
        </button>
      ) : (
        <>
          {isAdmin && (
            <button
              type="button"
              className={`admin-toggle${adminActive ? ' is-active' : ''}`}
              onClick={onAdmin}
              aria-label="Administrar"
              aria-pressed={adminActive}
            >
              <ShieldCheck size={17} aria-hidden="true" />
            </button>
          )}
          <span className="mobile-header__date">{formatLongDate()}</span>
        </>
      )}
    </header>
  )
}

export function BottomNav({ view, onChange }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon
        const active = view === item.id
        return (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav__item${active ? ' is-active' : ''}`}
            onClick={() => onChange(item.id)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={22} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}

export function Sidebar({
  view,
  onChange,
  month,
  week,
  isAdmin = false,
  adminActive = false,
  onAdmin,
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar__head">
        <Brand className="sidebar__brand" />
        {isAdmin && (
          <button
            type="button"
            className={`admin-toggle admin-toggle--dark${
              adminActive ? ' is-active' : ''
            }`}
            onClick={onAdmin}
            aria-label="Administrar"
            aria-pressed={adminActive}
          >
            <ShieldCheck size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      <nav className="sidebar__nav" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = view === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`sidebar__link${active ? ' is-active' : ''}`}
              onClick={() => onChange(item.id)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={21} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__cycle">
          <span className="sidebar__cycle-label">Mes {month}</span>
          <strong>Semana {week}</strong>
        </div>
        <p className="sidebar__save">
          <ShieldCheck size={16} aria-hidden="true" />
          Guardado automático
        </p>
      </div>
    </aside>
  )
}
