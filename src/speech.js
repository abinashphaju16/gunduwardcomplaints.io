let spk = 0, timer
const SR = window.SpeechRecognition || window.webkitSpeechRecognition
export const hasMic = !!SR

export function speak(text, voiceOn, setTalking) {
  clearTimeout(timer)
  if (!voiceOn || !('speechSynthesis' in window)) {
    setTalking(true); timer = setTimeout(() => setTalking(false), Math.min(400 + text.length * 40, 4000)); return
  }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/NP-[\w-]+/g, m => m.split('').join(' ')))
  const vs = speechSynthesis.getVoices()
  const v = vs.find(x => x.lang.toLowerCase().startsWith('ne')) || vs.find(x => x.lang.toLowerCase().startsWith('hi'))
  if (v) { u.voice = v; u.lang = v.lang } else u.lang = 'ne-NP'
  const id = ++spk
  u.onstart = () => setTalking(true)
  u.onend = u.onerror = () => { if (id === spk) setTalking(false) }
  u.rate = 0.92
  speechSynthesis.speak(u)
}

export function listen(onText, onEnd) {
  if (!SR) return null
  const r = new SR(); r.lang = 'ne-NP'; r.interimResults = false
  r.onresult = e => onText(e.results[0][0].transcript); r.onend = onEnd
  return r
}
