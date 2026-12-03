import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, Search, ShieldCheck, UserRound, Users } from 'lucide-react'
import { formatNumber } from '../lib/format.js'
import { supabase } from '../lib/supabase.js'

function asNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatAdminDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function userDate(user, key) {
  const timestamp = new Date(user?.[key] ?? 0).getTime()
  return Number.isFinite(timestamp) ? timestamp : 0
}

function userName(user) {
  return (
    user?.name ||
    user?.full_name ||
    user?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    ''
  )
}

function normalizeStats(raw) {
  const base = Array.isArray(raw) ? raw[0] ?? {} : raw ?? {}
  const users = Array.isArray(base.users)
    ? base.users
    : Array.isArray(base.registered_users)
      ? base.registered_users
      : Array.isArray(base.registeredUsers)
        ? base.registeredUsers
        : []

  return {
    total_registered: asNumber(base.total_registered),
    new_users_7d: asNumber(base.new_users_7d),
    guest_devices_total: asNumber(base.guest_devices_total),
    guest_devices_7d: asNumber(base.guest_devices_7d),
    active_users_24h: asNumber(base.active_users_24h),
    active_users_7d: asNumber(base.active_users_7d),
    active_users_30d: asNumber(base.active_users_30d),
    users_with_routine: asNumber(base.users_with_routine),
    total_sessions: asNumber(base.total_sessions),
    users,
  }
}

export default function AdminPanel() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  async function loadStats() {
    setLoading(true)
    setError('')
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado en esta instalación.')
      }
      const { data, error: rpcError } = await supabase.rpc('get_admin_stats')
      if (rpcError) throw rpcError
      setStats(normalizeStats(data))
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'No pudimos cargar las métricas de administración.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStats()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const totalRegistered = stats?.total_registered ?? 0
  const usersWithRoutine = stats?.users_with_routine ?? 0
  const adoption = totalRegistered
    ? Math.round((usersWithRoutine / totalRegistered) * 100)
    : 0

  const users = stats?.users ?? []
  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return users
      .filter((user) => {
        if (!needle) return true
        return `${userName(user)} ${user?.email ?? ''}`
          .toLowerCase()
          .includes(needle)
      })
      .sort(
        (a, b) =>
          userDate(b, 'last_active_at') - userDate(a, 'last_active_at') ||
          userDate(b, 'created_at') - userDate(a, 'created_at'),
      )
  }, [query, users])

  const summary = [
    {
      label: 'Con cuenta (Google)',
      value: formatNumber(totalRegistered),
      sub: `+${formatNumber(stats?.new_users_7d)} esta semana`,
    },
    {
      label: 'Sin cuenta (Anónimos)',
      value: formatNumber(stats?.guest_devices_total),
      sub: `${formatNumber(stats?.guest_devices_7d)} activos en 7d`,
    },
    {
      label: 'Activos hoy (24h)',
      value: formatNumber(stats?.active_users_24h),
      sub: 'Cuentas y dispositivos',
    },
    {
      label: 'Activos (7d / 30d)',
      value: `${formatNumber(stats?.active_users_7d)} / ${formatNumber(stats?.active_users_30d)}`,
      sub: 'Últimos 7 y 30 días',
    },
    {
      label: 'Con rutina cargada',
      value: `${formatNumber(usersWithRoutine)} / ${formatNumber(totalRegistered)}`,
      sub: `${adoption}% de adopción`,
    },
    {
      label: 'Sesiones totales',
      value: formatNumber(stats?.total_sessions),
      sub: 'Registros históricos',
    },
  ]

  return (
    <div className="admin">
      <header className="screen-head admin__head">
        <div>
          <span className="admin__kicker">Acceso exclusivo</span>
          <h1>Administrador</h1>
          <p>Uso general de CARGA y actividad de las cuentas registradas.</p>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={loadStats}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            aria-hidden="true"
            className={loading ? 'is-spinning' : undefined}
          />
          {loading ? 'Actualizando…' : 'Actualizar'}
        </button>
      </header>

      {error && (
        <div className="inline-error" role="alert">
          <ShieldCheck size={18} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {!stats && loading ? (
        <p className="admin__loading">Cargando métricas…</p>
      ) : (
        <>
          <section className="admin-stats" aria-label="Resumen general">
            {summary.map((item) => (
              <article className="admin-stat" key={item.label}>
                <span className="admin-stat__label">{item.label}</span>
                <strong className="admin-stat__value">{item.value}</strong>
                <span className="admin-stat__sub">{item.sub}</span>
              </article>
            ))}
          </section>

          <section className="admin-users" aria-labelledby="admin-users-title">
            <div className="admin-users__head">
              <div>
                <h2 id="admin-users-title">Usuarios registrados</h2>
                <p>{filteredUsers.length} cuentas visibles</p>
              </div>
              <Users size={20} aria-hidden="true" />
            </div>

            <label className="admin-search">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar por nombre o correo"
                aria-label="Buscar usuarios"
              />
            </label>

            {filteredUsers.length ? (
              <ul className="admin-user-list">
                {filteredUsers.map((user, index) => {
                  const name = userName(user)
                  const email = user?.email ?? ''
                  return (
                    <li
                      className="admin-user"
                      key={user?.id ?? `${email}-${index}`}
                    >
                      <div className="admin-user__identity">
                        <span className="admin-user__icon">
                          <UserRound size={17} aria-hidden="true" />
                        </span>
                        <div>
                          <strong>{name || email || 'Sin nombre'}</strong>
                          <span>{email || 'Sin correo'}</span>
                        </div>
                      </div>

                      <dl className="admin-user__meta">
                        <div>
                          <dt>Registro</dt>
                          <dd>{formatAdminDate(user?.created_at)}</dd>
                        </div>
                        <div>
                          <dt>Última actividad</dt>
                          <dd>{formatAdminDate(user?.last_active_at)}</dd>
                        </div>
                        <div>
                          <dt>Rutina</dt>
                          <dd>{asNumber(user?.days_count)} días</dd>
                        </div>
                        <div>
                          <dt>Sesiones</dt>
                          <dd>{asNumber(user?.sessions_count)}</dd>
                        </div>
                      </dl>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="empty-copy">
                {users.length
                  ? 'No hay usuarios que coincidan con la búsqueda.'
                  : 'Todavía no hay usuarios registrados.'}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
