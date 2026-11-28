# Ungal Kural — உங்கள் குரல் ("Your Voice")

File and follow civic complaints by voice, in Tamil, Tanglish or English.

A citizen taps one button and describes the problem the way they would tell a neighbour, for example
*"எங்க தெருவுல மூணு வாரமா தண்ணி வரல, கோவில் பின்னாடி, வார்டு 12"*. Ungal Kural:

1. picks out the problem, ward or panchayat, landmark, how long it has been going on and the mobile number,
2. asks only for what is missing, one question at a time,
3. reads the complaint back and files it after a spoken "ஆமா" / "file pannu" / "yes",
4. speaks the ticket number twice, digit by digit (for example **UKL-4821**), and remembers it so the citizen doesn't have to,
5. answers *"என் புகார் என்ன ஆச்சு?"* ("what happened to my complaint?") with a spoken status,
6. escalates a ticket to a senior officer when its deadline passes, and tells the citizen the next time they open the app.

Officials get a dashboard at `/dashboard.html`. It lists tickets by area, problem and status, raises
an alert when five or more open complaints about the same problem come from one area, and has a
demo clock ("Skip 7 days") so you can see escalation happen.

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
* **Phone numbers** can be said in Tamil, Tanglish or English ("ninety eight", "தொண்ணூத்தி எட்டு", "double five"), split across several turns, or typed on a keypad that appears after two misses.
* **Categories and deadlines** (Tamil Nadu): water 3 days, drainage 3, streetlight/electricity 2, garbage 2, roads 7, pension 7, other 7. Urgent complaints get half the time. A missed deadline escalates the ticket one level and adds 3 days.
* **AI mode (optional).** Copy `.env.example` to `.env` and set `LLM_API_KEY`. The badge changes from "Rules mode" to "AI mode". On any error, timeout or refusal, the app quietly falls back to the rules.

---

## Tests

```bash
npm test
```

**Starter score: 75 / 75 tests passing**
* 67 extractor tests: Tamil, Tanglish and English complaints; 9 ways of saying a phone number;
  numbers split across turns; wrong-start and too-long numbers; Tamil numerals; 18 ways of saying yes
  ("ஆமா", "file pannu", "sari file pannu", "எஸ்"…) and 12 ways of saying no.
* 8 AI-mode tests with a fake network: success, HTTP error, refusal, truncated reply, network failure,
  timeout, no key, and AI fields overriding the rules.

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
| **I want a clean demo again** | Dashboard → **Reset demo**. It restores the sample tickets and sets the demo clock back to today. |

---

## Project layout

```
server/   index.js (API routes) · extract.js (rule-based extractor) · llm.js (optional AI mode)
          tickets.js · catalog.js (categories, departments, deadlines) · clock.js (demo clock) · db.js
public/   index.html + citizen.js (voice screen) · dashboard.html + dashboard.js · style.css
          audio/ (optional recorded Tamil clips, see audio/README.md)
test/     extract.test.js · llm.test.js
```

Data is stored in SQLite at `data/ungal-kural.db` inside the container. It is created on first start,
seeded with sample tickets, and never committed.
