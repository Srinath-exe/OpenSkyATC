'use client'
/*
  Comm log + command line (00-MASTER-PLAN §2.5, UX 04 §2.1 "Comm log", §7.2, §10 "Comm log & command line",
  §G9 undo, §G12 log-line data attributes; design 01 A11.6 / A11.7).
  Lines come from `sim.radio`; the input goes through `sim.command()`; autocomplete from `sim.suggest()`.
*/
import * as React from 'react'
import styles from './CommLog.module.css'
import { Segmented, ScrollArea, Input, Menu, IconButton, Icon, Kbd, Tooltip, cx, usePrefersReducedMotion } from '@/design'
import type { MenuOption } from '@/design'
import type { RadioLine, Position } from '../hooks/useSimSelector'
import { aiName } from '@/components/atc/simStore'
import { sim, useSim, formatMmSs } from '../hooks/useSimSelector'
import { useShell } from '../shellContext'
import { usePersistedState } from '../hooks/usePersistedState'
import { LS, readJson, writeJson, EV_VOICE_ENGINE } from '../persist'
import { isSilent, fromEngine, spokenLine } from '@/lib/sim/dispatch'
import { parseCommand, tokenize, resolveCallsign } from '@/lib/sim/commands'
import { applyFix, explainCall, type Fault } from '@/lib/sim/explain'
import { describe } from '@/lib/sim/commandAst'
import { createBrowserRecognizer, createLocalRecognizer, browserSpeechAvailable, localSpeechAvailable, createNativeRecognizer, nativeSpeechAvailable, defaultAccent } from '@/lib/voice/recognizer'
import type { Recognizer, VoiceEngine } from '@/lib/voice/recognizer'
import { createServerRecognizer, serverSpeechAvailable, withServerSecondOpinion, better } from '@/lib/voice/asr-server'
import { diagKey, noteAttempt, saveAttempt } from '@/lib/voice/asr-diag'
import { understandHeard, biasNames } from '@/lib/voice/asr-nbest'
import { L1Client } from '@/lib/voice/l1'
import { autoSpeechOnDevice, defaultVoiceEngine } from '@/lib/models/manager'
import { voiceContext, positionOf } from '@/lib/voice/context'
import { liveRead, liveRoute } from '@/lib/voice/live'
import { donateCall, donating } from '@/lib/voice/donate'
import { setLiveCall } from '@/game/TaxiMap/feed'
import { sendCue, TUTOR_EVENT } from '@/components/atc/WorldMap/tutor'
import type { Position as FreqPosition } from '@/lib/sim/types'
import { keyLabel, useKey } from '../keybindings'

/** One filter per job: TOWER = ground + tower frequencies, APPROACH = approach + departure. */
type Filter = 'twr' | 'app' | 'all'
const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'ALL' }, { id: 'twr', label: 'TOWER' }, { id: 'app', label: 'APPROACH' },
]
const DEFAULT_FILTER: Record<Position, Filter> = { ground: 'twr', tower: 'twr', approach: 'app' }
const FILTER_POSITIONS: Record<Exclude<Filter, 'all'>, FreqPosition[]> = { twr: ['ground', 'tower'], app: ['approach', 'departure'] }
const CHARS_PER_S = 40
const MAX_SUGGESTIONS = 8
const HISTORY_MAX = 30
const EMERGENCY_RE = /\b(mayday|pan[- ]pan)\b/i
const SAY_AGAIN_RE = /say again/i

function lineStatus(l: RadioLine, now: number): string {
  if (l.status === 'undone') return 'undone'
  if (l.status === 'unable' || l.status === 'mismatch' || l.status === 'partial' || l.status === 'error') return l.status
  if (l.who === 'ATC' && l.undoUntil != null && now < l.undoUntil) return 'pending'
  return 'executed'
}

/** Types a line out at ~40 chars/s with a caret (UX §7.2); instant for old lines and reduced motion. */
function TypedText({ text, animate }: { text: string; animate: boolean }) {
  const [shown, setShown] = React.useState(animate ? 0 : text.length)
  React.useEffect(() => {
    if (!animate) { setShown(text.length); return }
    let n = 0
    setShown(0)
    const id = window.setInterval(() => {
      n = Math.min(text.length, n + 1)
      setShown(n)
      if (n >= text.length) window.clearInterval(id)
    }, 1000 / CHARS_PER_S)
    return () => window.clearInterval(id)
  }, [text, animate])
  const done = shown >= text.length
  return <>{done ? text : text.slice(0, shown)}{done ? null : <span className={styles.caret} aria-hidden="true" />}</>
}

/** UNDO chip with the shrinking ring; re-renders with sim time (10 Hz) only while a ring is open. */
function UndoChip({ line }: { line: RadioLine }) {
  const now = useSim((s) => s.time())
  const until = line.undoUntil ?? now
  const total = Math.max(0.001, until - line.at)
  const remaining = Math.max(0, until - now)
  const frac = Math.min(1, remaining / total)
  const r = 5
  const c = 2 * Math.PI * r
  return (
    <button
      type="button"
      className={cx(styles.chip, styles.chipUndo)}
      onClick={(e) => { e.stopPropagation(); sim.undo() }}
      title="Disregard this transmission before the pilot acts on it (U)"
      aria-label={`Undo, ${remaining.toFixed(1)} seconds left`}
      data-testid={`log-line-${line.key}-undo`}
      data-remaining={remaining.toFixed(1)}
    >
      <svg className={styles.ring} viewBox="0 0 14 14" aria-hidden="true">
        <circle className={styles.ringTrack} cx="7" cy="7" r={r} />
        <circle className={styles.ringFill} cx="7" cy="7" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <Icon name="undo-2" size={12} />
      UNDO {remaining.toFixed(1)}s
    </button>
  )
}

interface LineProps {
  line: RadioLine
  now: number
  animate: boolean
  undoable: boolean
  repeat: boolean
  selected: boolean
  onCorrect: (line: RadioLine) => void
}

const LogLine = React.memo(function LogLine({ line, now, animate, undoable, repeat, selected, onCorrect }: LineProps) {
  const status = lineStatus(line, now)
  const clickable = !!line.callsign
  const emergency = line.who === 'PILOT' && EMERGENCY_RE.test(line.text)
  const select = () => { if (!line.callsign) return; const a = sim.find(line.callsign); if (a) sim.select(a.id) }
  const canRepeat = repeat && !!line.ast && line.status !== 'undone'
  const canCorrect = line.who === 'ATC' && line.status === 'mismatch' && !!line.callsign
  return (
    <div
      id={`log-line-${line.key}`}
      className={styles.line}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={select}
      onKeyDown={(e) => { if (clickable && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); select() } }}
      data-testid="radio-line"
      data-who={line.who}
      data-key={line.key}
      data-callsign={line.callsign}
      data-status={status}
      data-emergency={emergency || undefined}
      data-clickable={clickable}
      data-selected={selected}
    >
      <span className={styles.time}>{formatMmSs(line.at)}</span>
      <span className={styles.who}>{line.aiPos ? aiName(line.aiPos) : line.who}</span>
      <span className={styles.text} data-testid="radio-text"><TypedText text={line.text} animate={animate} />{line.status === 'undone' ? <span className={styles.superseded}> · disregarded</span> : null}</span>
      <span className={styles.chips}>
        {undoable ? <UndoChip line={line} /> : null}
        {canRepeat ? (
          <button type="button" className={styles.chip} onClick={(e) => { e.stopPropagation(); if (line.ast) sim.dispatchAst(line.ast) }} title="Transmit again" data-testid={`log-line-${line.key}-repeat`}>
            <Icon name="rotate-ccw" size={12} />REPEAT
          </button>
        ) : null}
        {canCorrect ? (
          <button type="button" className={styles.chip} onClick={(e) => { e.stopPropagation(); onCorrect(line) }} title="Correct the readback" data-testid={`log-line-${line.key}-correct`}>
            <Icon name="corner-down-left" size={12} />CORRECT
          </button>
        ) : null}
      </span>
    </div>
  )
})

function lastTokenRange(text: string): { start: number; end: number } {
  if (/\s$/.test(text) || text === '') return { start: text.length, end: text.length }
  const start = text.lastIndexOf(' ') + 1
  return { start, end: text.length }
}

export function CommLog() {
  const shell = useShell()
  const talk = keyLabel(useKey('ptt'))
  const reduced = usePrefersReducedMotion()
  const position = useSim((s) => s.position)
  const radio = useSim((s) => s.radio)
  const selectedCs = useSim((s) => s.selected()?.callsign ?? null)
  const lastCallsign = useSim((s) => s.lastCallsign)
  const typedInstant = useSim((s) => s.settings.typedInstant)
  const undoKey = useSim((s) => s.undoableLine()?.key ?? null)
  const nowFloor = useSim((s) => Math.floor(s.time()))
  const hasEngine = useSim((s) => !!s.engine)
  /** Deterministic e2e runs assert radio text right after advance(): no typing animation in test mode (05 §3.1). */
  const testMode = useSim((s) => s.testMode)

  const [filters, setFilters] = usePersistedState<Partial<Record<Position, Filter>>>(LS.logFilter, {})
  const stored = filters[position]
  const filter: Filter = stored && FILTERS.some((f) => f.id === stored) ? stored : DEFAULT_FILTER[position]   // old 'gnd' choices fall back
  const setFilter = (f: Filter) => setFilters((m) => ({ ...m, [position]: f }))

  const lines = React.useMemo(() => {
    if (filter === 'all') return radio
    const allowed = FILTER_POSITIONS[filter]
    return radio.filter((l) => !l.position || allowed.includes(l.position))
  }, [radio, filter])

  // Which lines type out: only those that arrived after mount and are among the newest few.
  const mountKey = React.useRef<number | null>(null)
  if (mountKey.current == null) mountKey.current = radio.length ? radio[radio.length - 1].key : 0
  const animateFrom = mountKey.current

  // Repeat chips: an ATC line answered by "say again".
  const repeatKeys = React.useMemo(() => {
    const out = new Set<number>()
    for (let i = 0; i < radio.length; i++) {
      const l = radio[i]
      if (l.who !== 'PILOT' || !SAY_AGAIN_RE.test(l.text) || !l.callsign) continue
      for (let j = i - 1; j >= 0; j--) { const p = radio[j]; if (p.who === 'ATC' && p.callsign === l.callsign) { out.add(p.key); break } }
    }
    return out
  }, [radio])

  // Autoscroll bookkeeping (ScrollArea stickToBottom + "n new" pill).
  const [atBottom, setAtBottom] = React.useState(true)
  const [seenKey, setSeenKey] = React.useState(0)
  const lastKey = lines.length ? lines[lines.length - 1].key : 0
  React.useEffect(() => { if (atBottom && lastKey !== seenKey) setSeenKey(lastKey) }, [atBottom, lastKey, seenKey])
  const newCount = atBottom ? 0 : lines.reduce((n, l) => n + (l.key > seenKey ? 1 : 0), 0)

  // ---- command line ----
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [value, setValue] = React.useState('')
  const [focused, setFocused] = React.useState(false)
  const [active, setActive] = React.useState(-1)
  const [error, setError] = React.useState<{ text: string; token: string | null; faults?: Fault[]; heard?: string; was?: string } | null>(null)
  const [review, setReview] = React.useState<string | null>(null)
  const [shakeKey, setShakeKey] = React.useState(0)
  const [acceptKey, setAcceptKey] = React.useState(0)
  const [historyIdx, setHistoryIdx] = React.useState(-1)
  // while stepping through history the recalled text must not open the autocomplete (arrows keep walking the history)
  const historyMode = historyIdx >= 0
  const history = React.useRef<string[]>([])
  React.useEffect(() => { history.current = readJson<string[]>(LS.cmdHistory, []) }, [])

  const suggestions = React.useMemo(() => {
    if (!hasEngine || !focused || !value.trim()) return []
    try { return sim.suggest(value).slice(0, MAX_SUGGESTIONS) } catch { return [] }
  }, [value, focused, hasEngine])
  const menuOpen = suggestions.length > 0 && focused && !review && !historyMode
  React.useEffect(() => { setActive(suggestions.length ? 0 : -1) }, [suggestions])

  const placeholder = React.useMemo(() => {
    const cs = selectedCs ?? lastCallsign
    if (!cs || !hasEngine) return 'Callsign then a command, e.g. BAW123 taxi 27L via A B'
    try {
      const verbs = sim.suggest(`${cs} `).filter((s) => s.kind === 'verb').slice(0, 3).map((s) => s.text.toLowerCase())
      return verbs.length ? `${cs} ${verbs.join(' · ')}` : `${cs} …`
    } catch { return `${cs} …` }
  }, [selectedCs, lastCallsign, hasEngine])

  const focus = React.useCallback((prefill?: string) => {
    const el = inputRef.current
    if (!el) return
    if (prefill != null) { setValue(prefill); setReview(null); setError(null) }
    el.focus({ preventScroll: true })
    window.requestAnimationFrame(() => { const n = el.value.length; try { el.setSelectionRange(n, n) } catch { /* not a text input */ } })
  }, [])
  React.useEffect(() => { shell.registerCmdFocus(focus); return () => shell.registerCmdFocus(null) }, [shell, focus])

  const accept = (i: number) => {
    const s = suggestions[i]
    if (!s) return
    const { start } = lastTokenRange(value)
    setValue(`${value.slice(0, start)}${s.text} `)
    setError(null)
  }

  const pushHistory = (text: string) => {
    const next = [text, ...history.current.filter((h) => h !== text)].slice(0, HISTORY_MAX)
    history.current = next
    writeJson(LS.cmdHistory, next)
    setHistoryIdx(-1)
  }

  /** What exactly is wrong with a call that did not work, part by part (explain.ts). */
  const why = (text: string, r: { code?: string; reason?: string | null }): Fault[] => {
    const e = sim.engine; if (!e || sim.testMode) return []
    try { return explainCall(text, fromEngine(e, { lastCallsign: sim.lastCallsign, position: sim.position }), e, r) } catch { return [] }
  }
  /** Transmit the command line (or `override`, e.g. a spoken command): review step first when "typed = instant" is off. */
  const send = (override?: string) => {
    const text = (override ?? value).trim()
    if (!text) return
    if (override != null) setValue(text)
    if (!typedInstant && review == null) {
      // Review step: show what was parsed; the second Enter transmits (UX §9 "typed = instant" off).
      const e = sim.engine
      if (!e) return
      const p = parseCommand(text, fromEngine(e, { lastCallsign: sim.lastCallsign, position: sim.position }))
      if (p.ok && p.ast) { setReview(describe(p.ast)); setError(null); if (override != null) focus(); return }
      const err = p.errors[0]
      setError({ text: err?.message ?? 'Unable to parse', token: err?.token ?? null, faults: why(text, { code: err?.code, reason: err?.message }) })
      setShakeKey((k) => k + 1)
      return
    }
    const r = sim.command(text)
    setReview(null)
    const faults = r.ok ? [] : why(text, r)
    if (!r.ok && isSilent(r.code)) {
      setError({ text: r.reason ?? r.code, token: null, faults })
      setShakeKey((k) => k + 1)
      return
    }
    pushHistory(text)
    setValue('')
    setError(faults.length ? { text: r.reason ?? r.code, token: null, faults, was: text } : null)
    setAcceptKey((k) => k + 1)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (menuOpen) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % suggestions.length); return }
      if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + suggestions.length) % suggestions.length); return }
      if (e.key === 'Tab') { e.preventDefault(); accept(active < 0 ? 0 : active); return }
      if (e.key === 'Escape') { e.preventDefault(); setFocused(false); inputRef.current?.blur(); return }
    }
    if (e.key === 'Enter') { e.preventDefault(); send(); return }
    if (e.key === 'Escape') {
      if (review) { e.preventDefault(); setReview(null); return }
      if (value) { e.preventDefault(); setValue(''); setError(null); return }
      return
    }
    if (e.key === 'ArrowUp' && !menuOpen) {
      const h = history.current
      if (!h.length) return
      e.preventDefault()
      const next = Math.min(h.length - 1, historyIdx + 1)
      setHistoryIdx(next); setValue(h[next]); setReview(null)
      return
    }
    if (e.key === 'ArrowDown' && !menuOpen && historyIdx >= 0) {
      e.preventDefault()
      const next = historyIdx - 1
      setHistoryIdx(next); setValue(next < 0 ? '' : history.current[next]); setReview(null)
    }
  }

  const onCorrect = React.useCallback((line: RadioLine) => { if (line.callsign) focus(`${line.callsign} correction `) }, [focus])

  // ---- voice (docs/spec/11-VOICE-MODEL.md): hold PTT, talk, release -> the command line, sent when it parses ----
  const [voiceAvail, setVoiceAvail] = React.useState(false)
  const recs = React.useRef<Partial<Record<VoiceEngine, Recognizer>>>({})
  const engineRef = React.useRef<VoiceEngine>('browser')
  const recognizerFor = React.useCallback((engine: VoiceEngine): Recognizer | null => {
    const have = recs.current[engine]; if (have) return have
    const browser = () => { const b = createBrowserRecognizer(readJson<string>(LS.voiceAccent, defaultAccent())); return b ? withServerSecondOpinion(b) : null }   // Web Speech in the player's accent, the server when it is not understood
    const r = engine === 'native' ? createNativeRecognizer() : engine === 'server' ? createServerRecognizer() : engine === 'local' ? createLocalRecognizer() : browser()
    if (r) recs.current[engine] = r
    return r
  }, [])
  React.useEffect(() => {
    let accent = readJson<string>(LS.voiceAccent, defaultAccent())
    const sync = () => {
      // a new accent: the browser recogniser is made again with it on the next push-to-talk
      const a = readJson<string>(LS.voiceAccent, defaultAccent()); if (a !== accent) { accent = a; delete recs.current.browser }
      // inside the phone app (mobile/) the app's own on-device recogniser is the default
      // in a browser, on this device by default: the server hears the calls until the speech model has downloaded
      const picked = readJson<VoiceEngine | null>(LS.voiceEngine, null)
      if (!picked && !nativeSpeechAvailable() && localSpeechAvailable()) autoSpeechOnDevice()
      const want = picked ?? (nativeSpeechAvailable() ? 'native' : defaultVoiceEngine())
      const avail: Partial<Record<VoiceEngine, boolean>> = { native: nativeSpeechAvailable(), server: serverSpeechAvailable(), browser: browserSpeechAvailable(), local: localSpeechAvailable() }
      engineRef.current = avail[want] ? want : (['native', 'server', 'browser', 'local'] as VoiceEngine[]).find((x) => avail[x]) ?? 'browser'
      setVoiceAvail(Object.values(avail).some(Boolean))
      // chosen in settings: download / load the model now, not at the first PTT
      if (engineRef.current === 'local' || engineRef.current === 'server' || engineRef.current === 'native') recognizerFor(engineRef.current)
    }
    sync()
    window.addEventListener(EV_VOICE_ENGINE, sync)
    return () => window.removeEventListener(EV_VOICE_ENGINE, sync)
  }, [recognizerFor])
  const [heard, setHeard] = React.useState('')
  const sendRef = React.useRef(send); sendRef.current = send
  // in-browser voice model (L1): created on the first push-to-talk; the game state is prefilled while the player talks
  const l1Ref = React.useRef<L1Client | null>(null)
  React.useEffect(() => { const drop = () => { l1Ref.current?.dispose(); l1Ref.current = null }; window.addEventListener('skycontrol-s1-changed', drop); return () => window.removeEventListener('skycontrol-s1-changed', drop) }, [])
  const stateRef = React.useRef<{ text: string; callsigns: string[] } | null>(null)
  React.useEffect(() => {
    if (!shell.ptt || !voiceAvail) return
    const rec = recognizerFor(engineRef.current)
    if (!rec) return
    setHeard('')
    try {
      const eng = sim.engine
      if (eng) {
        l1Ref.current = l1Ref.current ?? new L1Client()   // (a model update drops it: the next call loads the new one)
        stateRef.current = voiceContext(eng, positionOf(sim.position) ?? 'tower')
        l1Ref.current.prefill(stateRef.current.text)
        rec.setHints?.(biasNames(stateRef.current))   // the callsigns on frequency bias the recogniser
      }
    } catch { /* the rules path still works without the model */ }
    rec.onPartial = setHeard
    // the live transcript goes into the command line as a call, word by word (the map previews it from there)
    rec.onLive = (t) => { const e = sim.engine; if (!e || !t.trim()) return; try { setValue(liveRead(t, e, true).line) } catch { setValue(t) } setError(null) }
    rec.onError = (m) => setError({ text: m, token: null })
    rec.start()
    return () => {   // PTT released
      void rec.stop().then((text) => {
        setHeard('')
        const e = sim.engine
        if (!e) return
        // every guess the recogniser had (n-best), repaired against the aircraft on frequency, rules then the model;
        // not understood (or nothing heard) -> a second opinion from the server's engines when the recogniser has one
        // (asr-server.ts cascadeStt); only the server's guesses go through the second pass, the first ones already failed
        const alts = text ? (rec.alternatives?.length ? rec.alternatives : [text]) : []
        if (!alts.length && !rec.secondOpinion) return
        const pctx = fromEngine(e, { lastCallsign: sim.lastCallsign, position: sim.position })
        const firstP = alts.length ? understandHeard(alts, pctx, e.magVar ?? 0, l1Ref.current, stateRef.current) : Promise.resolve(null)
        let serverAlts: string[] = []
        void firstP
          .then(async (first) => {
            if (first?.ok || !rec.secondOpinion) return first
            const more = await rec.secondOpinion((a) => understandHeard(a, pctx, e.magVar ?? 0, l1Ref.current, stateRef.current))
            serverAlts = more.alts
            setHeard('')
            return better(first, more.result)
          })
          .then((u) => {
            // what was heard, kept in the page for "Report a problem"; the owner's live-attempt log (asr-diag.ts)
            // only with the gold-set key in this browser
            const kindNow = rec.kind === 'local' ? 'local' : rec.kind === 'native' ? 'native' : rec.kind === 'server' ? 'server' : 'browser'
            noteAttempt({ page: 'game', engine: engineRef.current, transcripts: { [kindNow]: alts, ...(serverAlts.length ? { server: serverAlts } : {}) }, heard: u?.heard, line: u?.line, ok: u?.ok, sayAgain: u?.sayAgain, error: u?.error ?? null, confidence: u?.confidence ?? null })
            // the player gives this call to train the speech model (Settings > Voice; off unless they turned it on)
            if (donating()) void rec.lastAudio?.().then((a) => donateCall(a, { engine: kindNow, icao: sim.engine?.air.icao, heard: u?.heard, line: u?.line, ok: u?.ok, sayAgain: u?.sayAgain, confidence: u?.confidence ?? null })).catch(() => undefined)
            if (diagKey()) {
              const kind = rec.kind === 'local' ? 'local' : rec.kind === 'native' ? 'native' : rec.kind === 'server' ? 'server' : 'browser'
              void rec.lastAudio?.().then((a) => saveAttempt(a, {
                page: 'game', engine: engineRef.current, accent: readJson<string>(LS.voiceAccent, defaultAccent()), ctx: stateRef.current?.text,
                transcripts: { [kind]: alts, ...(serverAlts.length ? { server: serverAlts } : {}) },
                heard: u?.heard, line: u?.line, ok: u?.ok, source: u?.source, sayAgain: u?.sayAgain, error: u?.error ?? null, confidence: u?.confidence ?? null,
              })).catch(() => undefined)
            }
            if (!u) return
            // the answer to a crew's "confirm ...?": "affirm" / "correct" flies what they held, "negative" drops it
            const ans = sim.answerConfirm(u.transcript || alts[0] || '')
            if (ans !== null) { if (ans) sendRef.current(ans); return }
            if (u.ok) { sendRef.current(u.line); return }
            focus(u.line)
            // the crew answers a call the voice chain could not take, as a pilot would: "say again", or, when it could be
            // read more than one way, "confirm ...?" with the reading (held for the controller's "affirm")
            const eng = sim.engine
            if (eng) {
              const known = (cs: string | undefined) => (cs && eng.aircraft.some((x) => x.callsign === cs) ? cs : null)
              let cs = known(u.line?.split(' ')[0])
              if (!cs && u.transcript) { try { cs = known(resolveCallsign(tokenize(u.transcript), 0, pctx).callsign ?? undefined) } catch { cs = null } }
              const tel = cs ? eng.telephony(cs) : ''
              const said = !u.sayAgain && u.source === 'L1' && cs && u.line ? spokenLine(eng, u.line) : null
              if (said && cs) sim.pilotAsk(cs, `Confirm ${said.replace(/^[^,]*,\s*/, '')}, ${tel}?`, u.line)
              else sim.pilotAsk(cs, cs ? `${tel}, say again` : 'Station calling, say again')
            }
            setError({ text: u.source === 'L1' ? (u.error ?? 'Not understood') : `Heard “${u.transcript}”: ${u.error}`, token: null, faults: why(u.line || u.transcript, { reason: u.error }), heard: u.transcript })
          })
      })
    }
  }, [shell.ptt, voiceAvail, focus, recognizerFor])

  // the call as it is made (typed, or the live transcript): the aircraft called is picked, a runway named is lit, and a
  // taxi clearance is drawn on the map as far as its taxiways have been named (the rest of the way dimmer)
  const livePicked = React.useRef<number | null>(null)
  const liveDrawn = React.useRef(new Map<string, string>())
  React.useEffect(() => { const f = (ev: Event) => { const c = (ev as CustomEvent<{ kind: string; id?: string }>).detail; if (c?.kind === 'clear' && !c.id) liveDrawn.current.clear() }; window.addEventListener(TUTOR_EVENT, f); return () => window.removeEventListener(TUTOR_EVENT, f) }, [])
  React.useEffect(() => {
    // only what changed goes to the map (a route sent again would sweep on again)
    const put = (id: string, pts: Array<{ x: number; y: number }> | null, color = '') => {
      const key = pts && pts.length > 1 ? `${color}|${pts.length}|${pts[pts.length - 1].x.toFixed(1)},${pts[pts.length - 1].y.toFixed(1)}|${pts[0].x.toFixed(1)}` : ''
      if ((liveDrawn.current.get(id) ?? '') === key) return
      liveDrawn.current.set(id, key)
      sendCue(key ? { kind: 'route', id, pts: pts!, legs: [], color } : { kind: 'clear', id })
    }
    const t = window.setTimeout(() => {
      const e = sim.engine
      const clear = () => { setLiveCall(null); put('live-a', null); put('live-b', null); put('live-rw', null) }
      if (!e || !value.trim()) { clear(); livePicked.current = null; return }
      let r: ReturnType<typeof liveRead>
      try { r = liveRead(value, e, false) } catch { clear(); return }
      const a = r.aircraft
      if (a && livePicked.current !== a.id) {
        livePicked.current = a.id
        if (sim.selectedId !== a.id) sim.select(a.id)
        // the aircraft called is brought into view when it is off the screen
        const p = sim.screenPos(a.id)
        if (!p || p.x < 40 || p.y < 40 || p.x > window.innerWidth - 40 || p.y > window.innerHeight - 140) sim.centerOn(a.id)
      }
      const route = a && r.taxi ? liveRoute(e, a, r.taxi) : null
      setLiveCall({ id: a?.id ?? null, line: value, via: r.taxi?.via ?? [], runways: r.runways, pts: route?.pts ?? [], cum: route?.cum ?? [], named: route?.named ?? 0 })   // the taxi map's window draws it too
      if (route && route.pts.length > 1) {
        const upTo = (s0: number, s1: number) => {
          const out: Array<{ x: number; y: number }> = []
          for (let i = 0; i < route.pts.length - 1; i++) {
            const c0 = route.cum[i], c1 = route.cum[i + 1]; if (c1 < s0 || c0 > s1) continue
            const at = (s: number) => { const k = (s - c0) / ((c1 - c0) || 1); return { x: route.pts[i].x + (route.pts[i + 1].x - route.pts[i].x) * k, y: route.pts[i].y + (route.pts[i + 1].y - route.pts[i].y) * k } }
            if (!out.length) out.push(at(Math.max(s0, c0)))
            out.push(at(Math.min(s1, c1)))
          }
          return out
        }
        const named = route.named > 2 ? upTo(0, route.named) : [], rest = route.total - route.named > 2 ? upTo(route.named, route.total) : []
        put('live-a', named, '#3be0ff'); put('live-b', rest, 'rgba(59,224,255,0.35)')
      } else { put('live-a', null); put('live-b', null) }
      // a runway named (not a taxi destination: that one is the route's end)
      const rw = r.runways.find((x) => x !== (r.taxi?.dest?.kind === 'runway' ? r.taxi.dest.runway : ''))
      const ends = rw ? e.runwayByEnd(rw) : null
      const p0 = ends ? e.nodeXY(ends.end.nodeId) : null, p1 = ends ? e.nodeXY(ends.other.nodeId) : null
      put('live-rw', p0 && p1 ? [p0, p1] : null, '#ffd34a')
    }, 60)
    return () => window.clearTimeout(t)
  }, [value])

  const menuOptions: MenuOption[] = suggestions.map((s, i) => ({ value: `${i}:${s.text}`, label: s.label, description: s.kind, testId: `cmd-autocomplete-${i}` }))

  const last = lines.length ? lines[lines.length - 1] : null
  const collapsed = shell.logCollapsed

  return (
    <section className={styles.log} aria-label="Communications log" data-collapsed={collapsed} data-testid="comm-log">
      <header className={styles.header}>
        <Segmented ariaLabel="Frequency filter" small value={filter} onChange={(id) => setFilter(id as Filter)} items={FILTERS.map((f) => ({ id: f.id, label: f.label, testId: `log-filter-${f.id}` }))} testId="log-filter" />
        {collapsed && last ? (
          <span className={styles.lastLine} data-testid="log-last-line">
            <span className={styles.who} data-who={last.who}>{last.aiPos ? aiName(last.aiPos) : last.who}</span>
            <span className={styles.text}>{last.callsign ? `${last.callsign} · ` : ''}{last.text}</span>
          </span>
        ) : <span className={styles.headerSpacer} />}
        <Tooltip content="Last plane called" kbd={['Shift', 'R']} placement="top">
          <IconButton size={32} variant="ghost" label="Last plane called" icon={<Icon name="rotate-ccw" size={16} />} disabled={!lastCallsign} onClick={() => { if (lastCallsign) focus(`${lastCallsign} `) }} className={styles.lastCalled} testId="log-last-called" />
        </Tooltip>
        <Tooltip content={collapsed ? 'Expand comm log' : 'Collapse comm log'} kbd={['F8']} placement="top">
          <IconButton size={32} variant="ghost" label={collapsed ? 'Expand comm log' : 'Collapse comm log'} icon={<Icon name={collapsed ? 'chevron-up' : 'chevron-down'} size={16} />} aria-expanded={!collapsed} data-state={collapsed ? 'collapsed' : 'open'} onClick={shell.toggleLog} testId="log-collapse" />
        </Tooltip>
      </header>

      {!collapsed ? (
        <ScrollArea className={styles.list} stickToBottom newCount={newCount} onAtBottomChange={setAtBottom} testId="radio-log" aria-live="polite" role="log">
          {lines.length === 0 ? <div className={styles.empty} data-testid="radio-log-empty">No transmissions on this frequency yet.</div> : null}
          <div className={styles.lines}>
            {lines.map((l) => (
              <LogLine
                key={l.key}
                line={l}
                now={l.undoUntil != null ? nowFloor : 0}
                animate={!reduced && !testMode && l.key > animateFrom && (l.who === 'PILOT' || l.who === 'ATC')}
                undoable={l.key === undoKey}
                repeat={repeatKeys.has(l.key)}
                selected={!!selectedCs && l.callsign === selectedCs}
                onCorrect={onCorrect}
              />
            ))}
          </div>
        </ScrollArea>
      ) : null}

      <footer className={styles.footer}>
        {error?.faults?.length ? (
          <div className={styles.faults} role="alert" data-testid="cmd-faults">
            {error.heard ? <p className={styles.faultHeard}>Heard: “{error.heard}”</p> : null}
            {error.faults.map((f, i) => (
              <div key={i} className={styles.fault}>
                <p><b>{f.title}</b>{f.bad ? <mark>{f.bad}</mark> : null}</p><span>{f.text}</span>
                {f.fixes.length ? <div>{f.fixes.map((x) => <button key={x} type="button" onClick={() => { setValue(applyFix(error.was ?? value, f, x)); setError(null); focus() }}>{x}</button>)}</div> : null}
              </div>
            ))}
            <button type="button" className={styles.faultX} aria-label="Close" onClick={() => setError(null)}>×</button>
          </div>
        ) : error ? <span className={styles.error} role="alert" data-testid="cmd-parse-error">{error.text}{error.token ? <> · <span data-testid="cmd-parse-error-token">{error.token}</span></> : null}</span> : null}
        {review ? <span className={styles.error} role="status" data-testid="cmd-review">{review} — Enter to transmit, Esc to edit</span> : null}
        {menuOpen ? (
          <Menu
            id="cmd-autocomplete"
            className={styles.menu}
            placement="top"
            options={menuOptions}
            activeIndex={active}
            onActiveChange={setActive}
            onSelect={(v) => { accept(Number(v.split(':')[0])); inputRef.current?.focus() }}
            testId="cmd-autocomplete"
          />
        ) : null}
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); send() }} data-testid="cmd-form" data-hotkeys="off">
          <Input
            ref={inputRef}
            size="m"
            surface="solid"
            fullWidth
            wrapClassName={styles.inputWrap}
            prefixIcon={<Icon name="terminal" size={16} />}
            placeholder={placeholder}
            value={value}
            onChange={(e) => { setValue(e.target.value); setError(null); setReview(null); setHistoryIdx(-1) }}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 0)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-label="Command line"
            aria-autocomplete="list"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? 'cmd-autocomplete' : undefined}
            disabled={!hasEngine}
            acceptKey={acceptKey}
            shakeKey={shakeKey}
            suffix={
              <span className={styles.suffix}>
                {!value && !focused ? <Kbd plain>/</Kbd> : null}
                <IconButton size={32} variant="ghost" label="Send" icon={<Icon name="corner-down-left" size={16} />} type="submit" disabled={!value.trim() || !hasEngine} testId="cmd-send" />
              </span>
            }
            testId="cmd-input"
          />
        </form>
        <span className={styles.pttWrap}>
          <button
            type="button"
            className={styles.ptt}
            data-state={shell.ptt ? 'on' : 'off'}
            aria-pressed={shell.ptt}
            aria-label="Speech to text (hold)"
            title={`Speech to text: hold ${talk} and talk`}
            onPointerDown={(e) => { e.preventDefault(); shell.setPtt(true) }}
            onPointerUp={() => shell.setPtt(false)}
            onPointerLeave={() => shell.setPtt(false)}
            onPointerCancel={() => shell.setPtt(false)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shell.setPtt(true) } }}
            onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') shell.setPtt(false) }}
            data-testid="cmd-ptt"
          >
            <span className={styles.pttDot} aria-hidden="true" />
            STT
            <span className={styles.pttHint}>hold {talk}</span>
          </button>
          {shell.ptt ? (
            <span className={styles.transcript} data-testid="cmd-ptt-transcript">
              {voiceAvail
                ? (heard ? <span data-testid="cmd-ptt-heard">{heard}</span> : 'Listening…')
                : <>Listening… <span data-testid="cmd-ptt-unsupported">speech input is not available in this browser; type the command instead</span></>}
            </span>
          ) : null}
        </span>
      </footer>
    </section>
  )
}
