import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { formatCalories, formatLogDate, isEarlierLocalDay, localDateString } from '../../domain/dates'
import type { CalorieDefinition, DaySummary, Entry } from '../../domain/models'
import { buildQuickPicks, previewEntryInput } from '../../domain/preview'
import { EntryList } from '../../components/EntryList'
import { Modal } from '../../components/Modal'

interface CurrentDayScreenProps {
  active: DaySummary | null
  definitions?: CalorieDefinition[]
  entries?: Entry[]
  error: string
  busy: boolean
  draft: string
  retentionDay: DaySummary | null
  exporting: boolean
  onAdd: (rawText: string) => Promise<boolean>
  onDraftChange: (value: string) => void
  onSelectEntry: (entry: Entry) => void
  onHistory: () => void
  onDefinitions: () => void
  onInstall: () => void
  onData: () => void
  onExportHistory: () => Promise<void>
  onComplete: () => Promise<void>
}

export function CurrentDayScreen({
  active, definitions = [], entries = [], error, busy, draft, retentionDay, exporting, onAdd, onDraftChange,
  onSelectEntry, onHistory, onDefinitions, onInstall, onData, onExportHistory, onComplete,
}: CurrentDayScreenProps) {
  const [confirmCompletion, setConfirmCompletion] = useState(false)
  const logDate = active?.day.logDate ?? localDateString()

  return (
    <main className="screen">
      <header className="topbar">
        <div>
          <p className="eyebrow">{formatLogDate(logDate)}</p>
          <div className="total" aria-label={`${formatCalories(active?.totalCalories ?? 0)} kilokalorier totalt`}>
            <strong>{formatCalories(active?.totalCalories ?? 0)}</strong>
            <span>kcal</span>
          </div>
        </div>
        <nav className="topbar__actions" aria-label="Hovednavigasjon">
          <button type="button" className="text-button" onClick={onDefinitions}>Definisjoner</button>
          <button type="button" className="text-button" onClick={onInstall}>Installer</button>
          <button type="button" className="text-button" onClick={onData}>Data</button>
          <button type="button" className="button button--secondary button--compact" onClick={onHistory}>Historikk</button>
        </nav>
      </header>

      {active && isEarlierLocalDay(active.day.logDate) && (
        <p className="day-warning" role="status">Denne dagen er fortsatt åpen fra {formatLogDate(active.day.logDate, { day: 'numeric', month: 'numeric' })}.</p>
      )}

      <section className="entries-section" aria-labelledby="entries-heading">
        <div className="section-heading">
          <h1 id="entries-heading">
            Dagens innlegg
            {(active?.entries.length ?? 0) > 0 && (
              <span className="entry-count-badge">{active?.entries.length}</span>
            )}
          </h1>
          {active && (
            <button
              type="button"
              className="text-button text-button--danger"
              onClick={() => setConfirmCompletion(true)}
              disabled={busy}
            >Avslutt dag</button>
          )}
        </div>
        <EntryList entries={active?.entries ?? []} onSelect={onSelectEntry} emptyText="Dagen er tom. Legg til det første du spiste." />
      </section>

      <EntryComposer
        error={error}
        busy={busy}
        value={draft}
        definitions={definitions}
        entries={entries}
        onChange={onDraftChange}
        onAdd={onAdd}
      />
      {confirmCompletion && (
        <Modal title="Avslutte dagen?" onClose={() => setConfirmCompletion(false)} labelledBy="complete-day-title">
          <p>Alle innlegg beholdes, og dagen flyttes til historikken.</p>
          {retentionDay && (
            <div className="retention-warning" role="alert">
              <strong>Historikken er full.</strong>
              <p>Når du avslutter dagen, fjernes {formatLogDate(retentionDay.day.logDate, { day: 'numeric', month: 'long', year: 'numeric' })} og tilhørende innlegg.</p>
              <button type="button" className="button button--secondary" disabled={exporting} onClick={() => { void onExportHistory() }}>
                {exporting ? 'Klargjør PDF…' : 'Eksporter historikken først'}
              </button>
            </div>
          )}
          <div className="modal__actions">
            <button type="button" className="button button--secondary" onClick={() => setConfirmCompletion(false)}>Avbryt</button>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => { setConfirmCompletion(false); void onComplete() }}
            >{busy ? 'Avslutter…' : 'Avslutt dag'}</button>
          </div>
        </Modal>
      )}
    </main>
  )
}

const staticExamples = ['15 g tran', '1,5 dl melk', '2 kjeks']

function EntryComposer({
  error, busy, value, definitions, entries, onChange, onAdd,
}: {
  error: string
  busy: boolean
  value: string
  definitions: CalorieDefinition[]
  entries: Entry[]
  onChange: (value: string) => void
  onAdd: (rawText: string) => Promise<boolean>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const preview = useMemo(() => previewEntryInput(value, definitions), [value, definitions])
  const quickPicks = useMemo(() => buildQuickPicks(definitions, entries, 4), [definitions, entries])
  const chips = quickPicks.length > 0 ? quickPicks : staticExamples

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (await onAdd(value)) onChange('')
  }

  return (
    <form className="composer" onSubmit={(event) => { void submit(event) }}>
        <label htmlFor="food-entry" className="sr-only">Hva spiste du?</label>
        <div className="composer__row">
          <input
            ref={inputRef}
            id="food-entry"
            name="entry"
            placeholder="Hva spiste du?"
            autoComplete="off"
            required
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-describedby={error ? 'composer-error' : preview ? 'composer-preview' : undefined}
          />
          <button className="button composer__submit" type="submit" disabled={busy} aria-label="Legg til innlegg">
            {busy ? '…' : 'Legg til'}
          </button>
        </div>
        {error && <p id="composer-error" className="form-error" role="alert">{error}</p>}
        {!error && preview && (
          <p
            id="composer-preview"
            className={`composer__preview composer__preview--${preview.status}`}
            role="status"
            aria-live="polite"
          >
            {preview.status === 'matched' && (
              <>
                <strong>= {formatCalories(preview.calories)} kcal</strong>
                <span> · {preview.quantity.toLocaleString('nb-NO')} × {preview.rate.toLocaleString('nb-NO')} kcal/{preview.basisLabel} ({preview.definitionName})</span>
              </>
            )}
            {preview.status === 'unknown' && (
              <>Ukjent definisjon for «{preview.label}» — du blir spurt om kaloriverdi ved lagring.</>
            )}
            {preview.status === 'ambiguous' && (
              <>Flere definisjoner matcher — du får velge ved lagring.</>
            )}
          </p>
        )}
        <div
          className="composer__examples"
          aria-label={quickPicks.length > 0 ? 'Hurtigvalg fra lagrede definisjoner' : 'Eksempler som fyller inn feltet'}
        >
          <span>{quickPicks.length > 0 ? 'Nylig:' : 'Prøv:'}</span>
          {chips.map((example) => (
            <button key={example} type="button" onClick={() => { onChange(example); inputRef.current?.focus() }}>{example}</button>
          ))}
        </div>
    </form>
  )
}
