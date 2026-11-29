import { useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'

export const Splash = ({ img, onStart }) => (
  <div id="splash">
    <img id="simg" src={img || import.meta.env.BASE_URL + 'gundu-police.jpg'} alt="गुन्डु प्रहरी च्याटबट" />
    <button id="go" type="button" onClick={onStart}>कुराकानी सुरु गर्नुहोस्</button>
  </div>
)

export const QRCard = ({ text, caption }) => (
  <div className="qr">
    <div><QRCodeSVG value={text} size={170} /></div>
    <span>{caption}</span>
  </div>
)

export function Feedback({ open, onClose, onSend }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const submit = e => {
    e.preventDefault()
    onSend(Object.fromEntries(new FormData(e.target)))
    e.target.reset()
  }

  return (
    <dialog ref={ref} onClose={onClose}>
      <h2 style={{ margin: '0 0 4px', fontSize: 19 }}>तपाईंको प्रतिक्रिया</h2>
      <form onSubmit={submit}>
        <label htmlFor="fn">नाम</label>
        <input id="fn" name="name" required maxLength={100} />
        <label htmlFor="fe">इमेल (धन्यवाद पत्र पठाउन)</label>
        <input id="fe" name="email" type="email" maxLength={100} />
        <label htmlFor="fr">सेवा कस्तो लाग्यो?</label>
        <select id="fr" name="rating" defaultValue="5">
          <option value="5">५ – उत्कृष्ट</option><option value="4">४ – राम्रो</option>
          <option value="3">३ – ठीकै</option><option value="2">२ – कमजोर</option><option value="1">१ – धेरै कमजोर</option>
        </select>
        <label htmlFor="fm">सुझाव</label>
        <textarea id="fm" name="message" rows={3} required maxLength={2000} />
        <div className="row">
          <button type="button" className="btn" onClick={onClose}>रद्द गर्नुहोस्</button>
          <button type="submit" className="btn pri">प्रतिक्रिया पठाउनुहोस्</button>
        </div>
      </form>
    </dialog>
  )
}
