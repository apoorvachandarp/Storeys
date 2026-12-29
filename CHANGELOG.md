# What's new

## 2.0.0, website only, 30 December 2026

**Read a book together.** Two people, or a group of up to eight, each read their own copy at their own pace, and leave each other notes and recordings on the lines they're about. It's free and needs no account. The iPhone, Android and Windows apps stay at 1.2.0 for now.

### New

**Starting**

- A **Together** tab. On a computer or tablet, choose **Read together** at the top of the Library.
- **Invite with a link.** A link for one person works once. A link for friends has seven seats.
- **A book as a gift.** Leave notes along the way first, then send the book with the notes waiting in it.
- **The free classics come along by themselves.** For any other book, everyone adds their own copy, and Storeys says so if the copies differ.

**While reading**

- **See each other's place live,** on the Together page and as a second charm on your progress bar.
- **Notes on the exact line,** each person in their own colour. A note stays closed until you've got to its page.
- **Share or keep.** You choose with every note, and can change your mind later. Notes you made before stay private.
- **Reply on the line** by voice or in writing, or react with “Me too”, “Love this”, “Ha!” or “Tell me more”.
- **While you were away:** new notes on pages you've already read are collected in one place.
- **Their sky.** You see whether it's morning or night where they are.

**Together**

- **A question for you both.** You see the other answer after giving yours.
- **Meet in the book.** Agree on a chapter and a day.
- **The end in both voices.** Your last words about the book are swapped once you've both finished, and you can go through every note in order.
- **Keep it as a file.** One page with all the notes and voices, which opens in any browser.
- **Finished together:** a street of the books you finished with someone.
- **Lovebirds,** a new charm for finishing a book with someone.

**Your own devices**

- **My devices** keeps your place, notes and bookmarks in a book in step, live.

**In control**

- Hide their notes, hide your place, pause, or remove someone from a group.
- Take back a note, or leave and take all of them back.
- Shared notes, names and places are locked on your device. Only the people you read with can open them.

**On an iPhone or iPad**

- Storeys fills the whole screen from the Home Screen, up to the edges.
- The steps for adding it are inside the app, and an invite can be pasted there.

**Also**

- The guide has a new floor, **Read together**.
- Backups include shared books and the recordings you were sent.
- With Storeys open in two windows, the second no longer saves over the first.

### Changed

- Tapping a note's passage again closes the note. Before, a passage that filled the page left nowhere to tap.
- The website may now connect to one more address, the relay that passes on shared notes. It is only used once you read with someone or open an invite.

### For developers

- New: `relay/`, a small Cloudflare Worker with one Durable Object per shared book.
- New in `app/src/`: `together.ts`, `circle.ts`, `lock.ts`, `wire.ts`, `home.ts`, `keepsake.ts` and `ui/together.tsx`.
- New: `app/relay.json` holds the relay's address. While it's empty, the website has no Together tab.
- The design, numbers, interface and decisions are in [`docs/design/reading-together.md`](docs/design/reading-together.md).

## 1.2.0

- A guide inside the app, and moments that hang from their line.
- The website: made for the browser, works offline, and can link to books instead of copying them.
- The same version for iPhone, iPad, Android and Windows.
