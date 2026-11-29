# Recorded Tamil clips

Put your own recordings in this folder. The citizen screen finds them automatically through
`/api/audio`; there is nothing to configure. Any of `.mp3`, `.m4a`, `.ogg`, `.wav` or `.webm` works.
Name each file exactly as in the **File** column (for example `greet.mp3`, `digit_4.mp3`).

What happens in Tamil mode, piece by piece:
1. A recording exists → it is played.
2. No recording → the browser's Tamil voice reads the Tamil text.
3. No Tamil voice either → the whole line is spoken in English, with the Tamil text on screen.

Anything you skip still works, so record the most-heard ones first: `greet`, `ask_phone`,
`confirm_ask`, `filed`, `again`, `saved`, the digits, the letters, and `sample_complaint`.

Tips: one clip per file, quiet room, start speaking straight away, about 0.3 s of silence at the
end. Rename the files after recording (Sound Recorder saves `.m4a`, which is fine).

## Fixed prompts

| File | Say (Tamil) | Meaning |
|---|---|---|
| `greet` | வணக்கம், நான் உங்கள் குரல். உங்கள் பிரச்சனையை உங்கள் மொழியில் சொல்லுங்கள். | Hello, I'm Ungal Kural. Tell me your problem in your own language. |
| `tell_problem` | உங்கள் பிரச்சனையைச் சொல்லுங்கள். | Tell me your problem. |
| `ask_category` | என்ன பிரச்சனை? தண்ணீர், கரண்ட், சாக்கடை, குப்பை, ரோடு, பென்ஷன், அல்லது வேறு ஏதாவது? | What's the problem? Water, electricity, drainage, garbage, road, pension, or something else? |
| `ask_ward` | இது எந்த வார்டு அல்லது பஞ்சாயத்து? | Which ward or panchayat is this in? |
| `ask_landmark` | பக்கத்தில் ஏதாவது அடையாளம் சொல்லுங்கள். கோவில், பள்ளி, கடை மாதிரி. | Tell me a landmark nearby, like a temple, school or shop. |
| `ask_phone` | உங்கள் பத்து இலக்க மொபைல் எண்ணைச் சொல்லுங்கள். முடிந்ததும் சற்று நிறுத்துங்கள். | Tell me your 10-digit mobile number. Pause when you have finished. |
| `phone_keypad` | எண் சரியாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள், அல்லது கீழே டைப் செய்யுங்கள். | I didn't catch the number. Say it again, or type it in the box below. |
| `confirm_ask` | புகாரைப் பதிவு செய்யட்டுமா? ஆமா அல்லது இல்லை சொல்லுங்கள். | Shall I file it? Say yes or no. |
| `confirm_unclear` | பதிவு செய்ய "ஆமா" அல்லது "சரி" சொல்லுங்கள். மாற்ற "இல்லை" சொல்லுங்கள். அல்லது கீழே உள்ள பட்டனைத் தொடுங்கள். | Say "yes" or "okay" to file it, or "no" to change it. You can also tap a button below. |
| `what_change` | சரி. எதை மாற்ற வேண்டும்? பிரச்சனை, இடம், அடையாளம், அல்லது மொபைல் எண்? | Okay. What should I change? The problem, the area, the landmark, or the mobile number? |
| `cancelled` | சரி, இந்தப் புகாரை ரத்து செய்துவிட்டேன். மீண்டும் சொல்ல மைக்கைத் தொடுங்கள். | Okay, I've cancelled this complaint. Tap the mic to start again. |
| `filed` | உங்கள் புகார் பதிவு செய்யப்பட்டது. டிக்கெட் எண்: | Your complaint is registered. Ticket number: |
| `again` | மீண்டும்: | Again: |
| `saved` | நான் இதைச் சேமித்துவிட்டேன். நீங்கள் எழுதி வைக்க வேண்டாம். | I've saved it. You don't need to write it down. |
| `not_heard` | மன்னிக்கவும், சரியாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள். | Sorry, I couldn't hear clearly. Please say it again. |
| `give_up` | இன்னும் சரியாகக் கேட்கவில்லை. தயாரானதும் மைக்கைத் தொடுங்கள். | I still couldn't hear you. Tap the mic when you're ready. |
| `no_network` | பேச்சை அறிய இணைய இணைப்பு தேவை. இணையத்தைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும். | Speech recognition needs an internet connection. Please check it and try again. |
| `server_error` | மன்னிக்கவும், ஏதோ தவறு நடந்தது. மீண்டும் முயற்சிக்கவும். | Sorry, something went wrong. Please try again. |
| `yes_or_no` | ஆமா அல்லது இல்லை சொல்லுங்கள். | Please say yes or no. |
| `category_quiz_start` | சரி, ஒவ்வொன்றாகக் கேட்கிறேன். ஆமா அல்லது இல்லை சொல்லுங்கள். | Okay, I'll ask one by one. Just say yes or no. |
| `quiz_water` | தண்ணீர் பிரச்சனையா? ஆமா அல்லது இல்லை? | Is it a water problem? Yes or no? |
| `quiz_streetlight` | தெரு விளக்கு அல்லது கரண்ட் பிரச்சனையா? ஆமா அல்லது இல்லை? | Is it a streetlight or electricity problem? |
| `quiz_drainage` | சாக்கடை பிரச்சனையா? ஆமா அல்லது இல்லை? | Is it a drainage problem? |
| `quiz_garbage` | குப்பை பிரச்சனையா? ஆமா அல்லது இல்லை? | Is it a garbage problem? |
| `quiz_roads` | ரோடு பிரச்சனையா? ஆமா அல்லது இல்லை? | Is it a road problem? |
| `quiz_pension` | பென்ஷன் பிரச்சனையா? ஆமா அல்லது இல்லை? | Is it a pension problem? |

## Certificate applications

| File | Say (Tamil) | Meaning |
|---|---|---|
| `cert_intro` | சரி, உங்கள் சான்றிதழ் விண்ணப்பத்தைப் பதிவு செய்கிறேன். | Okay, I'll register your certificate application. |
| `ask_certificatetype` | எந்தச் சான்றிதழ்? சாதி, இருப்பிட, வருமான, அல்லது பிறப்புச் சான்றிதழ்? | Which certificate? Community, nativity, income, or birth? |
| `ask_applicantname` | யாருடைய பெயரில் சான்றிதழ் வேண்டும்? பெயரைச் சொல்லுங்கள், அல்லது கீழே டைப் செய்யுங்கள். | Whose name should the certificate be in? Say the name, or type it below. |
| `ask_address` | உங்கள் முகவரியைச் சொல்லுங்கள். வீட்டு எண், தெரு, ஊர் அல்லது வார்டு. | Tell me your address: house number, street, and village or ward. |
| `confirm_ask_cert` | விண்ணப்பத்தைப் பதிவு செய்யட்டுமா? ஆமா அல்லது இல்லை சொல்லுங்கள். | Shall I register the application? Say yes or no. |
| `filed_cert` | உங்கள் விண்ணப்பம் பதிவு செய்யப்பட்டது. குறிப்பு எண்: | Your application is registered. Reference number: |
| `cert_next` | இந்த எண், ஆதார் மற்றும் ரேஷன் கார்டுடன் இ-சேவை மையத்துக்குச் செல்லுங்கள். விண்ணப்பத்தை இந்தத் திரையிலிருந்து அச்சிடலாம். | Take this number, your Aadhaar and ration card to the e-Sevai centre. You can print the application from this screen. |
| `your_application` | உங்கள் விண்ணப்பம் | Your application (followed by the number) |
| `update_intro_cert` | உங்கள் விண்ணப்பத்தில் புதிய தகவல் உள்ளது. | There is an update on your application. |
| `what_change_cert` | சரி. எதை மாற்ற வேண்டும்? சான்றிதழ் வகை, பெயர், முகவரி, அல்லது மொபைல் எண்? | What should I change? The certificate, the name, the address, or the mobile number? |

## Status updates

| File | Say (Tamil) | Meaning |
|---|---|---|
| `ask_status_phone` | உங்கள் புகாரைக் கண்டுபிடிக்க, உங்கள் மொபைல் எண்ணைச் சொல்லுங்கள். | To find your complaint, tell me your mobile number. |
| `status_none` | இந்த எண்ணில் எந்தப் புகாரும் கிடைக்கவில்லை. | I couldn't find any complaint for this number. |
| `update_intro` | உங்கள் புகாரில் புதிய தகவல் உள்ளது. | There is an update on your complaint. |
| `your_complaint` | உங்கள் புகார் | Your complaint (followed by the ticket number) |
| `status_filed` | உங்கள் குரலில் பதிவாகியுள்ளது. இன்னும் துறைக்கு அனுப்பப்படவில்லை. அனுப்பியதும் சொல்வேன். துறை: | It is registered with Ungal Kural but not sent yet. I will tell you when it is sent. Department: (the department name follows) |
| `status_sent` | துறைக்கு அனுப்பப்பட்டுள்ளது: | It has been sent to the department: (the department, how it was sent and their complaint number follow) |
| `status_in_progress` | ஒரு அதிகாரி இதில் வேலை செய்துகொண்டிருக்கிறார். | An officer is working on it. |
| `status_resolved` | சரி செய்துவிட்டதாக அதிகாரி சொல்கிறார். | The officer says it is fixed. (followed by `verify_ask`) |
| `verify_ask` | உண்மையிலேயே சரியாகிவிட்டதா? ஆமா அல்லது இல்லை சொல்லுங்கள். | Is it really fixed? Say yes or no. |
| `verify_thanks` | நன்றி. புகார் முடிந்தது என்று பதிவு செய்தேன். | Thank you. I have closed the complaint. |
| `verify_reopened` | சரி. புகாரை மீண்டும் திறந்து மேல் அதிகாரிக்கு அனுப்பினேன். மூன்று நாட்களுக்குள் நடவடிக்கை எடுக்க வேண்டும். | Okay. I reopened the complaint and sent it to a senior officer, with action due in 3 days. |
| `status_closed` | சரியாகிவிட்டது என்று நீங்கள் உறுதி செய்தீர்கள். புகார் முடிந்தது. | You confirmed it is fixed. The complaint is closed. |
| `status_reopened` | இன்னும் சரியாகவில்லை என்று சொன்னீர்கள். புகார் மீண்டும் திறக்கப்பட்டு மேல் அதிகாரிக்கு அனுப்பப்பட்டது. | You said it is not fixed, so it was reopened and sent to a senior officer. (the new deadline follows) |
| `status_redirected` | சரியான துறைக்கு மாற்றப்பட்டுள்ளது: | It has been moved to the right department: (the department name follows) |
| `status_escalated` | காலக்கெடுவுக்குள் சரி செய்யப்படாததால், மேல் அதிகாரிக்கு அனுப்பப்பட்டுள்ளது. | It missed its deadline, so it has been sent to a senior officer. |

## Ticket numbers (joined to read any ticket, e.g. UKL-4821)

| File | Say |
|---|---|
| `letter_u`, `letter_k`, `letter_l` | யு · கே · எல் |
| `digit_0` … `digit_9` | பூஜ்ஜியம் · ஒன்று · இரண்டு · மூன்று · நான்கு · ஐந்து · ஆறு · ஏழு · எட்டு · ஒன்பது |

## Sample complaint (for the "Try a sample complaint" button)

| File | Say |
|---|---|
| `sample_complaint` | எங்க தெருவுல மூணு வாரமா தண்ணி வரல. கோவில் பின்னாடி, வார்டு 12. என் நம்பர் 90000 12345. |

Say it as a citizen would, naturally. The app sends the same words through the voice pipeline, so
it files a Ward 12 water complaint, the 5th one, and the cluster alert appears on the dashboard.
