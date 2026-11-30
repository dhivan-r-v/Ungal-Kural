'use strict';
// Ungal Kural — citizen voice screen.
// Half-duplex: the app never listens while it is speaking. Conversation state lives in sessionStorage.

(() => {
  const $ = (id) => document.getElementById(id);
  const SESSION_KEY = 'uk_session';
  const PHONE_KEY = 'uk_phone';
  const TICKETS_KEY = 'uk_tickets'; // [{id, key}]: this device's tickets and their secret keys
  const LANG_KEY = 'uk_lang';
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const HAS_TTS = 'speechSynthesis' in window;

  // ------------------------------------------------------------ spoken prompts (Tamil script + English caption)
  const P = {
    greet: { ta: 'வணக்கம், நான் உங்கள் குரல். உங்கள் பிரச்சனையை உங்கள் மொழியில் சொல்லுங்கள்.', en: "Hello, I'm Ungal Kural. Tell me your problem in your own language." },
    ask_category: { ta: 'என்ன பிரச்சனை? தண்ணீர், கரண்ட், சாக்கடை, குப்பை, ரோடு, பென்ஷன், அல்லது வேறு ஏதாவது?', en: "What's the problem? Water, electricity, drainage, garbage, road, pension, or something else?" },
    ask_ward: { ta: 'இது எந்த வார்டு அல்லது பஞ்சாயத்து?', en: 'Which ward or panchayat is this in?' },
    ask_landmark: { ta: 'பக்கத்தில் ஏதாவது அடையாளம் சொல்லுங்கள். கோவில், பள்ளி, கடை மாதிரி.', en: 'Tell me a landmark nearby, like a temple, school or shop.' },
    ask_phone: { ta: 'உங்கள் பத்து இலக்க மொபைல் எண்ணைச் சொல்லுங்கள். முடிந்ததும் சற்று நிறுத்துங்கள்.', en: 'Tell me your 10-digit mobile number. Pause when you have finished.' },
    phone_keypad: { ta: 'எண் சரியாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள், அல்லது கீழே டைப் செய்யுங்கள்.', en: "I didn't catch the number. Say it again, or type it in the box below." },
    confirm_unclear: { ta: 'பதிவு செய்ய "ஆமா" அல்லது "சரி" சொல்லுங்கள். மாற்ற "இல்லை" சொல்லுங்கள். அல்லது கீழே உள்ள பட்டனைத் தொடுங்கள்.', en: 'Say "yes" or "okay" to file it, or "no" to change it. You can also tap a button below.' },
    what_change: { ta: 'சரி. எதை மாற்ற வேண்டும்? பிரச்சனை, இடம், அடையாளம், அல்லது மொபைல் எண்?', en: 'Okay. What should I change? The problem, the area, the landmark, or the mobile number?' },
    cancelled: { ta: 'சரி, இந்தப் புகாரை ரத்து செய்துவிட்டேன். மீண்டும் சொல்ல மைக்கைத் தொடுங்கள்.', en: "Okay, I've cancelled this complaint. Tap the mic to start again." },
    not_heard: { ta: 'மன்னிக்கவும், சரியாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள்.', en: "Sorry, I couldn't hear clearly. Please say it again." },
    give_up: { ta: 'இன்னும் சரியாகக் கேட்கவில்லை. தயாரானதும் மைக்கைத் தொடுங்கள்.', en: "I still couldn't hear you. Tap the mic when you're ready." },
    no_network: { ta: 'பேச்சை அறிய இணைய இணைப்பு தேவை. இணையத்தைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.', en: 'Speech recognition needs an internet connection. Please check it and try again.' },
    saved: { ta: 'நான் இதைச் சேமித்துவிட்டேன். நீங்கள் எழுதி வைக்க வேண்டாம்.', en: "I've saved it. You don't need to write it down." },
    ask_status_phone: { ta: 'உங்கள் புகாரைக் கண்டுபிடிக்க, உங்கள் மொபைல் எண்ணைச் சொல்லுங்கள்.', en: 'To find your complaint, tell me your mobile number.' },
    status_none: { ta: 'இந்த எண்ணில் எந்தப் புகாரும் கிடைக்கவில்லை.', en: "I couldn't find any complaint for this number." },
    ask_status_number: { ta: 'இப்போது உங்கள் டிக்கெட் எண்ணின் நான்கு இலக்கங்களைச் சொல்லுங்கள். நினைவில்லை என்றால், தெரியாது என்று சொல்லுங்கள்.', en: "Now tell me the 4 digits of your ticket number. If you don't remember it, just say \"I don't know\"." },
    ask_status_place: { ta: 'பரவாயில்லை. புகார் எந்த ஊர் அல்லது எந்த வார்டு பற்றியது என்று சொல்லுங்கள்.', en: "That's fine. Tell me which village or ward the complaint was about." },
    status_place_no_match: { ta: 'இந்த மொபைல் எண்ணில் அந்த இடத்துக்கான புகார் கிடைக்கவில்லை. டிக்கெட் எண் தெரிந்தால் மீண்டும் முயற்சிக்கவும், அல்லது அலுவலகத்தில் உங்கள் மொபைல் எண்ணைச் சொல்லிக் கேளுங்கள்.', en: "I couldn't find a complaint for that place on this mobile number. Try again with the ticket number, or ask at the office with your mobile number." },
    status_no_match: { ta: 'இந்த மொபைல் எண்ணுக்கும் டிக்கெட் எண்ணுக்கும் பொருந்தும் புகார் இல்லை. டிக்கெட் எண் SMS-லும் அச்சிட்ட மனுவிலும் உள்ளது.', en: "No complaint matches this mobile number and ticket number. The ticket number is in the SMS and on the printed petition." },
    server_error: { ta: 'மன்னிக்கவும், ஏதோ தவறு நடந்தது. மீண்டும் முயற்சிக்கவும்.', en: 'Sorry, something went wrong. Please try again.' },
    yes_or_no: { ta: 'ஆமா அல்லது இல்லை சொல்லுங்கள்.', en: 'Please say yes or no.' },
    verify_ask: { ta: 'உண்மையிலேயே சரியாகிவிட்டதா? ஆமா அல்லது இல்லை சொல்லுங்கள்.', en: 'Is it really fixed? Say yes or no.', clip: 'verify_ask' },
    verify_thanks: { ta: 'நன்றி. புகார் முடிந்தது என்று பதிவு செய்தேன்.', en: 'Thank you. I have closed the complaint.', clip: 'verify_thanks' },
    verify_reopened: { ta: 'சரி. புகாரை மீண்டும் திறந்து மேல் அதிகாரிக்கு அனுப்பினேன். மூன்று நாட்களுக்குள் நடவடிக்கை எடுக்க வேண்டும்.', en: 'Okay. I reopened the complaint and sent it to a senior officer, with action due in 3 days.', clip: 'verify_reopened' },
    tell_problem: { ta: 'உங்கள் பிரச்சனையைச் சொல்லுங்கள்.', en: 'Tell me your problem.' },
    category_quiz_start: { ta: 'சரி, ஒவ்வொன்றாகக் கேட்கிறேன். ஆமா அல்லது இல்லை சொல்லுங்கள்.', en: "Okay, I'll ask one by one. Just say yes or no." },
    update_intro: { ta: 'உங்கள் புகாரில் புதிய தகவல் உள்ளது.', en: 'There is an update on your complaint.' },
    filed: { ta: 'உங்கள் புகார் பதிவு செய்யப்பட்டது. டிக்கெட் எண்:', en: 'Your complaint is registered. Ticket number:' },
    again: { ta: 'மீண்டும்:', en: 'Again:' },
    your_complaint: { ta: 'உங்கள் புகார்', en: 'Your complaint' },
    confirm_ask: { ta: 'புகாரைப் பதிவு செய்யட்டுமா? ஆமா அல்லது இல்லை சொல்லுங்கள்.', en: 'Shall I file it? Say yes or no.' },
    // Certificate applications
    cert_intro: { ta: 'சரி, உங்கள் சான்றிதழ் விண்ணப்பத்தைப் பதிவு செய்கிறேன்.', en: "Okay, I'll register your certificate application." },
    ask_certificateType: { ta: 'எந்தச் சான்றிதழ்? சாதி, ஓபிசி, இருப்பிட, வருமான, பிறப்பு, முதல் பட்டதாரி, வாரிசு, அல்லது வேறு எந்தச் சான்றிதழ் என்று சொல்லுங்கள்.', en: 'Which certificate? Community, OBC, nativity, income, birth, first graduate, legal heir, or name any other certificate.' },
    ask_applicantName: { ta: 'யாருடைய பெயரில் சான்றிதழ் வேண்டும்? பெயரைச் சொல்லுங்கள், அல்லது கீழே டைப் செய்யுங்கள்.', en: 'Whose name should the certificate be in? Say the name, or type it below.' },
    ask_address: { ta: 'உங்கள் முகவரியைச் சொல்லுங்கள். வீட்டு எண், தெரு, ஊர் அல்லது வார்டு.', en: 'Tell me your address: house number, street, and village or ward.' },
    confirm_ask_cert: { ta: 'விண்ணப்பத்தைப் பதிவு செய்யட்டுமா? ஆமா அல்லது இல்லை சொல்லுங்கள்.', en: 'Shall I register the application? Say yes or no.' },
    filed_cert: { ta: 'உங்கள் விண்ணப்பம் பதிவு செய்யப்பட்டது. குறிப்பு எண்:', en: 'Your application is registered. Reference number:' },
    cert_next: { ta: 'இந்த எண், ஆதார் மற்றும் ரேஷன் கார்டுடன் இ-சேவை மையத்துக்குச் செல்லுங்கள். விண்ணப்பத்தை இந்தத் திரையிலிருந்து அச்சிடலாம்.', en: 'Take this number, your Aadhaar and ration card to the e-Sevai centre. You can print the application from this screen.' },
    update_intro_cert: { ta: 'உங்கள் விண்ணப்பத்தில் புதிய தகவல் உள்ளது.', en: 'There is an update on your application.' },
    your_application: { ta: 'உங்கள் விண்ணப்பம்', en: 'Your application' },
    what_change_cert: { ta: 'சரி. எதை மாற்ற வேண்டும்? சான்றிதழ் வகை, பெயர், முகவரி, அல்லது மொபைல் எண்?', en: 'Okay. What should I change? The certificate, the name, the address, or the mobile number?' },
  };
  // Each fixed prompt can be replaced by a recording named after its key: public/audio/greet.mp3, …
  for (const [name, prompt] of Object.entries(P)) prompt.clip = name;

  // Yes/no questions for the problem type, used after two answers that could not be understood.
  const CATEGORY_QUIZ = [
    ['water', 'தண்ணீர் பிரச்சனையா?', 'Is it a water problem?'],
    ['streetlight', 'தெரு விளக்கு அல்லது கரண்ட் பிரச்சனையா?', 'Is it a streetlight or electricity problem?'],
    ['drainage', 'சாக்கடை பிரச்சனையா?', 'Is it a drainage problem?'],
    ['garbage', 'குப்பை பிரச்சனையா?', 'Is it a garbage problem?'],
    ['roads', 'ரோடு பிரச்சனையா?', 'Is it a road problem?'],
    ['pension', 'பென்ஷன் பிரச்சனையா?', 'Is it a pension problem?'],
  ].map(([category, ta, en]) => ({ category, ta: `${ta} ஆமா அல்லது இல்லை?`, en: `${en} Yes or no?`, clip: `quiz_${category}` }));

  // Spoken status: a fixed part (recordable clip) and, where needed, a dynamic part.
  const STATUS_LINE = {
    filed: (t) => [
      { ta: 'உங்கள் குரலில் பதிவாகியுள்ளது. இன்னும் துறைக்கு அனுப்பப்படவில்லை. அனுப்பியதும் சொல்வேன். துறை:', en: 'It is registered with Ungal Kural but not sent yet. I will tell you when it is sent. Department:', clip: 'status_filed' },
      { ta: `${t.department.ta}.`, en: `${t.department.en}.` },
    ],
    sent: (t) => [
      { ta: 'துறைக்கு அனுப்பப்பட்டுள்ளது:', en: 'It has been sent to the department:', clip: 'status_sent' },
      { ta: `${t.department.ta}, ${t.sentViaLabel ? t.sentViaLabel.ta : ''} வழியாக.`, en: `${t.department.en}, by ${t.sentViaLabel ? t.sentViaLabel.en : 'the department'}.` },
      ...(t.officialRef ? [{ ta: `துறையின் புகார் எண்: ${t.officialRef}.`, en: `Their complaint number is ${t.officialRef}.` }] : []),
    ],
    in_progress: () => [{ ta: 'ஒரு அதிகாரி இதில் வேலை செய்துகொண்டிருக்கிறார்.', en: 'An officer is working on it.', clip: 'status_in_progress' }],
    resolved: () => [
      { ta: 'சரி செய்துவிட்டதாக அதிகாரி சொல்கிறார்.', en: 'The officer says it is fixed.', clip: 'status_resolved' },
      P.verify_ask,
    ],
    closed: () => [{ ta: 'சரியாகிவிட்டது என்று நீங்கள் உறுதி செய்தீர்கள். புகார் முடிந்தது.', en: 'You confirmed it is fixed. The complaint is closed.', clip: 'status_closed' }],
    reopened: (t) => [
      { ta: 'இன்னும் சரியாகவில்லை என்று சொன்னீர்கள். புகார் மீண்டும் திறக்கப்பட்டு மேல் அதிகாரிக்கு அனுப்பப்பட்டது.', en: 'You said it is not fixed, so it was reopened and sent to a senior officer.', clip: 'status_reopened' },
      { ta: `புதிய காலக்கெடு: ${daysLeft(t)} நாட்கள்.`, en: `New deadline: ${daysLeft(t)} days.` },
    ],
    redirected: (t) => [
      { ta: 'சரியான துறைக்கு மாற்றப்பட்டுள்ளது:', en: 'It has been moved to the right department:', clip: 'status_redirected' },
      { ta: `${t.department.ta}.`, en: `${t.department.en}.` },
    ],
    escalated: (t) => [
      { ta: 'காலக்கெடுவுக்குள் சரி செய்யப்படாததால், மேல் அதிகாரிக்கு அனுப்பப்பட்டுள்ளது.', en: 'It missed its deadline, so it has been sent to a senior officer.', clip: 'status_escalated' },
      { ta: `நிலை ${t.escalationLevel}. புதிய காலக்கெடு: ${daysLeft(t)} நாட்கள்.`, en: `Level ${t.escalationLevel}. New deadline: ${daysLeft(t)} days.` },
    ],
  };
  const daysLeft = (t) => Math.max(1, Math.round((t.deadline - (t.lastUpdateAt || t.createdAt)) / 86400000));

  const BANNERS = {
    unsupported: 'Voice needs Chrome or Edge with a microphone. · குரல் வசதிக்கு Chrome அல்லது Edge உலாவியும் மைக்கும் தேவை.',
    mic_blocked: 'Microphone access is blocked. Allow the microphone for this site (lock icon in the address bar), then tap the mic again.',
    no_mic: 'No microphone was found. Connect one and tap the mic again.',
    no_tamil_voice: 'This browser has no Tamil voice, so prompts are spoken in English. Tamil text is shown on screen. (Edge usually has a Tamil voice.)',
    insecure: 'The microphone only works on localhost or HTTPS. Open http://localhost:3000.',
  };

  // ------------------------------------------------------------ session state
  const fresh = (greeted = false) => ({ phase: 'idle', field: null, draft: {}, fails: 0, greeted });
  let S = load();
  let catalog = { categories: {}, statuses: {} };
  let busy = false;
  let rec = null;
  let stopLoop = false; // set when typed input takes over from the voice loop
  let pendingUpdate = null; // ticket that changed since the citizen last heard about it (step 13)
  let serverMode = 'rules';
  let typedTurn = false; // the next answer was typed, so place names are not swapped for look-alikes

  // User test (30 Nov): the next person on the same phone landed in the previous person's half-finished
  // certificate application. A conversation left alone for 20 minutes starts fresh.
  const STALE_MS = 20 * 60 * 1000;
  function load() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}');
      if (saved.at && Date.now() - saved.at > STALE_MS) return fresh(Boolean(saved.greeted));
      return { ...fresh(), ...saved };
    } catch { return fresh(); }
  }
  function save() {
    S.at = Date.now();
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(S)); } catch { /* private mode: keep in memory */ }
  }
  const storeGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const storeSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

  const lang = () => $('lang-select').value;
  const SPEED_KEY = 'uk_speed';
  // User test (30 Nov): "the audio part is too slow". Normal is now a little faster, with Slow and Fast to pick.
  const speechRate = () => Number($('speed-select').value) || 1.15;

  // This device's tickets: only a device holding a ticket's key can read it or answer for it.
  function myTickets() {
    try { return JSON.parse(storeGet(TICKETS_KEY) || '[]').filter((k) => k && k.id && k.key).slice(0, 20); } catch { return []; }
  }
  const keyOf = (id) => (myTickets().find((k) => k.id === id) || {}).key || '';
  function rememberTicket(t) {
    if (!t || !t.accessKey) return;
    storeSet(TICKETS_KEY, JSON.stringify([{ id: t.id, key: t.accessKey }, ...myTickets().filter((k) => k.id !== t.id)].slice(0, 20)));
    refreshMyTickets();
  }
  const keyHeaders = (id) => ({ 'X-Ticket-Key': keyOf(id) });

  /** The question for a missing detail. "Which district?" names the districts this place is in. */
  function askPrompt(field) {
    if (field !== 'district') return P[`ask_${field}`];
    const d = S.draft || {};
    const opts = (d.districtOptions || []).join(', ');
    return {
      ta: `${d.panchayat || 'இந்த'} என்ற பெயரில் பல மாவட்டங்களில் ஊர்கள் உள்ளன. எந்த மாவட்டம்? ${opts}?`,
      en: `There are places called ${d.panchayat || 'that'} in several districts. Which district? ${opts}?`,
      clip: null,
    };
  }

  // ------------------------------------------------------------ text-to-speech (Appendix B)
  let voices = [];
  const voicesReady = new Promise((resolve) => {
    if (!HAS_TTS) return resolve();
    const loadVoices = () => { voices = speechSynthesis.getVoices(); if (voices.length) resolve(); };
    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);
    setTimeout(resolve, 1500);
  });

  function pickVoice(code) {
    const prefix = code.slice(0, 2).toLowerCase();
    return voices.find((v) => v.lang === code)
      || voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix)) || null;
  }

  const live = new Set(); // keep references, or Chrome can drop onend
  function speak(text, code, voice) {
    return new Promise((resolve) => {
      if (!HAS_TTS) { setTimeout(resolve, 400); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : code;
      u.rate = speechRate();
      live.add(u);
      const done = () => { clearTimeout(timer); live.delete(u); setTimeout(resolve, 150); }; // tail so the echo dies down
      const timer = setTimeout(done, 2000 + text.length * 90 / speechRate()); // safety net if onend never fires
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
    });
  }

  // ------------------------------------------------------------ recorded Tamil clips (public/audio, Appendix C)
  // Clip name → file, filled from /api/audio. Any extension works: greet.mp3, digit_4.m4a, …
  const clips = new Map();
  async function loadClips() {
    try {
      const { files } = await fetch('/api/audio').then((r) => r.json());
      for (const f of files) clips.set(f.replace(/\.[^.]+$/, '').toLowerCase().replace(/[\s-]+/g, '_'), f);
    } catch { /* no clips: browser voices only */ }
  }
  const hasClip = (name) => Boolean(name && clips.has(name.toLowerCase()));

  let audioEl = null;
  function playClip(name) {
    return new Promise((resolve) => {
      const a = new Audio(`/audio/${encodeURIComponent(clips.get(name.toLowerCase()))}`);
      audioEl = a;
      let timer = null;
      const done = () => { clearTimeout(timer); if (audioEl === a) audioEl = null; setTimeout(resolve, 150); };
      a.onended = done;
      a.onerror = done;
      a.onloadedmetadata = () => { clearTimeout(timer); timer = setTimeout(done, (a.duration || 8) * 1000 + 1500); };
      timer = setTimeout(done, 15000); // safety net if metadata never loads
      a.play().catch(done);
    });
  }
  function stopAudio() {
    if (audioEl) { audioEl.pause(); audioEl.onended?.(); }
    if (HAS_TTS) speechSynthesis.cancel();
  }

  /**
   * Speak a prompt. A prompt is { ta, en } or { ta, en, clip } or { ta, en, parts: [{ ta, en, clip? }…] }.
   * Tamil mode, per part: (1) recorded clip → (2) browser Tamil voice → otherwise (3) the whole line
   * in English, with the Tamil text and English caption always shown on screen.
   */
  let warnedNoTamil = false;
  let speakingNow = false;
  async function say(prompt) {
    speakingNow = true;
    try { await sayInner(prompt); } finally { speakingNow = false; }
  }
  async function sayInner(prompt) {
    addLog('agent', prompt);
    setMic('speaking');
    await voicesReady;
    const parts = prompt.parts || [prompt];
    if (lang() !== 'ta-IN') { await speak(prompt.en, 'en-IN', pickVoice('en-IN')); return; }
    const taVoice = pickVoice('ta-IN');
    if (!taVoice && parts.some((p) => !hasClip(p.clip))) {
      if (HAS_TTS && !warnedNoTamil) { warnedNoTamil = true; showBanner(BANNERS.no_tamil_voice); }
      await speak(prompt.en, 'en-IN', pickVoice('en-IN'));
      return;
    }
    // Play clips; join neighbouring parts without a clip into one Tamil utterance.
    let pending = [];
    const flush = async () => { if (pending.length) { await speak(pending.join(' '), 'ta-IN', taVoice); pending = []; } };
    for (const p of parts) {
      if (hasClip(p.clip)) { await flush(); await playClip(p.clip); } else pending.push(p.ta);
    }
    await flush();
  }

  /** Several prompts as one spoken line (log shows the joined text). */
  const joinParts = (...ps) => ({
    ta: ps.map((p) => p.ta).join(' '),
    en: ps.map((p) => p.en).join(' '),
    parts: ps.flatMap((p) => p.parts || [p]),
  });

  // ------------------------------------------------------------ speech-to-text (Appendix B)
  /**
   * One recognition turn. Normal turns end when the browser decides the speaker stopped.
   * Number turns (`long`) keep listening through pauses between digit groups and end after
   * 2.5 s of silence, 20 s in total, or a tap on the mic.
   */
  function listen(code, long = false) {
    return new Promise((resolve, reject) => {
      if (!SR) { reject('unsupported'); return; }
      const r = new SR();
      rec = r;
      r.lang = code;
      r.interimResults = true;
      r.maxAlternatives = 3;
      r.continuous = long;
      const finals = []; // one entry per final result: its alternatives
      let quiet = null;
      const cap = long ? setTimeout(() => r.stop(), 20000) : null;
      r.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finals[i] = Array.from(res).map((a) => a.transcript).filter((t) => t.trim());
          else interim += res[0].transcript;
        }
        $('interim').textContent = [...finals.filter(Boolean).map((f) => f[0]), interim].join(' ').trim();
        if (long) { clearTimeout(quiet); quiet = setTimeout(() => r.stop(), 2500); }
      };
      const cleanup = () => { clearTimeout(quiet); clearTimeout(cap); rec = null; };
      r.onerror = (e) => { cleanup(); if (e.error !== 'no-speech' || !finals.length) reject(e.error); };
      r.onend = () => {
        cleanup();
        const parts = finals.filter((f) => f && f.length);
        if (!parts.length) { reject('no-speech'); return; }
        if (parts.length === 1) { resolve(parts[0]); return; }
        // Several pauses: join the best guesses, then each guess for the last part as a backup.
        const head = parts.slice(0, -1).map((f) => f[0]).join(' ');
        resolve(parts[parts.length - 1].map((alt) => `${head} ${alt}`));
      };
      setMic('listening');
      r.start();
    });
  }

  const wantsNumber = () => (S.phase === 'fill' && S.field === 'phone') || S.phase === 'status_phone' || S.phase === 'status_number';

  /** Listen once, retrying on silence. Returns alternatives, or null when the turn should stop. */
  async function listenSafe() {
    syncTextForm();
    let silences = 0; // kept apart from S.fails, which counts answers that did not parse
    for (;;) {
      try {
        const alts = await listen(lang(), wantsNumber());
        $('interim').textContent = '';
        addLog('user', alts[0]);
        return alts;
      } catch (err) {
        $('interim').textContent = '';
        if (err === 'aborted') return null;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          showBanner(window.isSecureContext ? BANNERS.mic_blocked : BANNERS.insecure); return null;
        }
        if (err === 'audio-capture') { showBanner(BANNERS.no_mic); return null; }
        if (err === 'unsupported') { showBanner(BANNERS.unsupported); return null; }
        if (err === 'network') { await say(P.no_network); return null; }
        silences += 1;
        if (silences >= 2) { await say(P.give_up); return null; }
        await say(P.not_heard);
      }
    }
  }

  // ------------------------------------------------------------ server calls
  async function api(path, body) {
    setMic('thinking');
    const res = await fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // ------------------------------------------------------------ conversation state machine
  // idle → capture → fill(field)… → confirm → done   ·   confirm → change → fill   ·   capture → status_phone

  async function handle(alts) {
    switch (S.phase) {
      case 'capture':
      case 'fill': return handleParse(alts);
      case 'confirm': return handleConfirm(alts);
      case 'change': return handleChange(alts);
      case 'status_phone': return handleStatusPhone(alts);
      case 'status_number': return handleStatusNumber(alts);
      case 'status_place': return handleStatusPlace(alts);
      case 'quiz': return handleQuiz(alts);
      case 'verify': return handleVerify(alts);
      default: return false;
    }
  }

  const CORRECTED = {
    panchayat: { ta: 'ஊர் பெயர்', en: 'place name' },
    landmark: { ta: 'அடையாளம்', en: 'landmark' },
    applicantName: { ta: 'பெயர்', en: 'name' },
  };

  function placeEcho(name, place) {
    const en = place && place.en ? place.en : name;
    const district = place && place.district ? `, ${place.district} district` : '';
    return { ta: `${name} பஞ்சாயத்து என்று எழுதினேன்.`, en: `I wrote ${en} panchayat${district}.` };
  }

  async function handleParse(alts) {
    const data = await api('/api/parse', {
      alternatives: alts, draft: S.draft, expecting: S.phase === 'fill' ? S.field : null, savedPhone: storeGet(PHONE_KEY) || '',
      myTickets: myTickets(), typed: typedTurn,
    });
    typedTurn = false;
    if (data.intent === 'CHECK_STATUS') {
      if (data.ticket) { if (await announceStatus(data.ticket)) return true; finish(); return false; }
      S.phase = 'status_phone'; S.fails = 0; save();
      await say(P.ask_status_phone);
      return true;
    }
    if (data.engine) markEngine(data.engine);
    const before = (S.draft && S.draft.phonePartial) || '';
    const placeBefore = (S.draft && S.draft.panchayat) || null;
    const becameCert = data.intent === 'APPLY_CERTIFICATE' && (S.draft || {}).recordType !== 'certificate';
    S.draft = data.draft;
    renderDraft();
    if (data.correction && S.phase === 'fill' && data.missing.length) {
      // "உண்ணாமலை கடை, அது ஒரு வார்த்தை": an earlier answer was fixed. Say so, then ask the next question again.
      const label = CORRECTED[data.correction.field] || CORRECTED.panchayat;
      S.field = data.missing[0]; S.fails = 0; save();
      await say(joinParts({
        ta: `சரி, ${label.ta}: ${data.correction.value} என்று திருத்தினேன்.`,
        en: `Okay, I corrected the ${label.en} to ${data.correction.value}.`,
      }, askPrompt(S.field)));
      return true;
    }
    if (becameCert && data.missing.length) {
      // First turn of a certificate application: say so, then ask for the first missing detail.
      S.fails = 0; S.phase = 'fill'; S.field = data.missing[0]; save();
      await say(joinParts(P.cert_intro, askPrompt(S.field)));
      return true;
    }
    if (data.missing.length) {
      const next = data.missing[0];
      // Part of the number arrived: read back what we have and ask for the rest (not a failure).
      const partial = data.draft.phonePartial || '';
      if (S.phase === 'fill' && S.field === 'phone' && next === 'phone' && partial && partial !== before) {
        S.fails = 0; save();
        const got = spokenPhone(partial);
        await say({
          ta: `${got.ta}. ${partial.length} எண்கள் கிடைத்தன. மீதி ${10 - partial.length} எண்களைச் சொல்லுங்கள்.`,
          en: `${got.en}. I have ${partial.length} digit${partial.length === 1 ? '' : 's'}. Say the remaining ${10 - partial.length}.`,
        });
        return true;
      }
      // Same field still missing after asking for it: count it, so we don't loop forever.
      if (S.phase === 'fill' && next === S.field) {
        S.fails += 1; save();
        if (next === 'phone' && data.phoneNote && S.fails < 4) {
          // The digits don't make a mobile number: read back what we heard and start the number over.
          const heard = spokenPhone(data.phoneNote.heard);
          const why = data.phoneNote.problem === 'too_long'
            ? { ta: 'இது பத்து எண்களுக்கு மேல் உள்ளது.', en: "That's more than 10 digits." }
            : { ta: 'மொபைல் எண் 6, 7, 8 அல்லது 9-ல் தொடங்க வேண்டும்.', en: 'A mobile number starts with 6, 7, 8 or 9.' };
          if (S.fails >= 2) showPhoneForm();
          await say({
            ta: `நான் கேட்டது: ${heard.ta}. ${why.ta} முழு எண்ணையும் மீண்டும் சொல்லுங்கள்${S.fails >= 2 ? ', அல்லது கீழே டைப் செய்யுங்கள்' : ''}.`,
            en: `I heard: ${heard.en}. ${why.en} Please say the whole number again${S.fails >= 2 ? ', or type it below' : ''}.`,
          });
          return true;
        }
        if (next === 'phone') {
          if (S.fails >= 4) { S.fails = 0; save(); await say(P.give_up); return false; }
          if (S.fails >= 2) {
            S.draft.phonePartial = ''; save();
            showPhoneForm();
            await say(P.phone_keypad);
            return true;
          }
        } else if (next === 'category' && S.fails >= 2) {
          // Two answers we could not place: switch to simple yes/no questions.
          S.fails = 0; S.phase = 'quiz'; S.quiz = 0; save();
          await say(joinParts(P.category_quiz_start, CATEGORY_QUIZ[0]));
          return true;
        } else if (S.fails >= 2) { S.fails = 0; save(); await say(P.give_up); return false; }
        await say(P.not_heard);
      } else {
        S.fails = 0;
      }
      S.phase = 'fill'; S.field = next; save();
      // Read a new place name back, so a misheard one is caught now ("தப்பு, அருமனை" fixes it).
      const place = data.draft.panchayat && data.draft.panchayat !== placeBefore ? placeEcho(data.draft.panchayat, data.place) : null;
      await say(place ? joinParts(place, askPrompt(S.field)) : askPrompt(S.field));
      return true;
    }
    hidePhoneForm();
    $('text-form').hidden = true;
    S.fails = 0;
    S.phase = 'confirm'; S.field = null; save();
    renderDraft();
    await say(summaryPrompt(S.draft));
    return true;
  }

  /** Ask for the next missing detail, or read back the summary when nothing is missing. */
  async function askNext() {
    const d = S.draft;
    const next = !d.category ? 'category' : !(d.ward || d.panchayat) ? 'ward' : !d.landmark ? 'landmark' : !d.phone ? 'phone' : null;
    if (next) {
      S.phase = 'fill'; S.field = next; save();
      await say(askPrompt(next));
      return true;
    }
    S.phase = 'confirm'; S.field = null; save();
    renderDraft();
    await say(summaryPrompt(d));
    return true;
  }

  async function handleConfirm(alts) {
    const data = await api('/api/confirm', { alternatives: alts, draft: S.draft });
    if (data.confirmed === 'YES') {
      storeSet(PHONE_KEY, data.ticket.phone);
      rememberTicket(data.ticket);
      S = fresh(true); S.phase = 'done'; save();
      renderDraft();
      renderTicket(data.ticket);
      showTicketCard();
      const id = spokenId(data.ticket.id);
      if (data.ticket.recordType === 'certificate') {
        await say(joinParts(P.filed_cert, id, P.again, id, {
          ta: `இது ${data.ticket.department.ta} அலுவலகத்துக்கானது.`,
          en: `It is for the ${data.ticket.department.en}.`,
        }));
        await say(P.cert_next);
        showTicketCard();
        return false;
      }
      const days = Math.max(1, Math.round((data.ticket.deadline - data.ticket.createdAt) / 86400000));
      await say(joinParts(P.filed, id, P.again, id, {
        ta: `இது ${data.ticket.department.ta} துறைக்கு அனுப்பப்படும்; அனுப்பியதும் சொல்வேன். ${days} நாட்களுக்குள் நடவடிக்கை எடுக்க வேண்டும்.`,
        en: `It will be sent to the ${data.ticket.department.en}, and I will tell you when it is. Action is due within ${days} days.`,
      }));
      await say(P.saved);
      showTicketCard();
      return false;
    }
    if (data.confirmed === 'NO') {
      S.phase = 'change'; save();
      await say(changePrompt());
      return true;
    }
    S.fails += 1; save();
    if (S.fails >= 3) { S.fails = 0; save(); await say(P.give_up); return false; }
    await say(P.confirm_unclear);
    return true;
  }

  async function handleChange(alts) {
    const data = await api('/api/change', { alternatives: alts });
    if (data.cancel) {
      S = fresh(true); save();
      renderDraft();
      await say(P.cancelled);
      return false;
    }
    const isCert = S.draft.recordType === 'certificate';
    let field = data.field;
    if (isCert && field === 'category') field = 'certificateType'; // "the problem / type" means the certificate here
    if (isCert && (field === 'landmark' || field === 'ward')) field = 'address';
    if (!isCert && (field === 'certificateType' || field === 'applicantName')) field = null;
    if (!isCert && field === 'address') field = 'landmark';
    if (field) {
      const clear = {
        ward: ['ward', 'panchayat'], landmark: ['landmark', 'landmarkEn'], phone: ['phone'], category: ['category'],
        certificateType: ['certificateType'], applicantName: ['applicantName'],
        address: ['landmark', 'landmarkEn', 'ward', 'panchayat'],
      };
      for (const f of clear[field]) S.draft[f] = null;
      S.draft.phonePartial = '';
      S.fails = 0;
      if (field === 'phone') storeSet(PHONE_KEY, '');
      S.phase = 'fill'; S.field = field; save();
      renderDraft();
      await say(askPrompt(field));
      return true;
    }
    await say(changePrompt());
    return true;
  }

  const changePrompt = () => (S.draft && S.draft.recordType === 'certificate' ? P.what_change_cert : P.what_change);

  // Status from a device without the ticket's key: the mobile number, then the ticket's 4 digits.
  async function handleStatusPhone(alts) {
    const data = await api('/api/status-by-voice', { alternatives: alts });
    if (data.needNumber) {
      S.statusPhone = data.phone; S.phase = 'status_number'; S.fails = 0; save();
      hidePhoneForm();
      await say(P.ask_status_number);
      return true;
    }
    S.fails += 1; save();
    showPhoneForm();
    if (S.fails >= 3) { S.fails = 0; save(); await say(P.give_up); return false; }
    await say(S.fails >= 2 ? P.phone_keypad : P.ask_status_phone);
    return true;
  }

  async function handleStatusNumber(alts) {
    const data = await api('/api/status-by-voice', { alternatives: alts, phone: S.statusPhone });
    if (data.ticket) {
      storeSet(PHONE_KEY, data.ticket.phone);
      rememberTicket(data.ticket);
      S.statusPhone = null; save();
      hidePhoneForm();
      if (await announceStatus(data.ticket)) return true;
      finish();
      return false;
    }
    if (data.notFound) { S.statusPhone = null; hidePhoneForm(); await say(P.status_no_match); finish(); return false; }
    if (data.forgot) {
      S.phase = 'status_place'; S.fails = 0; save();
      hidePhoneForm();
      await say(P.ask_status_place);
      return true;
    }
    S.fails += 1; save();
    if (S.fails >= 3) { S.fails = 0; finish(); await say(P.give_up); return false; }
    if (S.fails >= 2) showPhoneForm();
    await say(S.fails >= 2 ? joinParts(P.not_heard, { ta: 'அல்லது கீழே டைப் செய்யுங்கள்.', en: 'Or type it below.' }) : joinParts(P.not_heard, P.ask_status_number));
    return true;
  }

  async function handleStatusPlace(alts) {
    const data = await api('/api/status-by-voice', { alternatives: alts, phone: S.statusPhone, byPlace: true });
    if (data.ticket) {
      storeSet(PHONE_KEY, data.ticket.phone);
      rememberTicket(data.ticket);
      S.statusPhone = null; save();
      refreshMyTickets();
      if (await announceStatus(data.ticket)) return true;
      finish();
      return false;
    }
    S.fails += 1; save();
    if (S.fails >= 2) { S.statusPhone = null; finish(); await say(P.status_place_no_match); return false; }
    await say(joinParts(P.not_heard, P.ask_status_place));
    return true;
  }

  async function handleQuiz(alts) {
    const { answer } = await api('/api/yesno', { alternatives: alts });
    const q = CATEGORY_QUIZ[S.quiz];
    if (answer === 'UNKNOWN') { await say(joinParts(P.yes_or_no, q)); return true; }
    if (answer === 'YES' || S.quiz + 1 >= CATEGORY_QUIZ.length) {
      S.draft.category = answer === 'YES' ? q.category : 'other';
      S.phase = 'fill'; S.field = null; save();
      renderDraft();
      return askNext();
    }
    S.quiz += 1; save();
    await say(CATEGORY_QUIZ[S.quiz]);
    return true;
  }

  /**
   * Say a ticket's status. Returns true when the citizen is now asked "is it really fixed?"
   * (an officer marked it resolved), so the caller keeps listening for the answer.
   */
  async function announceStatus(t, intro = null) {
    renderTicket(t, Boolean(intro));
    const line = (STATUS_LINE[t.status] || STATUS_LINE.filed)(t);
    const yours = t.recordType === 'certificate' ? P.your_application : P.your_complaint;
    await say(joinParts(...(intro ? [intro] : []), yours, spokenId(t.id), ...line));
    fetch(`/api/tickets/${encodeURIComponent(t.id)}/seen`, { method: 'POST', headers: keyHeaders(t.id) }).catch(() => {});
    if (t.status === 'resolved' && !t.citizenVerdict) {
      S.phase = 'verify'; S.verifyId = t.id; S.fails = 0; save();
      return true;
    }
    return false;
  }

  /** The citizen's answer to "is it really fixed?". No: the ticket is reopened and escalated. */
  async function handleVerify(alts) {
    const data = await api(`/api/tickets/${encodeURIComponent(S.verifyId)}/verdict`, { alternatives: alts, key: keyOf(S.verifyId) });
    if (data.answer === 'UNKNOWN') {
      S.fails += 1; save();
      if (S.fails >= 3) { S.fails = 0; finish(); await say(P.give_up); return false; }
      await say(joinParts(P.yes_or_no, P.verify_ask));
      return true;
    }
    renderTicket(data.ticket);
    await say(data.answer === 'YES' ? P.verify_thanks : P.verify_reopened);
    finish();
    return false;
  }

  function finish() { S.phase = 'done'; S.field = null; save(); }

  /** Prompt to repeat when the user taps the mic in the middle of a conversation (e.g. after a reload). */
  function promptForPhase() {
    if (S.phase === 'fill') return askPrompt(S.field);
    if (S.phase === 'confirm') return summaryPrompt(S.draft);
    if (S.phase === 'change') return changePrompt();
    if (S.phase === 'status_phone') return P.ask_status_phone;
    if (S.phase === 'status_number') return P.ask_status_number;
    if (S.phase === 'status_place') return P.ask_status_place;
    if (S.phase === 'quiz') return CATEGORY_QUIZ[S.quiz || 0];
    if (S.phase === 'verify') return P.verify_ask;
    return P.greet;
  }

  async function onMic() {
    if (rec) { rec.stop(); return; } // tap again while listening = done speaking
    if (busy) { if (speakingNow) stopAudio(); return; } // tap while the app speaks = skip to listening
    if (!SR) { showBanner(BANNERS.unsupported); return; }
    busy = true;
    stopLoop = false;
    hideBanner();
    try {
      if (pendingUpdate) {
        // Step 13: the citizen's ticket changed since they last heard about it; say that first.
        const t = pendingUpdate;
        pendingUpdate = null;
        // "Is it really fixed?" waits for the answer; any other update ends here (tap again to file).
        if (await announceStatus(t, t.recordType === 'certificate' ? P.update_intro_cert : P.update_intro)) await converse();
        return;
      }
      if (S.phase === 'idle' || S.phase === 'done') {
        const greeted = S.greeted;
        S = fresh(true); S.phase = 'capture'; save();
        renderDraft();
        $('ticket-card').hidden = true;
        await say(greeted ? P.tell_problem : P.greet);
      } else {
        await say(promptForPhase());
      }
      await converse();
    } finally {
      busy = false;
      setMic('idle');
    }
  }

  /** Listen → handle → listen… until a handler says the conversation turn is over. */
  async function converse(first = null) {
    let alts = first;
    for (;;) {
      if (stopLoop) return;
      if (!alts) alts = await listenSafe();
      if (!alts) return;
      let again;
      if (stopLoop) return;
      try { again = await handle(alts); } catch (err) { console.error(err); await say(P.server_error); again = false; }
      if (!again) return;
      alts = null;
    }
  }

  // Typing box for the name and address of a certificate application (shown while they are asked).
  const TEXT_FIELDS = {
    applicantName: { ta: 'பெயரை டைப் செய்யுங்கள்', en: 'Or type the name', placeholder: 'Rajesh / ராஜேஷ்' },
    address: { ta: 'முகவரியை டைப் செய்யுங்கள்', en: 'Or type the address', placeholder: '12, Kovil Street, Unnamalai' },
    ward: { ta: 'வார்டு எண் அல்லது ஊர் பெயரை டைப் செய்யுங்கள்', en: 'Or type the ward number or village', placeholder: '12 / அருமனை' },
    landmark: { ta: 'அடையாளத்தை டைப் செய்யுங்கள்', en: 'Or type the landmark', placeholder: 'கோவில் பின்னாடி / behind the temple' },
    district: { ta: 'மாவட்டத்தை டைப் செய்யுங்கள்', en: 'Or type the district', placeholder: 'Kanniyakumari / கன்னியாகுமரி' },
  };
  function syncTextForm() {
    const f = S.phase === 'fill' && TEXT_FIELDS[S.field];
    $('text-form').hidden = !f;
    if (!f) return;
    $('text-label-ta').textContent = f.ta;
    $('text-label-en').textContent = f.en;
    $('text-input').placeholder = f.placeholder;
  }
  function onTextTyped(e) {
    e.preventDefault();
    const text = $('text-input').value.trim();
    if (!text || !(S.phase === 'fill' && TEXT_FIELDS[S.field])) return;
    $('text-input').value = '';
    $('text-form').hidden = true;
    typedTurn = true;
    takeOver([text], text);
  }

  // Typed fallback for the phone number (shown after two missed tries).
  function showPhoneForm() { $('phone-form').hidden = false; }
  function hidePhoneForm() { $('phone-form').hidden = true; $('phone-input').value = ''; }

  function onPhoneTyped(e) {
    e.preventDefault();
    const digits = $('phone-input').value.replace(/\D/g, '');
    if (!digits) return;
    if (S.phase === 'fill' && S.field === 'phone') S.draft.phonePartial = '';
    takeOver([digits], digits);
  }

  /** A tap or typed answer stands in for speech: stop listening/speaking, then continue the conversation. */
  async function takeOver(alts, shown) {
    stopLoop = true;
    if (rec) rec.abort();
    stopAudio();
    // Wait for the current listen/speak turn to unwind before taking over.
    for (let i = 0; busy && i < 100; i++) await new Promise((r) => setTimeout(r, 50));
    stopLoop = false;
    if (busy) return;
    busy = true;
    try {
      addLog('user', shown);
      await converse(alts);
    } finally {
      busy = false;
      setMic('idle');
    }
  }

  // ------------------------------------------------------------ sample complaint (step 17)
  // Plays public/audio/sample_complaint.* if recorded, then sends this transcript through the
  // same pipeline as speech. Works without a microphone, so evaluators can always try the flow.
  const SAMPLE = 'எங்க தெருவுல மூணு வாரமா தண்ணி வரல. கோவில் பின்னாடி, வார்டு 12. என் நம்பர் 90000 12345.';

  async function onSample() {
    if (busy) return;
    busy = true;
    stopLoop = false;
    hideBanner();
    try {
      S = fresh(true); S.phase = 'capture'; save();
      renderDraft();
      $('ticket-card').hidden = true;
      addLog('agent', { ta: 'மாதிரி புகார்:', en: 'Sample complaint:' });
      setMic('speaking');
      if (hasClip('sample_complaint')) await playClip('sample_complaint');
      addLog('user', SAMPLE);
      await converse([SAMPLE]);
    } finally {
      busy = false;
      setMic('idle');
    }
  }

  function markEngine(engine) {
    if (serverMode !== 'ai') return;
    const badge = $('mode-badge');
    badge.textContent = engine === 'ai' ? 'AI mode' : 'AI mode · rules fallback';
    badge.title = engine === 'ai' ? 'Details extracted by Claude' : 'The AI call failed or timed out, so the rules were used for this turn';
  }

  /** This device's complaints and applications, below the mic: number, what, and status. Tap one to see it. */
  function renderMyTickets(list) {
    $('my-tickets').hidden = !list.length;
    $('my-tickets-list').replaceChildren(...list.map((t) => {
      const what = t.recordType === 'certificate'
        ? (t.certificateLabel ? `${t.certificateLabel.ta} · ${t.certificateLabel.en}` : 'சான்றிதழ் · Certificate')
        : `${t.categoryLabel.ta} · ${t.categoryLabel.en}${areaText(t) ? ` — ${areaText(t).ta}` : ''}`;
      const done = t.status === 'resolved' || t.status === 'closed';
      const late = !done && t.deadline < Date.now();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'my-ticket';
      const id = document.createElement('span'); id.className = 'my-ticket-id'; id.textContent = t.id;
      const w = document.createElement('span'); w.className = 'my-ticket-what'; w.textContent = what;
      const st = document.createElement('span');
      st.className = `my-ticket-status${done ? ' done' : late ? ' late' : ''}`;
      st.textContent = `${t.statusLabel.ta} · ${t.statusLabel.en}`;
      btn.append(id, w, st);
      btn.addEventListener('click', () => { renderTicket(t); showTicketCard(); });
      const li = document.createElement('li');
      li.append(btn);
      return li;
    }));
  }
  async function refreshMyTickets() {
    const keys = myTickets();
    if (!keys.length) { renderMyTickets([]); return null; }
    try {
      const data = await fetch('/api/tickets/mine', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys }),
      }).then((r) => r.json());
      renderMyTickets(data.tickets || []);
      return data;
    } catch { return null; } // offline: keep what is shown
  }

  /** Step 13: when the app opens, check whether this device's latest ticket changed since it was last heard. */
  async function checkForUpdate() {
    try {
      const data = await refreshMyTickets();
      if (!data) return;
      const { ticket, unseenUpdate } = data;
      if (!ticket || !unseenUpdate) return;
      pendingUpdate = ticket;
      renderTicket(ticket, true);
      addLog('agent', ticket.recordType === 'certificate'
        ? { ta: 'உங்கள் விண்ணப்பத்தில் புதிய தகவல் உள்ளது. கேட்க மைக்கைத் தொடுங்கள்.', en: 'There is an update on your application. Tap the mic to hear it.' }
        : { ta: 'உங்கள் புகாரில் புதிய தகவல் உள்ளது. கேட்க மைக்கைத் தொடுங்கள்.', en: 'There is an update on your complaint. Tap the mic to hear it.' });
    } catch { /* offline: skip */ }
  }

  // ------------------------------------------------------------ rendering (textContent only)

  const DIGIT_TA = 'பூஜ்ஜியம் ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது'.split(' ');
  /** Ticket ID read letter by letter and digit by digit; each piece can be a recorded clip. */
  function spokenId(id) {
    const letters = [['u', 'யு'], ['k', 'கே'], ['l', 'எல்']].map(([l, ta]) => ({ ta: `${ta},`, en: `${l.toUpperCase()},`, clip: `letter_${l}` }));
    const digits = id.replace(/\D/g, '').split('').map((d, i, all) => {
      const end = i === all.length - 1 ? '.' : ',';
      return { ta: `${DIGIT_TA[d]}${end}`, en: `${d}${end}`, clip: `digit_${d}` };
    });
    return joinParts(...letters, ...digits);
  }
  const spokenPhone = (p) => ({ ta: p.split('').map((d) => DIGIT_TA[d]).join(', '), en: p.split('').join(', ') });

  function durationText(days) {
    if (days == null) return null;
    if (days % 30 === 0) return { ta: `${days / 30} மாதமாக`, en: `${days / 30} month${days === 30 ? '' : 's'}` };
    if (days % 7 === 0) return { ta: `${days / 7} வாரமாக`, en: `${days / 7} week${days === 7 ? '' : 's'}` };
    return { ta: `${days} நாளாக`, en: `${days} day${days === 1 ? '' : 's'}` };
  }

  function areaText(d) {
    if (d.ward) return { ta: `வார்டு ${d.ward}`, en: `Ward ${d.ward}` };
    if (d.panchayat) return { ta: `${d.panchayat} பஞ்சாயத்து`, en: `${d.panchayat} panchayat${d.district ? `, ${d.district} district` : ''}` };
    return null;
  }

  const catLabel = (c) => catalog.categories[c] || { ta: c, en: c };

  const certLabel = (c) => (c === 'other' && S.draft && S.draft.certificateName
    ? { ta: `${S.draft.certificateName} சான்றிதழ்`, en: `${S.draft.certificateName} certificate` }
    : (catalog.certificates || {})[c] || { ta: c || '', en: c || '' });

  function summaryPrompt(d) {
    if (d.recordType === 'certificate') {
      const cert = certLabel(d.certificateType);
      const area = areaText(d) || { ta: '', en: '' };
      const phone = spokenPhone(d.phone || '');
      return joinParts({
        ta: `${cert.ta}, ${d.applicantName} பெயரில். முகவரி: ${d.landmark || area.ta}. மொபைல்: ${phone.ta}.`,
        en: `${cert.en} in the name of ${d.applicantName}. Address: ${d.landmark || area.en}. Mobile: ${phone.en}.`,
      }, P.confirm_ask_cert);
    }
    const cat = catLabel(d.category);
    const area = areaText(d) || { ta: '', en: '' };
    const dur = durationText(d.durationDays);
    const phone = spokenPhone(d.phone || '');
    return joinParts({
      ta: `${cat.ta} பிரச்சனை, ${area.ta}, ${d.landmark}.${dur ? ` ${dur.ta}.` : ''} மொபைல்: ${phone.ta}.`,
      en: `${cat.en} problem, ${area.en}, ${d.landmarkEn || d.landmark}.${dur ? ` For ${dur.en}.` : ''} Mobile: ${phone.en}.`,
    }, P.confirm_ask);
  }

  function setChip(field, value) {
    const chip = document.querySelector(`.chip[data-field="${field}"]`);
    chip.classList.toggle('on', Boolean(value));
    chip.querySelector('.chip-value').textContent = value || '—';
  }

  function renderDraft() {
    const d = S.draft || {};
    const area = areaText(d);
    const dur = durationText(d.durationDays);
    const isCert = d.recordType === 'certificate';
    const typeText = isCert
      ? (d.certificateType ? `${certLabel(d.certificateType).ta} · ${certLabel(d.certificateType).en}` : 'சான்றிதழ் · Certificate')
      : d.category && `${catLabel(d.category).ta} · ${catLabel(d.category).en}`;
    setChip('category', typeText || null);
    document.querySelector('.chip[data-field="category"] .chip-label').textContent = isCert ? 'Certificate' : 'Problem';
    document.querySelector('.chip[data-field="name"]').hidden = !isCert;
    setChip('name', d.applicantName || null);
    document.querySelector('.chip[data-field="landmark"] .chip-label').textContent = isCert ? 'Address' : 'Landmark';
    document.querySelector('.chip[data-field="duration"]').hidden = isCert;
    setChip('ward', area ? area.en : null);
    setChip('landmark', d.landmark || null);
    setChip('duration', dur ? dur.en : null);
    setChip('phone', d.phone ? `${d.phone.slice(0, 5)} ${d.phone.slice(5)}` : null);
    document.querySelector('.chip[data-field="urgency"]').hidden = d.urgency !== 'high';

    const show = S.phase === 'confirm' || S.phase === 'change';
    $('summary-card').hidden = !show;
    $('confirm-actions').hidden = S.phase !== 'confirm';
    if (show && isCert) {
      fillDetails($('summary-details'), [
        ['Certificate', typeText],
        ['Name', d.applicantName],
        ['Address', d.landmark],
        ['Area', area && area.en],
        ['Phone', d.phone],
        ['Said', d.description],
      ]);
    } else if (show) {
      fillDetails($('summary-details'), [
        ['Problem', d.category && `${catLabel(d.category).ta} · ${catLabel(d.category).en}`],
        ['Area', area && area.en],
        ['Landmark', d.landmarkEn ? `${d.landmark} (${d.landmarkEn})` : d.landmark],
        ['Since', dur && dur.en],
        ['Urgency', d.urgency === 'high' ? 'High · அவசரம்' : 'Normal'],
        ['Phone', d.phone],
        ['Said', d.description],
      ]);
    }
  }

  const sentText = (t) => (t.sentAt
    ? `${t.sentViaLabel ? t.sentViaLabel.en : 'Sent'} · ${new Date(t.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
    : 'Not yet. Officials forward it and you will hear when they do.');

  function renderTicket(t, isUpdate = false) {
    $('ticket-card').hidden = false;
    $('ticket-card').classList.toggle('update-card', isUpdate);
    const isCert = t.recordType === 'certificate';
    $('ticket-label-ta').textContent = isUpdate
      ? (isCert ? 'உங்கள் விண்ணப்பத்தில் புதிய தகவல்' : 'உங்கள் புகாரில் புதிய தகவல்')
      : (isCert ? 'உங்கள் விண்ணப்ப எண்' : 'உங்கள் டிக்கெட்');
    $('ticket-label-en').textContent = isUpdate
      ? (isCert ? 'Update on your application' : 'Update on your complaint')
      : (isCert ? 'Your application number' : 'Your ticket');
    $('ticket-id').textContent = t.id;
    const area = areaText(t);
    const due = new Date(t.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    fillDetails($('ticket-details'), isCert ? [
      ['Status', `${t.statusLabel.ta} · ${t.statusLabel.en}`],
      ['Certificate', t.certificateLabel && `${t.certificateLabel.ta} · ${t.certificateLabel.en}`],
      ['Name', t.applicantNameEn && t.applicantNameEn !== t.applicantName ? `${t.applicantName} (${t.applicantNameEn})` : t.applicantName],
      ['Address', t.landmark],
      ['Office', t.department.en],
      ['Sent', t.sentAt && sentText(t)],
      ['Office ref. no.', t.officialRef],
      ['Area', area && area.en],
      ['ID check', `${t.kycLabel.en}${t.idRef ? ` (${t.idRef})` : ''}`],
      ['Expected by', due],
    ] : [
      ['Status', `${t.statusLabel.ta} · ${t.statusLabel.en}`],
      ['Problem', `${t.categoryLabel.ta} · ${t.categoryLabel.en}`],
      ['Department', t.department.en],
      ['Sent to', t.office && t.office.localBody ? t.office.name : null],
      ['Sent', sentText(t)],
      ['Dept. complaint no.', t.officialRef],
      ['Area', area && area.en],
      ['Landmark', t.landmark],
      ['Action due', due],
    ]);
    renderOffice(t);
    shownTicket = t;
    $('verify-actions').hidden = !(t.status === 'resolved' && !t.citizenVerdict);
    $('id-check').hidden = !isCert;
    if (!isCert) $('id-result').hidden = true;
  }

  // ------------------------------------------------------------ petition, department contacts, ID check

  /** Bring the ticket card (number, application button) into view; the log scrolls itself while speaking. */
  function showTicketCard() { $('ticket-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  let shownTicket = null;

  /** Printable petition link plus the department's email and portal (when known). */
  function renderOffice(t) {
    const box = $('ticket-links');
    box.replaceChildren();
    const link = (href, text, external) => {
      const a = document.createElement('a');
      a.href = href;
      a.className = 'btn small';
      a.textContent = text;
      if (external) { a.target = '_blank'; a.rel = 'noopener'; }
      return a;
    };
    const petition = `/petition.html?id=${encodeURIComponent(t.id)}&key=${encodeURIComponent(keyOf(t.id))}`;
    const doc = link(petition,
      t.recordType === 'certificate' ? 'விண்ணப்பத்தைப் பார் / அச்சிடு · View & print application' : 'மனுவைப் பார் / அச்சிடு · View & print petition', true);
    doc.className = 'btn doc-btn';
    box.append(doc);
    const o = t.office || {};
    const fb = o.fallback;
    if (o.email) box.append(link(`${petition}#email`, `Email ${o.shortName}`, true));
    else if (fb && fb.email) box.append(link(`${petition}#email`, 'Email CM Helpline', true));
    if (o.portalUrl) box.append(link(o.portalUrl, 'Official complaint portal', true));
    const note = document.createElement('p');
    note.className = 'caption office-note';
    note.textContent = [
      o.name || t.department.en,
      o.phone && `Helpline ${o.phone}`,
      o.email,
      !o.email && fb && `or ${fb.name}: ${fb.phone}, ${fb.email}`,
      o.verified ? `checked ${o.checkedOn}` : 'no published contact: print the petition and hand it in',
    ].filter(Boolean).join(' · ');
    box.append(note);
  }

  // Tesseract.js is loaded only when the citizen picks an ID photo, so the app starts without it.
  const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let tesseractLoading = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    tesseractLoading ||= new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = TESSERACT_URL;
      el.crossOrigin = 'anonymous';
      el.onload = resolve;
      el.onerror = () => { tesseractLoading = null; reject(new Error('could not load the ID reader (it needs internet)')); };
      document.head.append(el);
    });
    return tesseractLoading;
  }

  async function onIdPicked(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file || !shownTicket) return;
    const out = $('id-result');
    out.hidden = false;
    out.className = 'note';
    out.textContent = 'Reading the ID card on this device… (the first time takes about 20 seconds)';
    try {
      await loadTesseract();
      const worker = await window.Tesseract.createWorker('eng');
      const { data: { text } } = await worker.recognize(file);
      await worker.terminate();
      const res = await fetch(`/api/tickets/${encodeURIComponent(shownTicket.id)}/id-check`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...keyHeaders(shownTicket.id) }, body: JSON.stringify({ ocrText: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const { report, ticket } = data;
      const word = (v) => (v === null ? 'not checked (no address was spoken)' : v ? 'matches' : 'does not match');
      renderTicket(ticket);
      out.hidden = false;
      out.className = report.kycStatus === 'matched' ? 'note' : 'banner';
      out.textContent = `${ticket.kycLabel.en}. Name ${word(report.nameMatch)}; address ${word(report.addressMatch)}.`
        + `${report.idRef ? ` ID ${report.idRef}.` : ''} This is a quick check: the officer still verifies the original card.`;
    } catch (err) {
      out.className = 'banner';
      out.textContent = `ID check failed: ${err.message || err}. You can still take the card to the e-Sevai centre.`;
    }
  }

  function fillDetails(dl, rows) {
    dl.replaceChildren();
    for (const [label, value] of rows) {
      if (!value) continue;
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      dl.append(dt, dd);
    }
  }

  function addLog(who, content) {
    const li = document.createElement('li');
    li.className = `msg ${who}`;
    if (who === 'agent') {
      const ta = document.createElement('span');
      ta.lang = 'ta';
      ta.textContent = content.ta;
      const en = document.createElement('span');
      en.className = 'caption';
      en.lang = 'en';
      en.textContent = content.en;
      li.append(ta, en);
    } else {
      li.textContent = content;
    }
    const log = $('log');
    log.append(li);
    while (log.children.length > 14) log.firstElementChild.remove();
    li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  const MIC_TEXT = {
    idle: ['தொட்டுப் பேசுங்கள்', 'Tap to speak'],
    listening: ['கேட்டுக்கொண்டிருக்கிறேன்… முடிந்ததும் தொடுங்கள்', 'Listening… tap when done'],
    speaking: ['பேசிக்கொண்டிருக்கிறேன்… தவிர்க்கத் தொடுங்கள்', 'Speaking… tap to skip'],
    thinking: ['யோசிக்கிறேன்…', 'Thinking…'],
  };
  function setMic(state) {
    const btn = $('mic-btn');
    btn.className = `mic ${state === 'idle' ? '' : state}`.trim();
    btn.setAttribute('aria-label', MIC_TEXT[state][1]);
    const [ta, en] = $('voice-status').children;
    ta.textContent = MIC_TEXT[state][0];
    en.textContent = MIC_TEXT[state][1];
  }

  function showBanner(text) { $('banner').textContent = text; $('banner').hidden = false; }
  function hideBanner() { $('banner').hidden = true; }

  function restart() {
    stopLoop = true; // end any running conversation loop; the next mic tap clears it
    if (rec) rec.abort();
    stopAudio();
    S = fresh(S.greeted); save();
    $('log').replaceChildren();
    $('ticket-card').hidden = true;
    $('id-result').hidden = true;
    $('text-form').hidden = true;
    $('interim').textContent = '';
    hidePhoneForm();
    hideBanner();
    renderDraft();
  }

  // ------------------------------------------------------------ start-up

  async function init() {
    const savedLang = storeGet(LANG_KEY);
    if (savedLang) $('lang-select').value = savedLang;
    $('lang-select').addEventListener('change', () => storeSet(LANG_KEY, lang()));
    const savedSpeed = storeGet(SPEED_KEY);
    if (savedSpeed && [...$('speed-select').options].some((o) => o.value === savedSpeed)) $('speed-select').value = savedSpeed;
    $('speed-select').addEventListener('change', () => storeSet(SPEED_KEY, $('speed-select').value));
    $('mic-btn').addEventListener('click', onMic);
    $('restart-btn').addEventListener('click', restart);
    $('phone-form').addEventListener('submit', onPhoneTyped);
    $('text-form').addEventListener('submit', onTextTyped);
    $('sample-btn').addEventListener('click', onSample);
    $('yes-btn').addEventListener('click', () => { if (S.phase === 'confirm') takeOver(['aama'], 'ஆமா · Yes'); });
    // "Is it really fixed?" by tap, for a ticket an officer marked resolved.
    const verifyTap = (word, shown) => () => {
      if (!shownTicket || shownTicket.status !== 'resolved') return;
      pendingUpdate = null;
      S.phase = 'verify'; S.verifyId = shownTicket.id; S.fails = 0; save();
      $('verify-actions').hidden = true;
      takeOver([word], shown);
    };
    $('fixed-btn').addEventListener('click', verifyTap('aama', 'ஆமா, சரியாகிவிட்டது · Yes, fixed'));
    $('not-fixed-btn').addEventListener('click', verifyTap('illai', 'இல்லை, இன்னும் இல்லை · No, not fixed'));
    $('id-input').addEventListener('change', onIdPicked);
    $('no-btn').addEventListener('click', () => { if (S.phase === 'confirm') takeOver(['illai'], 'இல்லை · No'); });

    if (!SR) showBanner(BANNERS.unsupported);
    else if (!window.isSecureContext) showBanner(BANNERS.insecure);

    try {
      const [health, cat] = await Promise.all([
        fetch('/healthz').then((r) => r.json()),
        fetch('/api/catalog').then((r) => r.json()),
      ]);
      catalog = cat;
      serverMode = health.mode;
      const badge = $('mode-badge');
      badge.textContent = health.mode === 'ai' ? 'AI mode' : 'Rules mode';
      badge.title = health.mode === 'ai' ? 'Claude extracts the details; the rules take over if it fails' : 'Rule-based understanding, no API key needed';
      badge.classList.toggle('ai', health.mode === 'ai');
    } catch {
      $('mode-badge').textContent = 'Offline';
    }
    await loadClips();
    if (S.phase === 'idle' || S.phase === 'done') await checkForUpdate(); else refreshMyTickets();
    // Keep the list's status current while the page is open (an officer may update it).
    setInterval(() => { if (!document.hidden && !busy) refreshMyTickets(); }, 60000);
    if (S.phase !== 'idle' && S.phase !== 'done') {
      addLog('agent', { ta: 'தொடர மைக்கைத் தொடுங்கள்.', en: 'Tap the mic to continue where you left off.' });
    }
    renderDraft();
    syncTextForm();
  }

  init();
})();
