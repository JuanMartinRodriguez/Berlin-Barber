import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { AvailableDay } from '../types'

interface DateSelectorProps {
  days: AvailableDay[]
  selectedIso: string | null
  disabled: boolean
  onSelect: (dateIso: string) => void
}

export function DateSelector({ days, selectedIso, disabled, onSelect }: DateSelectorProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({ startX: 0, startScroll: 0, moved: false })
  const [isDragging, setIsDragging] = useState(false)
  const activeDay = days.find((day) => day.iso === selectedIso) ?? days[0]
  const monthLabel = useMemo(() => {
    if (!activeDay) return ''
    const label = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(activeDay.date)
    return label.charAt(0).toUpperCase() + label.slice(1)
  }, [activeDay])

  const scrollDates = (direction: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: direction * 260, behavior: 'smooth' })
  }

  const startDragging = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || !scrollRef.current) return
    dragRef.current = { startX: event.clientX, startScroll: scrollRef.current.scrollLeft, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsDragging(true)
  }

  const dragDates = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging || !scrollRef.current) return
    const distance = event.clientX - dragRef.current.startX
    if (Math.abs(distance) > 5) dragRef.current.moved = true
    scrollRef.current.scrollLeft = dragRef.current.startScroll - distance
  }

  const stopDragging = () => setIsDragging(false)

  return (
    <section className={`booking-section${disabled ? ' is-disabled' : ''}`} aria-labelledby="date-title">
      <div className="section-heading">
        <span className="section-number">3</span>
        <h2 id="date-title">Elegí el día</h2>
      </div>
      {disabled ? (
        <p className="section-hint">Primero seleccioná un servicio.</p>
      ) : (
        <div className="date-slider">
          <strong className="date-slider__month">{monthLabel}</strong>
          <span className="date-slider__hint" aria-hidden="true">Deslizá para ver más <ChevronRight size={14} /></span>
          <button type="button" className="date-slider__control date-slider__control--left" onClick={() => scrollDates(-1)} aria-label="Ver días anteriores">
            <ChevronLeft size={18} />
          </button>
          <div
            ref={scrollRef}
            className={`date-scroll${isDragging ? ' is-dragging' : ''}`}
            role="group"
            aria-label="Próximos 14 días"
            onPointerDown={startDragging}
            onPointerMove={dragDates}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
          >
            {days.map((day) => {
              const selected = day.iso === selectedIso
              return (
                <button
                  className={`date-card${selected ? ' is-selected' : ''}`}
                  type="button"
                  key={day.iso}
                  onClick={() => {
                    if (dragRef.current.moved) {
                      dragRef.current.moved = false
                      return
                    }
                    onSelect(day.iso)
                  }}
                  aria-pressed={selected}
                  aria-label={`${day.isToday ? 'Hoy, ' : ''}${day.shortWeekday} ${day.dayNumber}`}
                >
                  <span className="date-card__weekday">{day.shortWeekday}</span>
                  <strong className="date-card__number">{day.dayNumber}</strong>
                  <span className="date-card__today">{day.isToday ? 'Hoy' : '\u00A0'}</span>
                </button>
              )
            })}
          </div>
          <button type="button" className="date-slider__control date-slider__control--right" onClick={() => scrollDates(1)} aria-label="Ver días siguientes">
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </section>
  )
}
