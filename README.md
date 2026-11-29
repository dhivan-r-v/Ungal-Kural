# Ungal Kural — உங்கள் குரல் ("Your Voice")

File and follow civic complaints by voice, in Tamil, Tanglish or English.

A citizen taps one button and describes the problem the way they would tell a neighbour, for example
*"எங்க தெருவுல மூணு வாரமா தண்ணி வரல, கோவில் பின்னாடி, வார்டு 12"*. Ungal Kural:

1. picks out the problem, ward or panchayat, landmark, how long it has been going on and the mobile number,
2. asks only for what is missing, one question at a time, and takes spoken corrections of earlier answers ("உண்ணாமலை கடை, அது ஒரு வார்த்தை" joins a place name the recogniser split),
3. reads the complaint back and files it after a spoken "ஆமா" / "file pannu" / "yes",
4. speaks the ticket number twice, digit by digit (for example **UKL-4821**), and remembers it so the citizen doesn't have to,
5. answers *"என் புகார் என்ன ஆச்சு?"* ("what happened to my complaint?") with a spoken status,
6. escalates a ticket to a senior officer when its deadline passes, and tells the citizen the next time they open the app,
7. when an officer marks the ticket resolved, asks the citizen *"உண்மையிலேயே சரியாகிவிட்டதா?"* ("is it really fixed?").
   Only the citizen's "yes" closes it; "no" reopens it and escalates it one level.

**Honest about delivery.** A new ticket is *registered with Ungal Kural*, not yet with the department, and the app says so.
Officials forward it through a channel the department already accepts (email, helpline, official portal or in person),
record how on the dashboard, and add the department's own complaint number. The citizen then hears
"sent to TNPDCL by helpline call, their complaint number is …". Ungal Kural does not log in to government websites or
fill their forms automatically: those portals use OTPs and CAPTCHAs, have no public APIs, and filing for someone without
an agreement with the department isn't appropriate. A direct connection needs a partnership with the department.

It also takes **certificate applications** by voice (community, nativity, income, birth): *"எனக்கு
வருமானச் சான்றிதழ் வேண்டும், என் பெயர் முருகன்"*. It asks for the name (spelled-out letters such as "R A J" become *Raj*; the name can also be typed), the full address and the mobile number,
registers the application with Revenue / e-Sevai (birth certificates go to the local body registrar),
and offers an optional **ID check**: the citizen photographs their Aadhaar or voter ID, the text is read
in the browser, and the server compares it with the spoken name and address. Names are compared by
sound, so a name spoken in Tamil matches the English spelling on the card. Only a masked ID number is
stored. This is a quick check to help the officer, not KYC.

Every ticket has a **printable petition or application** (`/petition.html?id=UKL-1234`), in Tamil or English. It is laid out as a formal
letter to the right officer (applications include the English spelling of the name and address, made from speech for the citizen to check, and a list of documents to bring), with **Print / Save as PDF**, a pre-filled **email** to the department
and a link to its **portal**.

Officials get a dashboard at `/dashboard.html`. It lists tickets by area, problem and status, shows which open tickets
have not been sent to the department yet, has an **accountability panel** (per department: marked fixed, confirmed by
citizens, "not fixed" answers, waiting for the citizen, and the confirmed rate), raises
an alert when five or more open complaints about the same problem come from one area, and has a
demo clock ("Skip 7 days") so you can see escalation happen. Officials can **move a ticket to the right
department** or **fix its ward**. The ticket becomes "Redirected", gets a new deadline, keeps a routing
history, and the citizen hears about it the next time they open the app.

It works with **no API keys**. A rule-based extractor written for Tamil, Tanglish and English handles
everything. An optional AI mode (Claude) can be switched on with one environment variable.

Built for the Scaler × Wispr Flow hackathon "India Runs on Voice" (civic services track), and built by voice with Wispr Flow.

---

## Quick start (3 steps)

You only need **Docker Desktop** (or Docker Engine with Compose). No `.env` file and no keys.

1. **Get the code**
   ```bash
   git clone https://github.com/dhivan-r-v/Ungal-Kural.git
   cd Ungal-Kural
   ```
2. **Start it**
   ```bash
   docker compose up --build
   ```
3. **Open** <http://localhost:3000> in Chrome or Edge, allow the microphone, and tap the mic.
   The officials' dashboard is at <http://localhost:3000/dashboard.html>.

No microphone? Tap **"Try a sample complaint"**. It plays a Tamil Ward 12 water complaint
and sends the same words through the voice pipeline, and that 5th Ward 12 complaint makes the cluster alert appear on the dashboard.

To stop it: `Ctrl+C`, then `docker compose down`.

Running without Docker (Node 22.13 or newer): `npm install`, then `npm start`.

---

## Browser requirements

| Need | Why |
|---|---|
| **Chrome or Edge** (desktop or Android) | Speech recognition uses the browser's Web Speech API. Firefox doesn't support it, and Safari is unreliable. |
| **Open it on `localhost`** (or HTTPS) | Browsers only allow the microphone on secure origins. `http://localhost:3000` counts as secure; `http://192.168.x.x:3000` does not. |
| **Internet connection** | Chrome and Edge send the audio to Google/Microsoft speech servers. The app itself runs locally. |
| Microphone permission | Allow it when the browser asks. |
| A Tamil voice (optional) | **Edge** has natural Tamil voices built in. Chrome on Windows usually has none, so Ungal Kural speaks in English and shows the Tamil text on screen. You can also drop your own recordings into `public/audio/` (see `public/audio/README.md`); they are used first. |

---

## How it works

```
Browser (citizen.js)                         Server (Node 22 + Express + node:sqlite)
──────────────────────                       ─────────────────────────────────────────
mic → Web Speech API (ta-IN / en-IN, 3 guesses)
        │  text alternatives
        ▼
POST /api/parse  ───────────────────────────►  extract.js: Tamil script → Latin → phonetic keys,
                                               word lists for 7 categories, ward / panchayat,
                                               landmark, duration, urgency, spoken phone digits
                                               (+ optional llm.js: Claude, 4 s timeout, falls back to rules)
        ◄─────────────────────────────────────  draft + missing fields
speak next question (recorded clip → browser Tamil voice → English)
        …
POST /api/confirm ──────────────────────────►  tickets.js: department + deadline, UKL-#### id, SQLite
```

* **Half-duplex.** The app never listens while it is speaking, so it doesn't hear itself.
* **Place names.** Chrome's recogniser has no custom vocabulary, so a village it doesn't know becomes the
  nearest common word ("அருமனை" is heard as "அரண்மனை", palace). Ungal Kural compares every heard place name, from all three
  recognition guesses, by sound with a list of known places (`server/places.csv`) and uses the closest one when it is close
  enough. Unknown places are kept as heard. The name is read back ("அருமனை பஞ்சாயத்து என்று எழுதினேன்"), and the citizen can say
  "தப்பு, …" or type it. `places.csv` holds **12,843 places**, every local body in Tamil Nadu (all downloaded 29 Nov 2026):
  * **All 12,338 village panchayats** (37 districts), in Tamil and English, from the Rural Development and Panchayat Raj
    Department's LGD village list (<https://www.tnrd.tn.gov.in/databases.html>, "Village Panchayat LGD codes"; the English
    and Tamil Excel files merged by LGD code).
  * **All 479 town panchayats**, from the Directorate of Town Panchayats list
    (<https://www.tn.gov.in/dtp/townpanchayats.pdf>, English names and districts). The PDF has no Tamil, so the Tamil
    spelling comes from Tamil Wikipedia's district-wise list ("தமிழ்நாட்டின் பேரூராட்சிகள்"), paired by sound within each
    district: 464 paired, 15 kept in English only (the matcher compares sounds, so Tamil speech still matches them).
  * **All 146 municipalities and 25 corporations**: the 170 on the Commissionerate of Municipal Administration's list
    (<https://www.tnurbantree.tn.gov.in/list-of-municipality-websites-ulb-locator/>, English names only), plus Greater
    Chennai Corporation, which is not under that department. Tamil names and districts come from Tamil Wikipedia
    ("தமிழ்நாட்டின் நகராட்சிகள்", "தமிழ்நாட்டின் மாநகராட்சிகள்"), paired by sound; 4 municipalities missing from Wikipedia
    (Madukkarai, Poonamallee, Thirunindravur, Thiruverkadu) have their Tamil name and district entered by hand.
    Eleven that were already on the list under the same sound and district (e.g. a village of the same name) were skipped.
  * A short hand-made list of Kanniyakumari towns.

  "நகராட்சி" (municipality), "மாநகராட்சி" (corporation) and their English words end a place name, as "பஞ்சாயத்து" does.
  When a name is in several districts, the place named after its district wins ("Madurai corporation" → Madurai,
  Madurai district, not a village called Madurai elsewhere).

  Add more with `node scripts/import-places.js <file.csv>` and rebuild. The importer finds the Tamil name, English name
  and district by their column headings, and skips a place that sounds the same as one already listed in that district.
  A village name that exists in several districts is matched without claiming a district, and a name of several words
  is only replaced by a place that sounds like all of it. Matching takes about 0.2 s per turn.
* **Phone numbers** can be said in Tamil, Tanglish or English ("ninety eight", "தொண்ணூத்தி எட்டு", "double five"), split across several turns, or typed on a keypad that appears after two misses.
* **Categories and deadlines** (Tamil Nadu): water 3 days, drainage 3, streetlight/electricity 2, garbage 2, roads 7, pension 7, other 7. Urgent complaints get half the time. A missed deadline escalates the ticket one level and adds 3 days.
* **AI mode (optional).** Copy `.env.example` to `.env` and set `LLM_API_KEY`. The badge changes from "Rules mode" to "AI mode". On any error, timeout or refusal, the app quietly falls back to the rules.

---

## Tests

```bash
npm test
```

**Score: 142 / 142 tests passing**
* 70 extractor tests: Tamil, Tanglish and English complaints; place names split in two by the recogniser and fixed by voice ("அது ஒரு வார்த்தை"); 9 ways of saying a phone number;
  numbers split across turns; wrong-start and too-long numbers; Tamil numerals; 18 ways of saying yes
  ("ஆமா", "file pannu", "sari file pannu", "எஸ்"…) and 12 ways of saying no.
* 9 AI-mode tests with a fake network: success, HTTP error, refusal, truncated reply, network failure,
  timeout, no key, AI fields overriding the rules, and a correction of an earlier answer.
* 33 certificate, name and ID-check tests (including a real user session: a spelled-out name, the address step and "ரிஜிஸ்டர்" as yes): requests in Tamil, Tanglish and English; ordinary complaints
  ("1st street", "pension") never mistaken for certificates; names; Tamil-script names and villages
  matched to English ID cards; Aadhaar and voter ID masking.
* 8 place-name tests: a misheard village ("அரண்மனை" for அருமனை) matched by sound, the best of three guesses, unknown places
  kept as heard, typed names never swapped, and "தப்பு, அருமனை" as a correction.
* 8 lifecycle tests: registered is not sent, marking sent with the department's number, officials can't close
  tickets themselves, the citizen confirming or reopening a fix, and the accountability numbers.
* 10 ticket tests on an in-memory database: certificates kept out of cluster alerts, redirects (new
  department, fixed ward, audit history, escalation still works), and the redirect rules.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **The mic button does nothing / "microphone blocked"** | Click the lock or camera icon in the address bar → allow Microphone → reload. Check that you opened `localhost`, not an IP address. |
| **"Speech recognition needs an internet connection"** | Chrome/Edge speech runs online. Check your connection, or use **Try a sample complaint**. |
| **It speaks English, not Tamil** | Your browser has no Tamil voice. Use **Edge**, install a Tamil voice in Windows (Settings → Time & language → Speech → Add voices → Tamil), then restart the browser, or record clips into `public/audio/`. |
| **It keeps asking for the phone number** | Say all 10 digits in one go, then pause. After two misses a keypad appears; type the number there. |
| **It didn't understand "yes"** | Say "ஆமா", "சரி", "file pannu" or "yes", or tap the green **Yes, file it** button. |
| **Firefox / Safari: no mic button works** | Those browsers don't support the Web Speech API. Use Chrome or Edge. |
| **`docker: command not found` / cannot connect to the Docker daemon** | Start Docker Desktop and wait until it says "Engine running". |
| **Port 3000 is already in use** | Stop the other app, or change the left side of `ports` in `docker-compose.yml` (for example `"3100:3000"`) and open `http://localhost:3100`. |
| **ID check: "could not load the ID reader"** | The OCR library (Tesseract.js) loads from a CDN the first time you use it, so it needs internet. The rest of the app does not depend on it. |
| **The petition offers the CM Helpline instead of the department's email** | TNPDCL and Greater Chennai Corporation publish no complaint email, only a helpline and an online complaint portal, which the petition page shows. For departments with no email of their own, the petition can go to Mudhalvarin Mugavari (CM Helpline, 1100, cmcell@tn.gov.in), which takes grievances for every department. The contacts in `server/departments.js` were checked on the departments' official websites on 29 Nov 2026 (each office records its source). Check them again before a real pilot. |
| **I want a clean demo again** | Dashboard → **Reset demo**. It restores the sample tickets and sets the demo clock back to today. |

---

## Project layout

```
server/   index.js (API routes) · extract.js (rule-based extractor) · llm.js (optional AI mode)
          places.js + places.csv (known place names, matched by sound)
          tickets.js · catalog.js (categories, certificates, deadlines) · departments.js (officers,
          emails, portals) · idcheck.js (ID card vs spoken details) · clock.js (demo clock) · db.js
public/   index.html + citizen.js (voice screen) · dashboard.html + dashboard.js
          petition.html + petition.js (printable petition) · style.css
          audio/ (optional recorded Tamil clips, see audio/README.md)
scripts/  import-places.js (add an official list of panchayats to places.csv)
test/     extract.test.js · llm.test.js · certificate.test.js · places.test.js · tickets.test.js · lifecycle.test.js
```

Data is stored in SQLite at `data/ungal-kural.db` inside the container. It is created on first start,
seeded with sample tickets, and never committed.
