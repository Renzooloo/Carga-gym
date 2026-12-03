import { CalendarClock, Sparkles } from 'lucide-react'
import { useToast } from './Toast.jsx'
import {
  getRoutineCalendarDays,
  shouldRenewRoutine,
  useStore,
} from '../state/store.jsx'

export default function RoutineRenewalCard({ onOpenRoutine }) {
  const { state, dispatch } = useStore()
  const { toast } = useToast()

  if (!shouldRenewRoutine(state)) return null

  const days = getRoutineCalendarDays(state.routineStartedAt)

  function keepRoutine() {
    dispatch({ type: 'RENEW_ROUTINE' })
    toast('Seguimos con la rutina actual. Te volvemos a preguntar en 30 días.')
  }

  return (
    <section className="renewal-card" aria-labelledby="renewal-title">
      <div className="renewal-card__head">
        <span className="renewal-card__icon">
          <CalendarClock size={21} aria-hidden="true" />
        </span>
        <div>
          <span className="renewal-card__kicker">
            {days} días de calendario
          </span>
          <h2 id="renewal-title">Ya cumpliste un mes con esta rutina</h2>
          <p>¿Querés cargar una rutina nueva o seguir un mes más con la actual?</p>
        </div>
      </div>

      <div className="renewal-card__actions">
        <button
          type="button"
          className="btn btn--yellow"
          onClick={() => onOpenRoutine?.()}
        >
          <Sparkles size={18} aria-hidden="true" />
          Cargar rutina nueva
        </button>
        <button
          type="button"
          className="btn btn--outline-dark"
          onClick={keepRoutine}
        >
          Seguir con la actual
        </button>
      </div>
    </section>
  )
}
