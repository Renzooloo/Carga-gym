import { Check, Flag } from 'lucide-react'
import Sheet from './Sheet.jsx'
import { formatClock } from '../lib/format.js'

export default function SummarySheet({ summary, onClose }) {
  if (!summary) return null

  const cardioSeconds =
    Number(summary.cardio?.seconds) ||
    (Number(summary.cardio?.minutes) || 0) * 60

  return (
    <Sheet
      open
      onClose={onClose}
      title="Sesión guardada"
      subtitle={summary.dayTitle}
      tone="light"
      size="auto"
      className="summary-sheet"
    >
      <div className="summary">
        <div className="summary__top">
          <div>
            <p className="summary__label">Tiempo total</p>
            <p className="summary__time">{formatClock(summary.duration)}</p>
          </div>
          <span className="stamp" aria-hidden="true">
            HECHO
          </span>
        </div>

        <dl className="summary__stats">
          <div>
            <dt>Completados</dt>
            <dd>
              {summary.done}
              <span> de {summary.total}</span>
            </dd>
          </div>
          <div>
            <dt>Pospuestos</dt>
            <dd>{summary.skipped}</dd>
          </div>
        </dl>

        {summary.cardio?.enabled && (
          <div
            className={`summary__cardio${
              summary.cardio.done ? ' is-done' : ''
            }`}
          >
            <span>Cardio</span>
            <strong>
              {summary.cardio.done ? 'Completado' : 'Pendiente'}
              {cardioSeconds > 0
                ? ` · ${formatClock(cardioSeconds * 1000)}`
                : ''}
              {summary.cardio.type ? ` · ${summary.cardio.type}` : ''}
            </strong>
          </div>
        )}

        <p className="summary__note">
          El cronómetro se detuvo y los pesos quedaron guardados para la próxima
          vez.
        </p>

        {summary.note && (
          <div className="summary__day-note">
            <span>Nota del día</span>
            <p>{summary.note}</p>
          </div>
        )}

        {summary.nextTitle && (
          <div className="summary__next">
            <Flag size={18} aria-hidden="true" />
            <div>
              <span>Lo que sigue</span>
              <strong>
                Día {summary.nextDayNumber} · {summary.nextTitle}
              </strong>
            </div>
          </div>
        )}

        <button type="button" className="btn btn--primary btn--block" onClick={onClose}>
          <Check size={20} aria-hidden="true" />
          Volver al inicio
        </button>
      </div>
    </Sheet>
  )
}
