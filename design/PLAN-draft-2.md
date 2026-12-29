# Minimal reader: product plan

Working title only. Draft 2, 2026-12-22. Nothing is built yet.

## The idea

A quiet book reader that remembers what you thought, and takes you back to the exact passage where you thought it.

## Decided

- Public release, starting with iPhone. Android and an installable web app come later.
- Works fully on its own: no account and no cloud at first. Sync comes later.
- Moments are voice first, with typing always available.
- Stats have their own tab and never appear on the reading page.
- EPUB first, then PDF and MOBI.
- Books stay on the reader's device. Progress and moments are stored separately from the book file.
- Later, people can share moments in private Reading Circles, starting with close friends and couples.

## Principles

1. **The page is sacred.** No badges, streaks or pop-ups while reading.
2. **One tap to capture.** Recording a thought must not lose your place.
3. **Everything leads back to the book.** Moments, badges and stats open the passage they came from.
4. **Your words stay yours.** Books, audio and transcripts stay on the device unless you export, sync or share them. Moments are private by default.

## Structure

Three tabs: **Library**, **Moments**, **Journey**. Settings opens from Library. The reader is full screen with no tabs.

## Screens

### Library
- Current book at the top, with cover, progress and Continue.
- Shelves: Reading, Want to read, Finished.
- Add button opens Files. Sort by recent, title or author.
- Hold a book to change its status, see details or remove it.
- Empty state: one line and an Add book button.

### Reader
- Text only by default. Tap the sides to turn pages, or the middle to show controls.
- Controls: back, contents, search, appearance, progress slider, microphone.
- Appearance: theme, font, text size, line spacing, margins, justification, page turn (slide, curl, fade, none, scroll).
- Themes: Light, Dark, Sepia, Calm, Black.
- Selecting text offers: Speak, Write, Highlight, Share.
- A small mark in the margin shows where a moment exists.

### Recording
- A small panel at the bottom; the passage stays visible.
- Shows time and level, with Pause, Discard and Save.
- Saves at once. Transcription happens afterwards in the background.

### Book page
- Cover, status, progress, time read, start and finish dates.
- The book's moments in reading order, with search.

### Moments
- Every moment from every book, newest first.
- Search covers transcripts, typed notes and quoted passages.
- Opening one shows the passage, plays the audio and offers Go to page, Edit transcript, Share and Delete.

### Journey
- Today, week, month and year: time read, pages, sessions, books finished.
- Weekly rhythm, a reading calendar, the living shelf and badges.

### Share card
- Types: quote, moment, book finished, milestone.
- A few templates matching the reading themes, with a 9:16 preview.
- Send to Instagram Stories, the share sheet, or save the image.

## Main flows

1. **First open:** empty library > Add book > choose file > the book opens. No account or tutorial.
2. **Capture while reading:** tap the page > microphone > speak > Save > same page.
3. **Capture a passage:** select lines > Speak > Save > margin mark appears.
4. **End of session:** leave the book > one quiet prompt, "Any thoughts?" > speak, write or ignore. If the app was closed directly, the prompt appears on the next visit to the library. It can be turned off.
5. **Relive:** Moments > search a remembered word > open > Go to page > the passage is briefly highlighted > Return goes back to where you were reading. Reliving never changes reading progress.
6. **Finish:** last page > finished screen > optional final thought > share card.

## Rules that need to be exact

- **Position:** a moment stores a location in the book's text plus the quoted words and a little text around them. It never relies on a page number. If the location fails, search for the quoted words.
- **Without a selection:** the moment attaches to the first text visible on the page.
- **Progress:** percentage of the book's text, unaffected by text size.
- **Pages read:** for EPUB and MOBI, a standard page of a fixed number of characters. For PDF, real pages. Jumping ahead doesn't count as reading.
- **Session:** starts when a book opens; pauses when the app is hidden or the page hasn't changed for a few minutes. Sessions under a minute aren't counted.
- **Finished:** suggested near the end, confirmed by the reader. It can also be set by hand, and rereads are counted separately.
- **Removing a book:** asks whether to keep its moments and history. Keeping them is the default.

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

## Badges

Each badge keeps the book, date and passage where it was earned. They appear in Journey after the reader closes.

| Family | Examples |
|---|---|
| Time | First hour, 10, 50 and 100 hours |
| Rhythm | 5 of 7 days for 1, 4, 12 and 52 weeks |
| Books | First finish, 5, 10, 25 |
| Style | Night Owl, Early Light, One Sitting |
| Moments | First thought, 25 moments, a moment in every chapter |
| Return | Came back to a book after a long gap; relived a moment a year later |

A missed week ends quietly. No warnings, and nothing to buy to repair it.

## Data to keep

Book (with fingerprint), Reading position, Session, Moment (with anchor, text, audio, transcript, owner, visibility), Badge, Preferences. Give every record a permanent ID and a last-changed time from day one, so sync and circles can be added without rebuilding the data.

## Release order

1. **Reading:** EPUB import, library, reader, themes, saved position.
2. **Moments:** voice, text, highlights, transcripts, search, return to passage, export and backup.
3. **Journey:** sessions, stats, weekly rhythm, badges, share cards.
4. **First public release:** PDF, MOBI, accessibility and polish.
5. **More devices:** Android, web app, accounts and sync.
6. **Together:** private Reading Circles and A book for someone.
7. **Later ideas:** Book Replay, Echoes, Then and now, widgets, read aloud, cloud shelf, public or author-led circles.

## Not in the first release

Accounts, Reading Circles, book uploads, public social feed, book store, recommendations, AI summaries, copy-protected books.

## Risks to test first

1. Returning to the exact passage after changing font, size and theme.
2. Smooth page turns in long and badly made EPUB files.
3. Transcript quality with quiet speech, names and accents, and on older iPhones.
4. One reading engine that can work on iPhone, Android and web.
5. Matching a passage between different editions of the same book.

## Still open

- Name.
- Minimum iOS version, which decides how transcription works on older phones.
- Technology for the app and the reading engine.
- Free, paid once, or subscription.
