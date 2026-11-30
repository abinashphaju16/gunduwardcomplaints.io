/**
 * Police Inspector Chatbot – Google Apps Script backend
 * Setup: Google Sheet → Extensions → Apps Script → paste this → Deploy → Web app
 *        (Execute as: Me, Who has access: Anyone) → copy the /exec URL into index.html
 * Optional AI: Project Settings → Script properties → add ANTHROPIC_API_KEY
 */
const STATION_EMAIL = 'station@example.com';   // receives complaints + feedback alerts
const SHEET_ID = '';                           // leave blank if script is bound to the sheet
const TZ = 'Asia/Kathmandu';

const SYSTEM_PROMPT =
  'तपाईं नेपाल प्रहरीका एक विनम्र इन्स्पेक्टर सहायक हुनुहुन्छ। सधैं सरल नेपालीमा, छोटो (३-४ वाक्य) उत्तर दिनुहोस्। ' +
  'कानुनी निर्णय वा सजायको ग्यारेन्टी नदिनुहोस्। उजुरी दर्ता गर्न "उजुरी दर्ता" बटन प्रयोग गर्न भन्नुहोस्। ' +
  'तत्काल खतरा भए प्रहरी हटलाइन १०० मा फोन गर्न भन्नुहोस्। पासवर्ड, बैंक OTP जस्ता गोप्य कुरा नसोध्नुहोस्।';

function ss_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(name, headers) {
  let s = ss_().getSheetByName(name);
  if (!s) { s = ss_().insertSheet(name); s.appendRow(headers); s.setFrozenRows(1); }
  return s;
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function clean_(v, n) { return String(v || '').replace(/^[=+\-@]/, "'$&").slice(0, n || 1000); } // blocks sheet formula injection

/* ===== Dynamic content: edit the "Config" and "FAQ" sheets, no code changes needed ===== */
const DEFAULTS = [
  ['station_name', 'गुन्डु प्रहरी'],
  ['bot_name', 'इन्स्पेक्टर सहायक'],
  ['tagline', 'तपाईंको कुरा सुन्न तयार छु'],
  ['greeting', 'नमस्कार! म प्रहरी इन्स्पेक्टर सहायक हुँ। म उजुरी दर्ता गर्न, QR स्क्यान गर्न र प्रतिक्रिया लिन मद्दत गर्छु।'],
  ['emergency_number', '100'],
  ['complaint_types', 'चोरी, ठगी / साइबर अपराध, कुटपिट / हिंसा, हराएको सामान / व्यक्ति, सडक दुर्घटना, अन्य'],
  ['notice', ''],
  ['image_url', ''],
  ['station_email', '']
];

const WARD_PROMPT =
  'तपाईं वडा कार्यालयको "वडा इन्स्पेक्टर बोट" हुनुहुन्छ। सम्पत्ति/अंशबण्डा, पारिवारिक र छिमेकी विवादमा सरल नेपालीमा (३-४ वाक्य) सामान्य मार्गदर्शन दिनुहोस्: मेलमिलाप, आवश्यक कागजात, कहाँ जाने। ' +
  'तपाईं वकिल होइन — कानुनी निर्णय, फैसला वा नतिजाको ग्यारेन्टी नदिनुहोस् र कसैको पक्ष नलिनुहोस्। हिंसा वा खतरा भए १०० मा फोन गर्न भन्नुहोस्। उजुरी दर्ता गर्न "उजुरी दर्ता" बटन प्रयोग गर्न भन्नुहोस्।';

// WardGuide sheet: ward staff edit these rows (type = button label, guidance = what the bot says first)
const WARD_DEFAULTS = [
  ['सम्पत्ति / अंशबण्डा विवाद', 'दाजुभाइ वा परिवारबीचको सम्पत्ति विवादमा पहिले सबै पक्षलाई वडा कार्यालय वा स्थानीय मेलमिलाप केन्द्रमा बसेर छलफल गर्न सकिन्छ। नागरिकता, लालपुर्जा, नक्सा, तिरो रसिद र नाता खुल्ने कागजात तयार राख्नुहोस्। सहमति नभए कानुनी सल्लाहकार वा सम्बन्धित निकायमा जानुपर्ने हुन सक्छ। (यो कानुनी सल्लाह होइन।)'],
  ['सम्बन्ध विच्छेद / पारिवारिक विवाद', 'पारिवारिक विवाद वा सम्बन्ध विच्छेदको कुरामा पहिले मेलमिलाप र परामर्शको प्रयास गर्न सकिन्छ। कानुनी प्रक्रियाबारे वडा कार्यालय वा कानुनी सल्लाहकारसँग सोध्नुहोस्। विवाह दर्ता प्रमाणपत्र र नागरिकता तयार राख्नुहोस्। हिंसा वा खतरा भए तुरुन्त १०० मा फोन गर्नुहोस्।'],
  ['जग्गा सीमाना / बाटो विवाद', 'जग्गाको सीमाना वा बाटोको विवादमा लालपुर्जा, नक्सा र तिरो रसिद लिएर वडा कार्यालयमा सम्पर्क गर्नुहोस्। आवश्यक भए स्थानीय तहको सम्बन्धित समितिमा जानुपर्ने हुन सक्छ।'],
  ['घरेलु विवाद', 'घरभित्रको झगडा वा असुरक्षा भए सुरक्षित ठाउँमा जानुहोस्। तत्काल खतरा भए १०० मा फोन गर्नुहोस्। कम गम्भीर विवादमा वडा कार्यालयमार्फत मेलमिलाप गर्न सकिन्छ।'],
  ['छिमेकी विवाद', 'छिमेकीसँगको विवादमा घटना, मिति र प्रमाण (फोटो, साक्षी) लेखेर राख्नुहोस्। वडा कार्यालयले दुवै पक्षलाई बोलाएर मेलमिलाप गराउन सक्छ।'],
  ['अन्य वडा उजुरी', 'आफ्नो समस्या छोटकरीमा बताउनुहोस्। म आवश्यक कागजात र जानुपर्ने ठाउँबारे सामान्य जानकारी दिन्छु।']
];

function cfg_() {
  const cache = CacheService.getScriptCache(), hit = cache.get('cfg2');
  if (hit) return JSON.parse(hit);
  const s = sheet_('Config', ['key', 'value']);
  if (s.getLastRow() < 2) DEFAULTS.forEach(r => s.appendRow(r));
  const config = {};
  s.getDataRange().getValues().slice(1).forEach(r => { if (r[0]) config[String(r[0]).trim()] = String(r[1]).trim(); });
  const f = sheet_('FAQ', ['keywords', 'answer']);
  if (f.getLastRow() < 2) f.appendRow(['समय, office, कार्यालय', 'कार्यालय समय बिहान १० बजेदेखि साँझ ५ बजेसम्म हो।']);
  const faq = f.getDataRange().getValues().slice(1).filter(r => r[0] && r[1]).map(r => ({ k: String(r[0]), a: String(r[1]) }));
  const w = sheet_('WardGuide', ['type', 'guidance']);
  if (w.getLastRow() < 2) WARD_DEFAULTS.forEach(r => w.appendRow(r));
  const ward = w.getDataRange().getValues().slice(1).filter(r => r[0]).map(r => ({ t: String(r[0]).trim(), g: String(r[1] || '').trim() }));
  const d = { config: config, faq: faq, ward: ward };
  cache.put('cfg2', JSON.stringify(d), 300);   // sheet edits go live within 5 minutes
  return d;
}

function stationEmail_() { return cfg_().config.station_email || STATION_EMAIL; }

function doGet() {
  const d = cfg_(), pub = Object.assign({}, d.config);
  delete pub.station_email;                    // never expose the inbox publicly
  return out_({ ok: true, config: pub, faq: d.faq, ward: d.ward });
}

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    if (p.action === 'complaint') return out_(complaint_(p));
    if (p.action === 'feedback') return out_(feedback_(p));
    if (p.action === 'status') return out_(status_(p));
    if (p.action === 'chat') return out_(chat_(p));
    return out_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function complaint_(p) {
  const id = 'NP-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Math.floor(1000 + Math.random() * 9000);
  sheet_('Complaints', ['Complaint ID', 'Time', 'Name', 'Phone', 'Email', 'Type', 'Place', 'Description', 'Status', 'Category', 'Ward No', 'Other Party'])
    .appendRow([id, now_(), clean_(p.name, 100), clean_(p.phone, 20), clean_(p.email, 100),
                clean_(p.type, 120), clean_(p.place, 200), clean_(p.desc, 3000), 'नयाँ / New',
                clean_(p.category, 20), clean_(p.ward, 20), clean_(p.other, 200)]);

  MailApp.sendEmail(stationEmail_(), 'नयाँ उजुरी ' + id,
    'उजुरी नं: ' + id + '\nनाम: ' + p.name + '\nफोन: ' + p.phone + '\nप्रकार: ' + p.type +
    '\nस्थान: ' + p.place + (p.ward ? '\nवडा नं: ' + p.ward : '') + (p.other ? '\nविपक्षी: ' + p.other : '') + '\n\nविवरण:\n' + p.desc);

  if (/^\S+@\S+\.\S+$/.test(p.email || '')) {
    MailApp.sendEmail(p.email, 'तपाईंको उजुरी दर्ता भयो – ' + id,
      'नमस्कार ' + p.name + ',\n\nतपाईंको उजुरी दर्ता भएको छ।\nउजुरी नं: ' + id +
      '\n\nयो नम्बर सुरक्षित राख्नुहोस्। तत्काल खतरा भए १०० मा फोन गर्नुहोस्।\n\n– प्रहरी सहायता');
  }
  return { ok: true, id: id };
}

function status_(p) {
  const rows = sheet_('Complaints', []).getDataRange().getValues();
  const row = rows.find(r => r[0] === String(p.id || '').trim());
  return row ? { ok: true, id: row[0], status: row[8], time: row[1] } : { ok: false, error: 'not found' };
}

function feedback_(p) {
  sheet_('Feedback', ['Time', 'Name', 'Email', 'Rating', 'Message'])
    .appendRow([now_(), clean_(p.name, 100), clean_(p.email, 100), Number(p.rating) || '', clean_(p.message, 2000)]);

  MailApp.sendEmail(stationEmail_(), 'नयाँ प्रतिक्रिया (' + p.rating + '/5)',
    'नाम: ' + p.name + '\nइमेल: ' + p.email + '\nरेटिङ: ' + p.rating + '/5\n\n' + p.message);

  if (/^\S+@\S+\.\S+$/.test(p.email || '')) {
    MailApp.sendEmail(p.email, 'तपाईंको प्रतिक्रियाको लागि धन्यवाद',
      'नमस्कार ' + (p.name || '') + ',\n\nतपाईंको प्रतिक्रिया हामीले प्राप्त गर्‍यौं। यसले हाम्रो सेवा सुधार्न मद्दत गर्छ।\n\n– प्रहरी सहायता');
  }
  return { ok: true };
}

function chat_(p) {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) return { ok: false, error: 'no key' };
  let sys = SYSTEM_PROMPT;
  if (p.mode === 'ward') {
    const g = (cfg_().ward.find(w => w.t === p.category) || {}).g || '';
    sys = WARD_PROMPT + '\nविषय: ' + String(p.category || '').slice(0, 100) + '\nवडाको मार्गदर्शन: ' + g;
  }
  const msgs = (p.history || []).slice(-6).map(m => ({ role: m.role, content: String(m.content).slice(0, 1000) }));
  msgs.push({ role: 'user', content: String(p.message).slice(0, 1000) });
  const r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 400, system: sys, messages: msgs })
  });
  const j = JSON.parse(r.getContentText());
  return j.content ? { ok: true, reply: j.content.map(c => c.text || '').join('') } : { ok: false, error: 'api' };
}
