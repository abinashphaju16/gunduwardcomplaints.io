export const ENDPOINT = import.meta.env.VITE_ENDPOINT || ''
export const PAGE_URL = import.meta.env.VITE_PAGE_URL || ''
export const demo = () => !/^https:\/\//.test(ENDPOINT)

// POST as text/plain so the browser skips the CORS preflight that Apps Script can't answer
export async function api(payload) {
  if (demo()) {
    await new Promise(r => setTimeout(r, 500))
    if (payload.action === 'complaint') return { ok: true, id: 'NP-DEMO-' + Math.floor(1000 + Math.random() * 9000) }
    return { ok: payload.action === 'feedback' }
  }
  try { return await (await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(payload) })).json() }
  catch (e) { return { ok: false, error: String(e) } }
}

// Dynamic content (Config + FAQ sheets)
export async function loadRemote() {
  if (demo()) return null
  try { const r = await (await fetch(ENDPOINT)).json(); return r.ok ? r : null } catch { return null }
}
