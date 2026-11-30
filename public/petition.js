'use strict';
// Printable petition (complaint) or application (certificate) for one ticket, in Tamil or English,
// with email and portal links. Everything the citizen said is inserted with textContent, never as HTML.

(() => {
  // How the place is named, by the kind of local body it is (from the official lists).
  const KIND_EN = { village_panchayat: 'Village Panchayat', town_panchayat: 'Town Panchayat', municipality: 'Municipality', corporation: 'Corporation' };
  const KIND_TA = { village_panchayat: 'ஊராட்சி', town_panchayat: 'பேரூராட்சி', municipality: 'நகராட்சி', corporation: 'மாநகராட்சி' };
  const $ = (id) => document.getElementById(id);
  const LANG_KEY = 'uk_petition_lang';
  const fmtDate = (t, lang) => new Date(t).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: '2-digit', month: 'long', year: 'numeric' });

  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== ''));
    return node;
  };
  const strong = (text) => el('strong', { textContent: text });
  const br = () => el('br');

  // Documents usually asked for at e-Sevai / taluk office (shown as a checklist, not a rule).
  const DOCS = {
    community: { ta: ['ஆதார் அட்டை', 'குடும்ப அட்டை (ரேஷன் கார்டு)', 'பெற்றோரின் சாதிச் சான்றிதழ் அல்லது பள்ளி மாற்றுச் சான்றிதழ்', 'புகைப்படம்'], en: ['Aadhaar card', 'Ration card', "Parent's community certificate or school transfer certificate", 'Photograph'] },
    nativity: { ta: ['ஆதார் அட்டை', 'குடும்ப அட்டை (ரேஷன் கார்டு)', 'இருப்பிடச் சான்று (மின் கட்டண ரசீது / வீட்டு வரி ரசீது)', 'புகைப்படம்'], en: ['Aadhaar card', 'Ration card', 'Proof of residence (electricity bill / property tax receipt)', 'Photograph'] },
    income: { ta: ['ஆதார் அட்டை', 'குடும்ப அட்டை (ரேஷன் கார்டு)', 'வருமானச் சான்று (சம்பளச் சான்று / சுய அறிவிப்பு)', 'புகைப்படம்'], en: ['Aadhaar card', 'Ration card', 'Proof of income (salary slip / self-declaration)', 'Photograph'] },
    birth: { ta: ['மருத்துவமனை பிறப்புச் சான்று', 'பெற்றோரின் ஆதார் அட்டை', 'முகவரிச் சான்று'], en: ['Hospital birth record', "Parents' Aadhaar cards", 'Proof of address'] },
  };

  const L = {
    ta: {
      certTitle: 'சான்றிதழ் கோரும் விண்ணப்பம்', complaintTitle: 'பொதுமக்கள் குறைதீர் மனு',
      recorded: 'உங்கள் குரல் வழியாகக் குரலில் பதிவு செய்யப்பட்டது · குறிப்பு எண் ',
      date: 'நாள்: ', from: 'அனுப்புநர்:', to: 'பெறுநர்:', subject: 'பொருள்: ', salutation: 'ஐயா / அம்மா,',
      area: (t) => (t.ward ? `வார்டு ${t.ward}` : t.panchayat ? `${t.panchayat} ${KIND_TA[t.placeKind] || 'பஞ்சாயத்து'}` : ''),
      certSubject: (t, cert) => `${cert} வழங்கக் கோரி விண்ணப்பம் — ${t.applicantName} (குறிப்பு எண் ${t.id})`,
      certBody: (t, cert, addr) => [`${addr ? `${addr} என்ற முகவரியில் வசிக்கும் ` : ''}`, strong(t.applicantName), ' ஆகிய நான், எனக்கு ', strong(cert),
        ' வழங்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன். தேவையான அசல் ஆவணங்களை இ-சேவை மையத்திலோ வட்டாட்சியர் அலுவலகத்திலோ சமர்ப்பிக்கிறேன்.'],
      complaintSubject: (t, area, place) => `${area}${place ? `, ${place}` : ''} — ${t.categoryLabel.ta} பிரச்சனை குறித்த புகார் (டிக்கெட் ${t.id})`,
      complaintBody: (t, area, place) => [`${area}${place ? `, ${place} பகுதியில் ` : ' பகுதியில் '}`, strong(`${t.categoryLabel.ta} பிரச்சனை`),
        t.durationDays ? ` சுமார் ${t.durationDays} நாட்களாகத் தீர்க்கப்படாமல் உள்ளது.` : ' தீர்க்கப்படாமல் உள்ளது.',
        ' இதனால் அப்பகுதி மக்கள் மிகுந்த சிரமத்துக்கு ஆளாகின்றனர். விரைவில் உரிய நடவடிக்கை எடுக்குமாறு பணிவுடன் கேட்டுக்கொள்கிறேன்.'],
      rows: {
        ref: 'குறிப்பு எண்', status: 'நிலை', cert: 'சான்றிதழ்', name: 'விண்ணப்பதாரர்', nameEn: 'பெயர் (ஆங்கிலத்தில்)', address: 'முகவரி',
        area: 'வார்டு / பஞ்சாயத்து', mobile: 'மொபைல்', id: 'அடையாள அட்டை சரிபார்ப்பு', ticket: 'டிக்கெட் எண்', problem: 'பிரச்சனை',
        urgency: 'அவசரம்', landmark: 'அடையாளம்', due: 'நடவடிக்கைக்கான கடைசி நாள்', urgent: 'அவசரம்', normal: 'சாதாரணம்',
      },
      statement: 'குடிமகன் சொன்னது:', docs: 'இணைக்க / கொண்டு செல்ல வேண்டிய ஆவணங்கள்:',
      timeline: (days, isCert) => `இந்த ${isCert ? 'விண்ணப்பத்தை' : 'மனுவை'} ${days} நாட்களுக்குள் பரிசீலிக்குமாறு கேட்டுக்கொள்கிறேன்.`,
      thanks: 'நன்றி.', yours: 'இப்படிக்கு,', sign: 'கையொப்பம் / கைரேகை', seal: 'அலுவலர் முத்திரை மற்றும் தேதி',
      history: 'வழிமாற்ற வரலாறு: ',
    },
    en: {
      certTitle: 'Application for Certificate', complaintTitle: 'Public Grievance Petition',
      recorded: 'Recorded by voice through Ungal Kural · Reference ',
      date: 'Date: ', from: 'From:', to: 'To:', subject: 'Subject: ', salutation: 'Respected Sir / Madam,',
      area: (t) => (t.ward ? `Ward ${t.ward}` : t.panchayat ? `${t.panchayat} ${KIND_EN[t.placeKind] || 'Panchayat'}${t.district ? `, ${t.district} district` : ''}` : ''),
      certSubject: (t, cert) => `Application for ${cert}: ${t.applicantNameEn || t.applicantName} (Ref: ${t.id})`,
      certBody: (t, cert, addr) => ['I, ', strong(t.applicantNameEn || t.applicantName), addr ? `, residing at ${addr},` : '',
        ' request you to kindly issue me a ', strong(cert), '. I will produce the original documents at the e-Sevai centre or the taluk office as required.'],
      complaintSubject: (t, area, place) => `Grievance regarding ${t.categoryLabel.en.toLowerCase()}${place ? ` near ${place}` : ''}, ${area} (Ticket ${t.id})`,
      complaintBody: (t, area, place) => ['The ', strong(`${t.categoryLabel.en.toLowerCase()} problem`), ` in ${area}${place ? `, near ${place},` : ''} has remained unresolved`,
        t.durationDays ? ` for about ${t.durationDays} day${t.durationDays === 1 ? '' : 's'}.` : '.',
        ' Residents are facing serious difficulty. I request you to kindly take action at the earliest.'],
      rows: {
        ref: 'Reference', status: 'Status', cert: 'Certificate', name: 'Applicant', nameEn: 'Name in English', address: 'Address',
        area: 'Ward / Panchayat', mobile: 'Mobile', id: 'ID check', ticket: 'Ticket', problem: 'Problem',
        urgency: 'Urgency', landmark: 'Landmark', due: 'Action due by', urgent: 'Urgent', normal: 'Normal',
      },
      statement: 'Statement as spoken by the citizen:', docs: 'Documents to attach / bring:',
      timeline: (days, isCert) => `Kindly ${isCert ? 'process this application' : 'take action on this grievance'} within ${days} day${days === 1 ? '' : 's'}.`,
      thanks: 'Thank you.', yours: 'Yours faithfully,', sign: 'Signature / Thumb impression', seal: "Officer's seal and date",
      history: 'Routing history: ',
    },
  };

  function letterFor(t, dept, lang) {
    const T = L[lang];
    const isCert = t.recordType === 'certificate';
    const area = T.area(t) || (isCert ? '' : '—');
    const cert = t.certificateLabel ? t.certificateLabel[lang] : '';
    const addr = isCert ? [lang === 'en' && t.addressEn ? t.addressEn : t.landmark, T.area(t)].filter(Boolean).join(', ') : '';
    const place = isCert ? '' : (lang === 'en' && t.landmarkEn ? `${t.landmark} (${t.landmarkEn})` : t.landmark || '');
    const officer = lang === 'ta' ? dept.officerTitleTa || dept.officerTitle : dept.officerTitle;
    const office = lang === 'ta' ? dept.nameTa || dept.name : dept.name;
    const days = Math.max(1, Math.round((t.deadline - t.createdAt) / 86400000));
    const R = T.rows;

    const rows = isCert ? [
      [R.ref, t.id, R.status, t.statusLabel[lang]],
      [R.cert, cert, R.mobile, t.phone],
      [R.name, t.applicantName, R.nameEn, t.applicantNameEn || '—'],
      [R.address, addr || '—', R.id, `${t.kycLabel[lang]}${t.idRef ? ` (${t.idRef})` : ''}`],
    ] : [
      [R.ticket, t.id, R.status, t.statusLabel[lang]],
      [R.problem, t.categoryLabel[lang], R.urgency, t.urgency === 'high' ? R.urgent : R.normal],
      [R.area, area, R.landmark, place || '—'],
      [R.mobile, t.phone, R.due, fmtDate(t.deadline, lang)],
    ];
    const table = el('table', { className: 'meta-table' }, rows.map((r) => el('tr', {}, [
      el('th', { scope: 'row', textContent: r[0] }), el('td', { textContent: r[1] }),
      el('th', { scope: 'row', textContent: r[2] }), el('td', { textContent: r[3] }),
    ])));

    const fromName = isCert ? (lang === 'en' ? t.applicantNameEn || t.applicantName : t.applicantName) : null;
    const subject = isCert ? T.certSubject(t, cert) : T.complaintSubject(t, area, place);
    const parts = [
      el('header', { className: 'letter-head' }, [
        el('h1', { textContent: isCert ? T.certTitle : T.complaintTitle }),
        el('p', {}, [T.recorded, strong(t.id)]),
      ]),
      el('p', {}, [strong(T.date), fmtDate(t.createdAt, lang)]),
      isCert ? el('p', {}, [strong(T.from), br(), fromName, br(), addr || null, addr ? br() : null, `${R.mobile}: ${t.phone}`]) : null,
      el('p', {}, [strong(T.to), br(), `${officer},`, br(), `${office}${area && !isCert ? `, ${area}` : ''}.`]),
      el('p', {}, [strong(T.subject), subject]),
      el('p', { textContent: T.salutation }),
      el('p', {}, isCert ? T.certBody(t, cert, addr) : T.complaintBody(t, area, place)),
      table,
      el('p', {}, [strong(T.statement), br(), el('q', { lang: t.language === 'en' ? 'en' : 'ta', textContent: t.description || '—' })]),
      isCert && DOCS[t.certificateType] ? el('div', {}, [strong(T.docs), el('ul', {}, DOCS[t.certificateType][lang].map((d) => el('li', { textContent: d })))]) : null,
      el('p', { textContent: `${T.timeline(days, isCert)} ${T.thanks}` }),
      t.redirectNote ? el('p', { className: 'caption', textContent: `${T.history}${t.redirectNote}` }) : null,
      el('div', { className: 'signatures' }, [
        el('div', {}, [T.yours, br(), br(), '______________________', br(), T.sign, br(), fromName || `${R.mobile}: ${t.phone}`]),
        el('div', {}, [br(), br(), '______________________', br(), T.seal, br(), `(${dept.shortName})`]),
      ]),
    ].filter(Boolean);
    return { parts, subject };
  }

  function emailBody(t, dept) {
    const isCert = t.recordType === 'certificate';
    const area = L.en.area(t);
    return [
      `To: ${dept.officerTitle},`,
      dept.name,
      '',
      `Reference: ${t.id}`,
      ...(isCert
        ? [`Applicant: ${t.applicantNameEn || t.applicantName}${t.applicantNameEn && t.applicantNameEn !== t.applicantName ? ` (${t.applicantName})` : ''}`,
          `Certificate: ${(t.certificateLabel && t.certificateLabel.en) || ''}`,
          `Address: ${[t.addressEn || t.landmark, area].filter(Boolean).join(', ')}${t.addressEn && t.addressEn !== t.landmark ? ` (${t.landmark})` : ''}`,
          `ID check: ${t.kycLabel.en}${t.idRef ? ` (${t.idRef})` : ''}`]
        : [`Problem: ${t.categoryLabel.en}`, `Ward / Panchayat: ${area}`, `Landmark: ${t.landmark || ''}`]),
      `Mobile: ${t.phone}`,
      '',
      'Details as spoken:',
      `"${t.description || ''}"`,
      '',
      '(The PDF saved from Ungal Kural is attached.)',
    ].join('\n');
  }

  let data = null;
  let lang = 'ta';

  function render() {
    const { ticket: t, dept } = data;
    const { parts } = letterFor(t, dept, lang);
    const box = $('letter');
    box.lang = lang;
    box.replaceChildren(...parts);
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    const isCert = t.recordType === 'certificate';
    document.title = `${isCert ? 'Application' : 'Petition'} ${t.id}`;
    $('print-btn').textContent = 'அச்சிடு / PDF ஆகச் சேமி · Print / Save as PDF';

    // Name spelled from speech: ask the citizen to check it before submitting.
    const note = $('spelling-note');
    note.hidden = !(isCert && t.applicantNameEn && t.applicantNameEn !== t.applicantName);
    note.textContent = `பெயரின் ஆங்கில எழுத்துக்கூட்டல் "${t.applicantNameEn}" கேட்டதை வைத்து எழுதப்பட்டது; சமர்ப்பிக்கும் முன் சரிபார்க்கவும். · The English spelling "${t.applicantNameEn}" was made from speech; check it before submitting.`;

    // The department's own email; else the CM Helpline (Mudhalvarin Mugavari), which takes grievances for any department.
    const to = dept.email || (dept.fallback && dept.fallback.email);
    if (to) {
      const mail = $('email-link');
      mail.href = `mailto:${to}?subject=${encodeURIComponent(letterFor(t, dept, 'en').subject)}&body=${encodeURIComponent(emailBody(t, dept))}`;
      mail.textContent = dept.email ? `Send by email to ${to}` : `Send to ${dept.fallback.name} (${to})`;
      mail.hidden = false;
      $('email-help').hidden = false;
    }
  }

  async function init() {
    $('print-btn').addEventListener('click', () => window.print());
    for (const b of document.querySelectorAll('[data-lang]')) {
      b.addEventListener('click', () => {
        lang = b.dataset.lang;
        try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
        if (data) render();
      });
    }
    const id = new URLSearchParams(location.search).get('id');
    const box = $('letter');
    if (!id) { box.textContent = 'No ticket number given. Open this page from the citizen screen or the dashboard.'; return; }
    // Read the key, then drop it from the address bar (so it is not in history or screenshots).
    const key = new URLSearchParams(location.search).get('key') || '';
    if (key) history.replaceState(null, '', `${location.pathname}?id=${encodeURIComponent(id)}${location.hash}`);
    try {
      // The citizen's link carries the ticket key; an officer's browser has a session instead.
      const res = await fetch(`/api/tickets/${encodeURIComponent(id)}`, { headers: key ? { 'X-Ticket-Key': key } : {}, credentials: 'same-origin' });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    } catch (err) {
      data = null;
      box.textContent = `Could not load ticket ${id}: ${err.message}`;
      return;
    }
    let saved = null;
    try { saved = localStorage.getItem(LANG_KEY); } catch { /* ignore */ }
    lang = saved === 'en' || saved === 'ta' ? saved : data.ticket.language === 'en' ? 'en' : 'ta';
    render();
    if (location.hash === '#email' && !$('email-link').hidden) $('email-link').focus();

    const { dept } = data;
    const portal = dept.portalUrl || (dept.fallback && dept.fallback.portalUrl);
    if (portal) {
      $('portal-link').href = portal;
      $('portal-link').textContent = dept.portalUrl ? 'Open official complaint portal' : `Open ${dept.fallback.name} portal`;
      $('portal-link').hidden = false;
    }
    // How to reach the department, where the contacts came from, and what they cover.
    const info = $('contact-info');
    const lines = [];
    if (dept.phone) lines.push(`Helpline: ${dept.phone}.`);
    if (!dept.email && dept.fallback) {
      lines.push(`${dept.name} publishes no complaint email. You can also file with ${dept.fallback.name}: call ${dept.fallback.phone} or email ${dept.fallback.email}.`);
    }
    if (dept.helpdeskEmail) lines.push(`Portal problems: ${dept.helpdeskEmail}.`);
    if (dept.coverage) lines.push(dept.coverage);
    if (dept.escalateTo) lines.push(`No action by the due date? Escalate to the ${dept.escalateTo.name}: ${dept.escalateTo.email}.`);
    lines.push(dept.verified
      ? `Contacts checked on ${dept.checkedOn} on the department's official website (${dept.source}).`
      : `${dept.name} publishes no contact online that we could check. Print this and hand it in at the office.`);
    info.textContent = lines.join(' ');
    info.hidden = false;
  }

  init();
})();
