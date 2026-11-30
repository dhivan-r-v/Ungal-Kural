# Ungal Kural: demo video script and user-test guide

## Demo video (about 3 minutes)

Before recording: `docker compose up --build`, open Edge at <http://localhost:3000> (Edge has a Tamil voice),
and the dashboard at <http://localhost:3000/dashboard.html> in a second window. Sign in with the demo PIN **2468**, then Dashboard → **Reset demo**.

| Time | Show | Say (narration) |
|---|---|---|
| 0:00 | Title, then the citizen screen | "A villager in Tamil Nadu with no water for three weeks. She can't fill a form, but she can say what's wrong." |
| 0:15 | Tap the mic, speak a Tamil complaint with a village name, e.g. "அருமனை பஞ்சாயத்துல மூணு வாரமா தண்ணி வரல" | "One button. She speaks the way she'd tell a neighbour." |
| 0:35 | Chips fill in. The app reads the place back: "அருமனை பஞ்சாயத்து என்று எழுதினேன்" | "Speech recognition often mishears village names. Ungal Kural matches them by sound against real places and reads them back." |
| 0:50 | (Optional) Say "தப்பு, …" or "அது ஒரு வார்த்தை" to correct something | "If it's still wrong, she just says so, like talking to a person." |
| 1:05 | Answer landmark and phone, hear the read-back, say "ஆமா" | "It asks only what's missing, reads everything back, and files only after a spoken yes." |
| 1:20 | Ticket number spoken twice; card says "Registered, not yet sent" | "She gets a ticket number she never has to write down. It's honest: registered, not yet sent." |
| 1:35 | Dashboard: the new ticket, the Ward 12 cluster alert (use "Try a sample complaint" for that), "Mark sent via… helpline", enter a department number | "The official forwards it through a channel the department already accepts and records their complaint number." |
| 2:00 | Dashboard: **Resolved** | "The officer marks it fixed." |
| 2:10 | Citizen screen: reload, tap the mic. "The officer says it's fixed. Is it really fixed?" Say "இல்ல" | "But only the citizen can close it. She says it's not fixed." |
| 2:25 | Dashboard: status "Reopened", escalated, accountability panel shows "Citizen: not fixed 1" | "The ticket is reopened and escalated, and every department's confirmed-fix rate is visible. That's accountability." |
| 2:45 | "Skip 7 days" (optional), then end card | "Ungal Kural: your voice, heard and followed up. No keys, one `docker compose up`." |

Tips: record in a quiet room; keep the browser zoom at 100%; if a word is misheard on camera, keep it
and show the correction. It demonstrates the feature better than a perfect take.

## User test (3 to 5 people, about 15 minutes each)

**Who:** people who would really use it: an elderly relative, a neighbour, a shopkeeper, someone who
usually asks others to fill forms. Ask their permission to note down what they say and to quote them
(first name or a description such as "62-year-old pensioner" is enough).

**Setup:** a laptop with Edge on localhost, or a phone with Chrome on the same Wi-Fi (the microphone
needs localhost or HTTPS, so a laptop is easier). Don't explain the app beyond "tap and tell it your problem".

**Tasks (don't help unless they're stuck for 30 seconds):**
1. "Tell it about a real problem in your street." (complaint, place, landmark, phone)
2. "Check what happened to your complaint." (status by voice; on the same device it is recognised directly, on another phone it asks for the mobile number and the ticket's 4 digits)
3. After you mark it Resolved on the dashboard: "Open it again and answer its question." (is it fixed?)
4. (Optional) "Apply for an income certificate."

**Write down for each person:**
- What they said and what the app heard (copy the conversation log on screen, or run
  `docker compose logs app | Select-String "\[parse\]"`: every turn is logged, with phone numbers masked;
  "missed" marks a turn where the asked-for detail was not understood).
- Where they got stuck or confused, and how long each task took.
- One sentence in their own words about it (Tamil and an English translation). This goes in the deck.
- Would they use it instead of an agent or a café? Yes / no / why.

**Then:** add each person to the user-test table on slide 6 of `PITCH_DECK.md`: who they were, what
they said, and what was changed. Don't invent or polish quotes. Add any misheard sentences to the
extractor tests so they stay fixed.
