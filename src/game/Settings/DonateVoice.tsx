'use client'
// Settings > Voice: "Help train the speech model". Off by default; turning it on shows what is given and for how long,
// and asks first. While on: how many calls the server still holds, and a button that deletes them all (lib/voice/donate.ts).
import * as React from 'react'
import { Button, Icon, ListRow, Toggle } from '@/design'
import { CONSENT, DONATE_EVENT, donating, donorState, forgetMe, myDonations, setDonating } from '@/lib/voice/donate'
import { Group } from './SettingsTabs'
import s from './SettingsTabs.module.css'

function useDonor() {
  const [, bump] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => { window.addEventListener(DONATE_EVENT, bump); window.addEventListener('storage', bump); return () => { window.removeEventListener(DONATE_EVENT, bump); window.removeEventListener('storage', bump) } }, [])
  return { on: donating(), state: donorState() }
}

export function DonateVoice() {
  const { on, state } = useDonor()
  const [asking, setAsking] = React.useState(false)
  const [held, setHeld] = React.useState<{ clips: number; bytes: number } | null>(null)
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState<string | null>(null)
  React.useEffect(() => { if (state) void myDonations().then(setHeld); else setHeld(null) }, [state?.id, on])
  // (a new consent text since they agreed: off, and the panel asks again)
  const stale = !!state && state.on && state.consent !== CONSENT
  const forget = async () => {
    setBusy(true); const n = await forgetMe(); setBusy(false)
    setSaid(n == null ? 'Could not reach the server. Try again in a moment.' : n ? `Deleted ${n} recording${n === 1 ? '' : 's'}.` : 'Nothing was held.')
    setHeld({ clips: 0, bytes: 0 })
  }
  return (
    <Group title="Help train the speech model" hint="Off unless you turn it on">
      <ListRow flush title="Give my radio calls" subtitle={on ? `On. ${held ? `${held.clips} call${held.clips === 1 ? '' : 's'} held now` : 'Calls held: checking…'}, deleted after training or within 90 days.` : stale ? 'The terms changed: read them and agree again to go on.' : 'Your calls help ATC-ASR, our speech model, hear real voices better.'}
        trailing={<Toggle checked={on || asking} onChange={(v) => { setSaid(null); if (v) setAsking(true); else { setAsking(false); setDonating(false) } }} testId="set-donate-voice" />} />
      {asking && !on ? (
        <div className={s.dl} data-testid="donate-consent">
          <div className={s.dlHead}>
            <Icon name="mic" size={18} />
            <div>
              <p className={s.dlTitle}>What you would give</p>
              <p className={s.dlSub}>After each call you make with the talk key, the recording (compressed, about 3 kB a second) and what the game understood go to our server. Only when speech is turned into text on this device or on our server; the browser’s own recogniser keeps no audio. No name, account or IP address is stored with it.</p>
              <p className={s.dlSub}>It is used only to train our speech model, and is deleted once a training run has used it, or after 90 days at most. The trained model is published openly (CC BY-NC-SA 4.0); your recordings never are. A model cannot forget what it learned, so recordings already used for training stay in that model.</p>
              <p className={s.dlSub}>You can turn this off, or delete everything not yet used, at any time here. More in the <a href="/privacy#training" target="_blank" rel="noopener">privacy policy</a>.</p>
            </div>
          </div>
          <div className={s.dlBtns}>
            <Button variant="ghost" size="sm" onClick={() => setAsking(false)} testId="donate-cancel">Not now</Button>
            <Button variant="accent" size="sm" iconLeft={<Icon name="check" size={14} />} onClick={() => { setDonating(true); setAsking(false) }} testId="donate-agree">I agree, give my calls</Button>
          </div>
        </div>
      ) : null}
      {state && (held?.clips || on) ? (
        <ListRow flush title="Delete my recordings" subtitle={said ?? 'Everything from this browser that has not been used for training yet'}
          trailing={<Button variant="ghost" size="sm" disabled={busy || !held?.clips} onClick={() => void forget()} testId="donate-forget">{busy ? 'Deleting…' : 'Delete'}</Button>} />
      ) : said ? <p className={s.note}>{said}</p> : null}
    </Group>
  )
}
