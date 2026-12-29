# Minimal reader: product plan

Working title only. Draft 3, 2026-12-23. The design is a clickable prototype; the app itself is not built yet.

Prototype: https://claude.ai/artifact/KAJTuhvkTjt2BUnBdb4u3R (source in `design/`, main file `App.dc.html`). Draft 2 is kept as `design/PLAN-draft-2.md`.

## The idea

A quiet book reader that remembers what you thought, and takes you back to the exact passage where you thought it.

## Decided

- Public release, starting with iPhone. Android and an installable web app come later.
- Works fully on its own: no account and no cloud at first. Sync comes later.
- Moments are voice first, with typing always available.
- Stats have their own tab and never appear on the reading page.
- EPUB first, then PDF and MOBI.
- Books stay on the reader's device. Progress and moments are stored separately from the book file.
- The style is **Evening street**: every book is a building and its windows light up as you read.
- Charms replace badges.
- Later, people can share moments in private Reading Circles, starting with close friends and couples.

## Principles

1. **The page is sacred.** No stats, streaks or pop-ups while reading. The frame shows only the chapter, the window strip and your charm, and can be removed.
2. **One tap to capture.** Recording a thought must not lose your place.
3. **Everything leads back to the book.** Moments, windows and stats open the passage they came from.
4. **Your words stay yours.** Books, audio and transcripts stay on the device unless you export, sync or share them. Moments are private by default.

## Structure

Three tabs: **Library**, **Moments**, **Journey**. Settings opens from Library. The reader is full screen with no tabs.

## The street

### Windows
- Number of windows: about 10, plus 1 for every 3,000 words, rounded to a multiple of six, from 12 to 48.
- Windows light in order, up to the furthest place reached by reading, so they always agree with the percentage. The one being read fills gradually. A finished book is fully lit.
- Under the page: a progress bar for the whole book. The charm stands exactly at your place, pink marks are moments, and the text shows the time left in the chapter and the percentage.
- Each window is an equal share of the book's text. Text size never changes it.
- **Dark:** not read. **Yellow:** read. **Pink:** holds one or more moments. Windows fill from the ground up, left to right.
- A window is always one plain window, however many moments it holds. Its moments appear as a stacked list.
- Jumping never lights a window or moves your place. A bar offers "Back to my place" or "Read from here". Reading on for eight pages also makes it your place.
- Every building has the same width, ledge, sign and window size. Only height changes.

### Sky
- Morning, afternoon, evening and night follow the clock. Tapping the sun or moon changes it.

## Screens

### First launch
- One screen: "Every book you read becomes a building". No account or tour.
- Choose a book: open an EPUB from the phone, or start with a free classic (Walden, The Time Machine, Frankenstein, Alice in Wonderland).
- The building rises, showing its windows and rough reading time. The cat charm unlocks.

### Library
- Five books stand in front, each keeping its place when opened. A book added or opened from outside takes the place of the one opened longest ago.
- Holding a building opens the book's details, to rename or remove it.
- The other books are the skyline behind them. Tapping it, or "All books", opens every book with its name, by shelf: Reading now, Finished, Want to read. Unstarted books are dashed outlines.
- The first tap on a building selects it. After that, tapping a window opens the book there, with a way back.
- Below the street: the selected book, Keep reading, and a player for one of its moments.
- Search and Add are at the top right. Search covers books, authors and spoken words, and lists all books before you type.

### Reader
- The page is a window in the book's building. "Bare page" in Appearance removes the frame.
- Tap the right or left edge, or swipe, to turn the page. Slide (the default, follows the finger), Paper fold or Instant. Tap the middle for controls.
- A strip along the bottom shows every window; the charm stands at the current one. Tapping the strip opens large windows with that one selected: chapter, read or not, its moments and "Go here".
- After a jump, a bar offers "Back to where you were".
- Appearance: Colour (follow the sky and seven page colours, frame, chapter pictures, show notes), Type (ten typefaces, size, line and letter spacing, bold), Layout (five alignments, margins, paragraphs, page turn, hyphens).
- Search in the book, bookmarks, highlights, copy, and the phone's dictionary.
- If the phone closes the app, it reopens on the same page.
- A chapter opens with its window seen from outside, lit, with the charm inside.

### Moments on the page
- Hold a sentence to choose it, then tap another to stretch the passage. Then Speak, Write or Share.
- A moment is a pink underline from its first word to its last, with a small play button at the end. Tapping the words opens it. Overlaps get a double line.
- An open moment shows the waveform, words, date and place, and "1 of 2 in this window" when there are more.

### Recording
- A panel at the bottom; the passage stays visible.
- Audio is saved at once. Transcription happens afterwards and can fail without losing anything.

### Moments
- Every moment, newest first, with search. Opening one goes to its passage.

### Finishing a book
1. A Finish button under the last line.
2. At night, the building lights from the ground up. The last window comes on and morning breaks.
3. The book's moments replay in order, each with its passage.
4. "What will you remember about it?" The answer goes in the last window.

### Journey
- The week or recent months as buildings: a window is five minutes, or an hour. Tap a day for details.
- An old moment to replay.
- Books finished this year as a small lit street.
- When you read, shown as the four skies.
- The three charms closest to unlocking.

### Share card
- The passage over a street, in any of the four skies, 9:16.
- Send to Instagram Stories, the share sheet, or save the image.

## Main flows

1. **First open:** one screen > choose a book > its building rises > start reading.
2. **Capture while reading:** tap the middle > microphone > speak > keep > same page.
3. **Capture a passage:** hold a sentence > stretch it > Speak > keep > pink underline and pink window.
4. **End of session:** leave the book > one quiet prompt, "Any thoughts?" > speak, write or ignore. If the app was closed directly, the prompt appears on the next visit to the library. It can be turned off.
5. **Relive:** Moments > search a remembered word > open > Go to page > the passage is briefly highlighted > Return goes back to where you were reading. Reliving never changes reading progress.
6. **Finish:** last page > the building lights up > replay every moment > one last thing > home.

## Rules that need to be exact

- **Position:** a moment stores a location in the book's text plus the quoted words and a little text around them. It never relies on a page number. If the location fails, search for the quoted words.
- **Window:** always calculated from the position in the text, never stored.
- **Without a selection:** the moment attaches to the first text visible on the page.
- **Progress:** percentage of the book's text, unaffected by text size.
- **Pages read:** for EPUB and MOBI, a standard page of a fixed number of characters. For PDF, real pages. Jumping ahead doesn't count as reading.
- **Session:** starts when a book opens; pauses when the app is hidden or the page hasn't changed for a few minutes. Sessions under a minute aren't counted.
- **Finished:** suggested near the end, confirmed by the reader. It can also be set by hand, and rereads are counted separately.
- **Removing a book:** asks whether to keep its moments and history. Keeping them is the default. Adding the book again puts everything back.

## Where books live

- **iPhone and Android:** the app keeps its own copy of each added book.
- **Web, default:** Add book keeps a private copy in the browser's storage. It works offline and never reaches a server. Clearing site data deletes it, so offer backup early.
- **Web, where supported:** Link a folder, which checks for new books when the app opens. Mainly Chrome and Edge on computers. The browser may ask for permission again.
- **Later, optional:** a cloud shelf limited by total storage, not number of books. Possibly paid.

## Tracking progress

Store for each book, shortly after each page turn:

- Fingerprint calculated from the file, so a renamed or moved book is recognised.
- Exact position in the text, or page and scroll position for PDF.
- A few nearby words, as a backup.
- Percentage and last-read time.

On a second device without the book, show "Add this book to continue". The same file matches by fingerprint. A different edition is matched by title, author and nearby words, and the reader confirms it.

Sync progress, text and transcripts first. Audio is optional because it is much larger.

## Reading Circles (after the first release)

A private circle for one book, for 2 to 8 people, joined by an invite link. Everyone adds their own copy; book files are never shared.

- **Voices in the margin:** a mark shows a friend's moment at the exact line.
- **No spoilers:** a moment stays locked until the reader reaches that passage.
- **Reply in place:** by voice or text.
- **Gentle progress:** roughly where everyone is, with no leaderboard.
- **Shared keepsake:** the circle's moments replayed after everyone finishes.
- **A book for someone:** leave moments for one person to discover as they read.

Rules:

- Sharing is chosen moment by moment. Reading works without an account; joining a circle needs one.
- Friends' marks can be hidden. No notifications while reading.
- Quoted passages have a length limit.
- If a passage can't be matched in another edition, show the moment at an approximate place and say so.
- Reporting, blocking, moderation, leaving a circle and deleting shared moments are required before launch.

## Charms

A small companion that sits on the selected book, walks along the window strip while you read, and sleeps at night. Tap it on the street to open the collection. There are 15, unlocked by reading:

| Charm | Unlocked by |
|---|---|
| Dog | Yours from the start |
| Cat | Adding your first book |
| Pigeon | 10 windows lit |
| Snail | An hour with one book |
| Rabbit | A book in one sitting |
| Teapot | 5 reading days in a week |
| Owl | Reading past midnight |
| Tortoise | A book over 100,000 words |
| Lantern | 12 moments |
| Hedgehog | 100 reading days |
| Fox | 25 finished books |
| Ghost | Returning to a book after a month |
| Robot | Reliving 10 old moments |
| Balloon | 200 hours |
| Whale | 1,000 windows lit |

Goals need tuning with real use. A missed week ends quietly: no warnings, and nothing to buy to repair it. Charms are announced only outside the reading page.

## Technology (agreed 2026-12-23, iPhone app started)

**One app written in TypeScript with web technology, wrapped as a real iPhone and Android app with Capacitor, and also served as the web app.** Small native parts handle what the web does badly.

Why:

- An EPUB page is already a web page, so every reading engine shows it in a web view, including the native ones.
- One engine means one way of storing positions, windows and moments on every device.
- The frame, underline and page fold wrap closely around the text. That is simplest when page and interface live together.
- The prototype is already built this way.

| Part | iPhone | Android | Web |
|---|---|---|---|
| Interface, street, rules | Shared | Shared | Shared |
| Reading engine | Shared | Shared | Shared |
| Books and audio files | App's own folder | App's own folder | Private browser storage |
| Saved data | One JSON file | One JSON file | Browser database |
| Recording | Native | Native | Browser |
| Transcription | Apple, on device | Google, on device where supported | Optional download, or typed only |
| Opening files | Files, share sheet | Files, share sheet | File picker, linked folder in Chrome and Edge |
| Stories, haptics, widgets | Native | Native | Share or save the image |

**Saved data:** the first version keeps one JSON file, written to a spare file and then swapped in, instead of SQLite. It sits behind one small interface, so SQLite can replace it if libraries grow large.

**Reading engine:** foliate-js (MIT), a pinned copy with small patches listed beside it. Positions are our own character counts, so the engine can be replaced. The two that were considered:
- foliate-js: EPUB, MOBI and more, but no formal releases and its README warns it can change at any time. Pin a copy. Confirm its licence in the repository.
- Readium's web toolkit: maintained by a foundation, EPUB focused.

**Minimum iPhone:** iOS 26, which has Apple's newer on-device transcription and its fallback for older models.

**Fallback if the test fails:** Flutter with flutter_readium, which wraps Readium on iPhone, Android and web.

**Considered and not chosen**
- Separate native apps: best feel on each device, but the street, reader and rules are built and kept in step three times.
- React Native: the Readium wrapper found has no visible 2026 activity and says it doesn't support the New Architecture.
- Kotlin Multiplatform: shares rules well, but its web side was not confirmed.

### Test before building the app

A rough app on a real iPhone, with no street and no polish. It passes only if all of these hold:

1. A moment returns to the same words after changing font, size and theme, in 10 varied EPUBs.
2. Page turns stay smooth in a very long book.
3. Holding and stretching a passage feels natural and doesn't fight the system's text selection.
4. Recording survives a phone call, the lock screen and the app being closed. Audio is never lost.
5. Transcription works offline with quiet speech, names and a range of accents, including yours.
6. A book with scripts inside cannot run them or reach the network.

## Data to keep

Book (with fingerprint), Reading position, Session, Moment (with start and end anchors, text, audio, transcript, owner, visibility), Charm unlocked, Preferences. Give every record a permanent ID and a last-changed time from day one, so sync and circles can be added without rebuilding the data.

## Release order

0. **Test the hard parts** on a real iPhone (see Technology).
1. **Reading:** add a book, the street, the reader, saved position, windows lighting up.
2. **Moments:** voice, text, underline, transcript, search, return to passage, export and backup.
3. **The magic:** four skies, charms, finishing a book, Journey, share cards.
4. **First public release on iPhone:** accessibility, first launch, free classics, polish.
5. **Android, then the web app.** Keep both building from step 1, so nothing iPhone-only slips into shared code.
6. **PDF and MOBI,** then accounts and sync.
7. **Together:** private Reading Circles and A book for someone.
8. **Later ideas:** Echoes, Then and now, widgets, read aloud, cloud shelf, public or author-led circles.

## Not in the first release

Accounts, Reading Circles, book uploads, public social feed, book store, recommendations, AI summaries, copy-protected books.

## Risks to test first

1. Returning to the exact passage after changing font, size and theme.
2. Smooth page turns in long and badly made EPUB files.
3. Transcript quality with quiet speech, names and accents, and on older iPhones.
4. Whether the shared reading engine feels good enough on iPhone.
5. Browsers can clear a web app's storage, so backup must exist before the web app launches.
6. Matching a passage between different editions of the same book.

## Still open

- Name.
- Free, paid once, or subscription.
- Whether home windows need a first tap to enlarge the building.
- Whether PDF and MOBI can wait until after the first release, as proposed above. Draft 2 had them in it.
