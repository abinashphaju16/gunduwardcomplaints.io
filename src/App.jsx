import { useEffect, useRef, useState } from 'react'
import { api, loadRemote, demo, PAGE_URL } from './api'
import { speak, listen, hasMic } from './speech'
import Robot from './Robot'
import { Splash, QRCard, Feedback } from './components'

// Defaults – the Google Sheet "Config" tab overrides these at runtime
const DEF = {
  bot_name: 'इन्स्पेक्टर सहायक',
  station_name: 'प्रहरी सहायता • नेपालीमा कुराकानी',
  tagline: 'तपाईंको कुरा सुन्न तयार छु',
  emergency_number: '100',
  notice: '',
  image_url: '',
  greeting: 'नमस्कार! म प्रहरी इन्स्पेक्टर सहायक हुँ। म उजुरी दर्ता गर्न, QR स्क्यान गर्न र प्रतिक्रिया लिन मद्दत गर्छु।',
  complaint_types: 'चोरी, ठगी / साइबर अपराध, कुटपिट / हिंसा, हराएको सामान / व्यक्ति, सडक दुर्घटना, अन्य'
}

const toEn = s => String(s).replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d)).replace(/\s|-/g, '')

const steps = types => [
  { k: 'name', q: 'तपाईंको पूरा नाम के हो?' },
  { k: 'phone', q: 'सम्पर्कका लागि मोबाइल नम्बर लेख्नुहोस्।', ok: v => /^\d{7,10}$/.test(toEn(v)), err: 'कृपया सही फोन नम्बर (अङ्कमा) लेख्नुहोस्।' },
  { k: 'email', q: 'इमेल ठेगाना लेख्नुहोस् (उजुरी नम्बर इमेलमा पठाउन)। नभए "छैन" लेख्नुहोस्।', ok: v => v === 'छैन' || /^\S+@\S+\.\S+$/.test(v), err: 'इमेल मिलेन। फेरि लेख्नुहोस् वा "छैन" लेख्नुहोस्।' },
  { k: 'type', q: 'उजुरीको प्रकार छान्नुहोस्।', opts: types },
  { k: 'place', q: 'घटना कहाँ भएको हो? (जिल्ला, टोल / ठाउँ)' },
  { k: 'desc', q: 'घटनाको विवरण लेख्नुहोस्। कहिले, के र कसरी भयो भन्ने खुलाउनुहोस्।' }
]

let nid = 0

export default function App() {
  const [msgs, setMsgs] = useState([])
  const [started, setStarted] = useState(false)
  const [talking, setTalking] = useState(false)
  const [voice, setVoice] = useState(true)
  const [fbOpen, setFbOpen] = useState(false)
  const [mic, setMic] = useState(false)
  const [text, setText] = useState('')
  const [conf, setConf] = useState(DEF)
  const faq = useRef([])
  const logRef = useRef(null)
  // Mutable chat state lives in a ref so async handlers never read stale values
  const R = useRef({ flow: null, step: 0, data: {}, hist: [], voice: true, conf: DEF })
  R.current.voice = voice
  R.current.conf = conf

  useEffect(() => {
    loadRemote().then(r => {
      if (!r) return
      faq.current = r.faq || []
      const live = Object.fromEntries(Object.entries(r.config || {}).filter(([, v]) => v))
      setConf(c => ({ ...c, ...live }))
    })
  }, [])
  useEffect(() => { document.title = conf.bot_name + ' – ' + conf.station_name }, [conf])
  useEffect(() => { logRef.current?.scrollTo(0, logRef.current.scrollHeight) }, [msgs])

  /* ---------- helpers ---------- */
  const push = m => setMsgs(a => [...a, { id: ++nid, ...m }])
  const types = () => R.current.conf.complaint_types.split(',').map(s => s.trim()).filter(Boolean)
  function say(t) {
    push({ t: 'bot', text: t })
    R.current.hist.push({ role: 'assistant', content: t })
    speak(t, R.current.voice, setTalking)
  }
  const chips = (items, fn) => push({ t: 'chips', items, fn })
  const pick = (m, v) => { setMsgs(a => a.filter(x => x.id !== m.id)); m.fn(v) }
  function showQR(text, caption) { push({ t: 'qr', text, caption }); speak(caption, R.current.voice, setTalking) }
  function menu() {
    chips([['📝 उजुरी दर्ता', 'complaint'], ['📱 QR स्क्यान', 'qr'], ['🔎 उजुरीको स्थिति', 'status'], ['⭐ प्रतिक्रिया', 'feedback']], act)
  }
  function act(a) {
    if (a === 'complaint') startComplaint()
    else if (a === 'qr') showQR(PAGE_URL || location.href.split('#')[0], 'यो QR स्क्यान गरेर उजुरी फारम खोल्नुहोस्')
    else if (a === 'status') { R.current.flow = 'status'; say('उजुरी नम्बर लेख्नुहोस् (जस्तै NP-260101-1234)।') }
    else if (a === 'feedback') { say('तलको फारममा आफ्नो प्रतिक्रिया लेख्नुहोस्।'); setFbOpen(true) }
  }

  /* ---------- complaint flow ---------- */
  function startComplaint() {
    Object.assign(R.current, { flow: 'complaint', step: 0, data: {} })
    say('म तपाईंको उजुरी दर्ता गर्न मद्दत गर्छु। कृपया सही जानकारी दिनुहोस्। बीचमा रोक्न "रद्द" लेख्नुहोस्।')
    ask()
  }
  function ask() {
    const s = steps(types())[R.current.step]
    say(s.q)
    if (s.opts) chips(s.opts.map(o => [o]), v => { push({ t: 'me', text: v }); answer(v) })
  }
  function answer(v) {
    const r = R.current, S = steps(types()), s = S[r.step]
    if (s.ok && !s.ok(v)) return say(s.err)
    r.data[s.k] = s.k === 'phone' ? toEn(v) : v
    r.step++
    if (r.step < S.length) return ask()
    const d = r.data
    say(`तपाईंले दिएको विवरण:\nनाम: ${d.name}\nफोन: ${d.phone}\nप्रकार: ${d.type}\nस्थान: ${d.place}\n\nके यो उजुरी पेश गर्ने?`)
    r.flow = 'confirm'
    chips([['✅ पेश गर्नुहोस्', 'y'], ['✖ रद्द गर्नुहोस्', 'n']], c => {
      push({ t: 'me', text: c === 'y' ? 'पेश गर्नुहोस्' : 'रद्द' })
      c === 'y' ? submit() : cancel()
    })
  }
  function cancel() { R.current.flow = null; say('उजुरी रद्द गरियो। अरू केही मद्दत चाहियो?'); menu() }
  async function submit() {
    const r = R.current; r.flow = null
    const wid = ++nid
    setMsgs(a => [...a, { id: wid, t: 'bot', text: 'उजुरी पठाउँदै…' }])
    const res = await api({ action: 'complaint', ...r.data, email: r.data.email === 'छैन' ? '' : r.data.email })
    setMsgs(a => a.filter(x => x.id !== wid))
    if (res.ok) {
      say('तपाईंको उजुरी दर्ता भयो।\nउजुरी नम्बर: ' + res.id + '\nयो नम्बर सुरक्षित राख्नुहोस्। प्रहरीले तपाईंलाई सम्पर्क गर्नेछ।')
      showQR(res.id, 'उजुरी नम्बर ' + res.id + ' – रसिदको रूपमा सुरक्षित राख्नुहोस्')
      chips([['⭐ प्रतिक्रिया दिनुहोस्', 'feedback']], act)
    } else say('माफ गर्नुहोस्, उजुरी पठाउन सकिएन। कृपया फेरि प्रयास गर्नुहोस् वा १०० मा फोन गर्नुहोस्।')
  }

  /* ---------- messages ---------- */
  async function handle(t) {
    const r = R.current
    push({ t: 'me', text: t }); r.hist.push({ role: 'user', content: t })
    if (/^(रद्द|cancel)$/i.test(t) && r.flow) return cancel()
    if (r.flow === 'complaint') return answer(t)
    if (r.flow === 'status' || /NP-[\w-]+/i.test(t)) {
      const id = (t.match(/NP-[\w-]+/i) || [t])[0].toUpperCase(); r.flow = null
      const s = await api({ action: 'status', id })
      return say(s.ok ? `उजुरी ${s.id} को अवस्था: ${s.status} (दर्ता: ${s.time})` : 'यो नम्बरको उजुरी भेटिएन। नम्बर जाँचेर फेरि लेख्नुहोस्।')
    }
    if (/उजुरी|उजूरी|रिपोर्ट|complaint|दर्ता/i.test(t)) return startComplaint()
    if (/qr|क्यूआर|स्क्यान/i.test(t)) return act('qr')
    if (/प्रतिक्रिया|सुझाव|feedback/i.test(t)) return act('feedback')
    if (/नमस्ते|नमस्कार|hello|hi\b/i.test(t)) { say('नमस्कार! म तपाईंलाई के मद्दत गर्न सक्छु?'); return menu() }
    const low = t.toLowerCase()
    const hit = faq.current.find(f => f.k.split(',').some(w => w.trim() && low.includes(w.trim().toLowerCase())))
    if (hit) return say(hit.a)
    if (!demo()) {
      const wid = ++nid
      setMsgs(a => [...a, { id: wid, t: 'bot', text: '…' }])
      const ai = await api({ action: 'chat', message: t, history: r.hist.slice(0, -1) })
      setMsgs(a => a.filter(x => x.id !== wid))
      if (ai.ok) return say(ai.reply)
    }
    say('म उजुरी दर्ता, QR स्क्यान, उजुरीको स्थिति र प्रतिक्रियामा मद्दत गर्न सक्छु। कृपया तलबाट छान्नुहोस्।')
    menu()
  }

  function begin() {
    setStarted(true)
    say(conf.greeting + (demo() ? '\n\n(डेमो मोड: Google Sheet जोडिएको छैन)' : ''))
    menu()
    if (location.hash === '#complaint') startComplaint()
  }
  async function sendFeedback(f) {
    const res = await api({ action: 'feedback', ...f })
    setFbOpen(false)
    say(res.ok ? 'तपाईंको प्रतिक्रियाको लागि धन्यवाद! इमेल दिनुभएको भए धन्यवाद पत्र पठाइएको छ।' : 'प्रतिक्रिया पठाउन सकिएन। कृपया फेरि प्रयास गर्नुहोस्।')
  }
  function toggleVoice() { if (voice) window.speechSynthesis?.cancel(); setVoice(!voice) }
  function startMic() {
    window.speechSynthesis?.cancel()
    const rec = listen(handle, () => setMic(false))
    if (rec) { setMic(true); try { rec.start() } catch { /* already listening */ } }
  }
  function onSubmit(e) { e.preventDefault(); const v = text.trim(); if (v) { setText(''); handle(v) } }

  const num = conf.emergency_number

  return (
    <div className="app">
      {!started && <Splash img={conf.image_url} onStart={begin} />}
      <header>
        <div className="badge" aria-hidden="true">प्र</div>
        <div><h1 id="hn">{conf.bot_name}</h1><p id="hp">{conf.station_name}</p></div>
        <button aria-pressed={voice} onClick={toggleVoice} title="आवाज खोल्नुहोस् / बन्द गर्नुहोस्">{voice ? '🔊' : '🔇'} आवाज</button>
      </header>
      <div className="sos">तत्काल खतरामा हुनुहुन्छ? <a href={'tel:' + num.replace(/\D/g, '')}>{num} मा फोन गर्नुहोस्</a></div>
      {conf.notice && <div className="sos" style={{ background: 'var(--ink)' }}>{conf.notice}</div>}
      <div className="stage">
        <Robot talking={talking} />
        <div><b>{conf.bot_name}</b><span>{conf.tagline}</span></div>
      </div>
      <div id="log" ref={logRef} aria-live="polite">
        {msgs.map(m =>
          m.t === 'chips' ? (
            <div className="chips" key={m.id}>
              {m.items.map(([label, v]) => <button className="chip" key={label} onClick={() => pick(m, v ?? label)}>{label}</button>)}
            </div>
          ) : m.t === 'qr' ? <QRCard key={m.id} text={m.text} caption={m.caption} />
            : <div key={m.id} className={'m ' + (m.t === 'me' ? 'me' : 'bot')}>{m.text}</div>
        )}
      </div>
      <form className="in" onSubmit={onSubmit}>
        {hasMic && <button type="button" id="mic" className={mic ? 'on' : ''} onClick={startMic} aria-label="बोलेर लेख्नुहोस्">🎤</button>}
        <input value={text} onChange={e => setText(e.target.value)} autoComplete="off" placeholder="यहाँ लेख्नुहोस्…" aria-label="सन्देश" />
        <button type="submit">पठाउनुहोस्</button>
      </form>
      <Feedback open={fbOpen} onClose={() => setFbOpen(false)} onSend={sendFeedback} />
    </div>
  )
}
