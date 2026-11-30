# Ungal Kural — Pitch Deck (text)

> Round 2 submission, Scaler × Wispr Flow "India Runs on Voice", Civic services track.
> Repo: https://github.com/dhivan-r-v/Ungal-Kural
> Demo video: https://youtu.be/zIy0kpVXnTY

---

## Slide 1 — Title

**Ungal Kural (உங்கள் குரல், "Your Voice")**
File and follow civic complaints by voice, in Tamil.

A citizen speaks the problem in Tamil, Tanglish or English, the way they would tell a neighbour.
Ungal Kural routes it to the right department, speaks the ticket number back, gives spoken status
updates, escalates when the deadline is missed, and asks the citizen whether a "resolved" problem
is really fixed. No forms, no typing, no agent fees.

---

## Slide 2 — The problem

A family in a Tamil Nadu village has had no drinking water for three weeks. To complain today they must:

- **Find the right department.** Water could be the local body, TWAD Board or Metro Water. Streetlights belong to the electricity board. Pensions belong to Revenue. Most people don't know which.
- **Fill a form they can't read or type.** Portals and apps are in English or formal Tamil and need typing, so people pay an agent or an internet café to file for them.
- **Visit the office again and again.** Each visit costs a daily-wage worker roughly **₹1,000–1,500** in lost wages and travel (estimate).
- **Lose the ticket number.** It is a long number on a slip of paper or an SMS. Without it, there is no follow-up.
- **Get no updates, and see it closed without a fix.** Complaints are marked "resolved" while the tap is still dry. There is no easy way to say "it's not fixed" or to escalate.

Officials have the opposite problem. They receive vague, duplicate complaints one by one, and can't
see that 30 complaints from one ward are really one broken pipeline.

---

## Slide 3 — The solution: how Ungal Kural works

One button. The whole flow is spoken.

1. **Speak.** The citizen taps the mic and says, for example: *"எங்க தெருவுல மூணு வாரமா தண்ணி வரல, கோவில் பின்னாடி, வார்டு 12."* ("No water on our street for three weeks, behind the temple, ward 12.")
2. **Understand.** Ungal Kural picks out the problem (water), the area (Ward 12), the landmark (behind the temple), how long (21 days), urgency, and the mobile number. Fields fill on screen as chips.
3. **Ask only what is missing.** One short question at a time: "What is your 10-digit mobile number?" Numbers can be said in Tamil, Tanglish or English ("தொண்ணூத்தி எட்டு", "double five") and split across turns. After two misses, a keypad appears.
4. **Read back and confirm.** It reads the complaint back and files only after a spoken yes: "ஆமா", "சரி", "file pannu", "yes", or a tap on a big Yes button.
5. **Speak the ticket number.** "Your complaint is registered. Ticket number U-K-L 4-8-2-1", said twice, digit by digit. The app remembers it, so the citizen never has to write it down.
6. **Route and set a deadline.** Each complaint goes to the office of its own local body: the Commissioner of a corporation or municipality, the Executive Officer of a town panchayat (with their official emails), or the Block Development Officer for a village. If a place name exists in several districts, the app asks which one. Each problem gets a deadline: water and drainage 3 days, streetlight and garbage 2 days, roads and pension 7 days. Urgent complaints get half the time.
7. **Forward, honestly.** A new ticket is "registered, not yet sent", and the app says so. An official forwards it through a channel the department already accepts (email, helpline, portal or in person), records how, and adds the department's own complaint number. The citizen hears "sent to TNPDCL by helpline call, their number is …".
8. **Status by voice.** "என் புகார் என்ன ஆச்சு?" ("What happened to my complaint?") gets a spoken answer: registered, sent, an officer is working on it, resolved, or escalated. From another phone, the app asks for the mobile number and the ticket's 4 digits, so a phone number alone reveals nothing.
9. **Escalate automatically.** If the deadline passes, the ticket moves to a senior officer with 3 more days, and the citizen hears about it the next time they open the app. Every change is also queued as a bilingual SMS (sent once an SMS provider is connected).
10. **"Is it really fixed?"** When an officer marks a ticket resolved, the app asks the citizen by voice. Only the citizen's "yes" closes it. "No" reopens it and escalates it one level.
11. **For officials:** cluster alerts (5 or more open complaints about the same problem in one area, so the root cause is fixed once) and an accountability panel per department: marked fixed vs. confirmed by citizens.

---

## Slide 4 — Why voice

- The people with the worst civic problems can **explain** a problem perfectly well. What they can't do is **read, type, or fill a form**: elderly pensioners, daily-wage workers, semi-literate citizens, rural families.
- Speaking is how they already complain: to a neighbour, a ward councillor, a shopkeeper. Ungal Kural accepts that same sentence.
- Voice works for code-mixed speech. Real Tamil Nadu speech mixes Tamil and English ("water varala", "file pannu"), so the extractor understands Tamil script, Tanglish and English in one sentence.
- Voice removes the middleman. No agent, no café, no fee to file or to follow up.
- Voice keeps the citizen in control. Nothing is filed without a spoken read-back and a yes, so speech errors are caught before they reach the department.

---

## Slide 5 — Users and market

**First users: Tamil Nadu.**
- About **8 crore** people, roughly **half rural** (villages and panchayats) *(estimates, 2011 Census projected)*.
- Monthly problems everywhere: water cuts, broken streetlights, blocked drains, uncollected garbage, potholes, delayed pensions.
- Target users: households that today need an agent, a neighbour or a café to file a complaint. That is several lakh families in Tamil Nadu alone *(estimate)*.
- Second users: **local bodies** (municipalities, corporations, panchayat unions), who get clean, sorted, de-duplicated complaints and cluster alerts.

**First pilot:** one municipality or panchayat union, about **50,000 households** *(estimate)*.

**Then:** other Tamil-speaking districts, then other states and languages (Kannada, Telugu, Malayalam, Hindi). The design is not tied to Tamil: the category word lists, prompts and recorded clips are per language, and the ticket flow stays the same.

---

## Slide 6 — What works today

A working app, public on GitHub, that starts with `docker compose up` on port 3000 with **no .env file and no API keys**.

**Citizen screen (described):** one large orange mic button with "தொட்டுப் பேசுங்கள் / Tap to speak". Below it, five chips (Problem, Area, Landmark, Since, Phone) turn green as they are understood. A conversation log shows what the app said and what it heard. After filing, a large card shows the ticket number, for example **UKL-4821**, with the department and deadline. There are Yes/No buttons, a phone keypad fallback, and a "Try a sample complaint" button for people without a mic.

**Officials' dashboard (described):** behind a PIN sign-in, with citizens' phone numbers masked; a demo date with "Skip 7 days" and "Reset demo"; red cluster alerts such as "5 open water complaints in Ward 12"; an accountability panel per department (not sent yet, marked fixed, citizen confirmed, citizen said not fixed, confirmed rate); filters by area, problem and status; and a ticket table with In progress / Resolved, "Mark sent via…" with the department's complaint number, Move department and Fix ward. Overdue tickets are highlighted. An SMS outbox shows what each citizen was told.

**Tested end to end** from a fresh clone with no keys: a voice complaint filed a ticket, status by voice answered, the Ward 12 cluster alert fired at the 5th complaint, "Skip 7 days" escalated overdue tickets, and the citizen heard the escalation on the next visit.

**Test score: 157 / 157 automated tests passing.**
- 70 extractor tests: Tamil, Tanglish and English complaints; 9 ways of saying a phone number; numbers split across turns; too-long and wrong-start numbers; Tamil numerals; 18 ways of saying yes and 12 ways of saying no; spoken corrections ("அது ஒரு வார்த்தை").
- 13 place-name tests (including the "which district?" question): misheard places matched by sound to every local body in Tamil Nadu: 12,338 village panchayats, 479 town panchayats, 146 municipalities and 25 corporations (official lists).
- 35 certificate, name and ID-check tests (OBC, first graduate, legal heir, and any certificate named in the citizen's own words); 9 AI-mode tests; 10 ticket and contact tests; 8 lifecycle tests (sent, confirmed, reopened, accountability); 12 privacy and security tests (officer sign-in, masked phones, ticket keys, two-step status check, "I forgot the ticket number", a status question mid-conversation, "My complaints", rate limits, SMS outbox, routing to the local body's email).

**User test:** 3 people in my family, each on their own, on 29–30 Nov 2026: my father (59), my mother (51) and my brother (28). What they told me (from my notes, not word for word):

| Tester | What they said | What we changed |
|---|---|---|
| Father, 59 | It would be better to see the complaint's status on the screen, below the mic. | A **"My complaints" list below the mic**: every complaint and application filed on that phone, with its ticket number and live status. Tap one to open it. |
| Brother, 28 | He asked for an **OBC certificate**, and it asked "which certificate?" again. He said it right the first time but it was heard wrong. The app seemed limited to a few certificates. | "ஓபிசி", "ஓ பி சி", BC, MBC, SC, ST in Tamil script are understood. New certificates: **OBC, first graduate, legal heir**, and **any other certificate** named in the citizen's own words. |
| Mother, 51 | It heard her wrong several times, and the voice is too slow. She asked about yesterday's complaint, and it asked for the ticket number: "what if I forget it?" | A **speed setting** (Slow / Normal / Fast; Normal is now faster) and **tap the mic to skip** what the app is saying. **"I don't remember"** now works: the app asks which village or ward the complaint was about and matches it with the phone number. A status question is understood **in the middle of another conversation**, and a half-finished conversation left for 20 minutes starts fresh for the next person. |

**Also fixed from earlier testing:** phone numbers said in pieces ("009… 4567827… 201") now accumulate and are read back; "file pannu", "ama file pannidu", "sari file pannu" and "எஸ்" are accepted as yes; a keypad appears after two missed numbers; a village name the recogniser split in two ("உண்ணாமல கட") or swapped for a common word ("அரண்மனை", palace, for அருமனை) is matched by sound to a list of real places and read back; and "அது ஒரு வார்த்தை" ("it's one word") or "தப்பு, …" ("wrong, …") corrects an earlier answer.

---

## Slide 7 — Dependencies and risks

| Dependency | Cost | Availability risk | If it fails |
|---|---|---|---|
| Browser speech recognition (Google in Chrome, Microsoft in Edge; Web Speech API) | Free | Needs internet and Chrome/Edge; Firefox has no support; quality on strong dialects and noisy streets varies | Read-back and spoken yes before filing; Yes/No buttons; phone keypad; "Try a sample complaint" flow. Later: Indian speech providers (e.g. Bhashini, Sarvam) behind the same interface |
| Browser Tamil voice (text-to-speech) | Free | Chrome on Windows often has no Tamil voice; Edge has online Tamil voices | Own recorded Tamil clips (player already built, files in `public/audio/`); otherwise English speech with Tamil text on screen |
| AI model (Claude, optional AI mode) | A fraction of a rupee per complaint | Paid API; network latency; outages | Rule-based extractor (already built, the default; zero keys). AI calls time out after 4 s and fall back to rules automatically |
| Hosting (Docker, Node 22, SQLite) | Free locally; a small cloud VM for a pilot | Low | Single container; SQLite file is easy to back up and move |
| Getting complaints to departments, and acted on | No fee | **Biggest risk:** department portals have no public APIs and use OTPs and CAPTCHAs, so an app cannot (and should not) file into them automatically; a complaint is useless if ignored | Ungal Kural is honest about it: tickets are "registered, not yet sent" until an official forwards them through a channel the department accepts (email, helpline, portal, in person) and records the department's own complaint number. Start with one local body that uses the dashboard. A direct connection comes only through an agreement with the department or TNeGA. The citizen's "is it really fixed?" answer makes ignored complaints visible |
| Speech recognition mishearing village names | Free | Chrome has no custom vocabulary, so unknown village names become common words | Match by sound against a list of real places (`server/places.csv`: every village panchayat, town panchayat, municipality and corporation, from the official lists), read the name back, and accept spoken corrections |
| Citizen trust and privacy (mobile numbers) | — | Misuse of phone numbers would end trust | Built: officer PIN sign-in, masked phone numbers on the dashboard, a secret key per ticket (stored hashed) so only the citizen's device or an officer can open it, status from another phone needs the ticket number too, rate limits. Store only what is needed; no sharing outside the department; delete on request. Next: an SMS one-time code |

---

## Slide 8 — Go-to-market

1. **Pilot with one local body.** One municipality or panchayat union in Tamil Nadu that agrees to watch the dashboard and update ticket status. Target about 50,000 households.
2. **Reach citizens through people they already trust.** Ward councillors, self-help groups (Mahalir Suya Udhavi Kuzhu), ration shops and anganwadis. They show the one-button flow once and the citizen can use it alone after that.
3. **Make it free for citizens.** Local bodies pay for the officials' dashboard (cluster alerts, deadlines, escalation tracking) once the pilot shows faster resolution.
4. **Then go where people already are:** a phone line (missed call → callback) and WhatsApp voice notes, using the same extractor and ticket engine, for people without a smartphone browser.
5. **Then connect directly to department systems,** through an agreement with the department or TNeGA, so complaints and the department's numbers flow both ways instead of being forwarded by hand.

---

## Slide 9 — Impact metrics (6-month pilot targets)

- **5,000 complaints filed by voice**, at least **70%** by people who say they could not have filed alone.
- **Median time to resolution down 30%** compared with the department's current average.
- At least **60% of "resolved" complaints confirmed as actually fixed** by the citizen when asked by voice (measured live by the dashboard's accountability panel).
- **Agent and café fees for filing near zero** among users (short voice survey).
- At least **3 root-cause clusters** spotted on the dashboard and fixed by officials (for example, one pipeline repair instead of 30 separate tickets).

---

## Slide 10 — Roadmap to Round 3

**Next (Round 3):**
- Record the full set of Tamil prompt clips so the whole conversation is spoken in natural Tamil in every browser.
- Connect an SMS provider (the outbox and webhook are built) and add an SMS one-time code for status checks.
- A phone-line / WhatsApp voice-note channel on the same backend.
- More dialect coverage from more user tests (Kongu, Madurai, Chennai Tamil), added as extractor test cases.
- Run AI mode against real complaints and compare it with rules mode on the same test set.

**Later:** filing into official portals, more languages, and a pilot with one local body.

**Built by voice with Wispr Flow.** The plan, the build prompts and most of this deck were dictated with Wispr Flow, in a mix of English and Tamil, the same way our users will talk to Ungal Kural.

---

*Thank you. Ungal Kural — உங்கள் குரல். Your voice, heard and followed up.*
