# What's new

## 2.2.0, 30 December 2026

**A book club can read more than one book, and a shared book can move.**

### New

- **Several books in one club.** Anyone in it can choose **Add a book**. The others see it on the noticeboard and join with one tap, or leave it for later. A club with more than one book has a street, like the ones you share with friends.
- **A book is shared in one place at a time,** with one friend or in one club, so you always know who reads your notes. If you share it somewhere else, Storeys says what that means first, and the friend you shared it with is told. Until the move has worked, nothing changes.
- **You choose whether your notes come along.** When a book moves, the notes you'd shared go back to being just yours, unless you turn on **Bring the notes you shared**. Everybody decides that for their own notes.
- **Share a book you already read with somebody.** Choose it for a second friend, and you can move it there, or make a book club for the three of you. If it's in a club already, you can invite the friend to that club.
- **Don't wait.** If a friend doesn't answer your question about a book club, you can start without them. They can still join later.
- **Stop reading one book and stay in the club.** You find it again under the club's settings.

### Changed

- **The window you've chosen** at the top of Friends has an orange frame, and its name is on a dark label.
- When a shared book becomes a club, the notes no longer go along by themselves.

### Fixed

- **The website on an iPhone's or iPad's Home Screen no longer jumps.** The page and iOS kept changing each other's height, so the lower part moved up and down all the time and the charm left the roof.
- On the Home Screen, the page also stays where it is when the keyboard opens, and titles aren't dark or blurred under the clock.
- **The free classics on a phone** stand side by side on one street, all equally wide.

### Good to know

- Everyone in a club needs this version to see the books that are added to it. The website updates by itself.

## 2.1.0, 30 December 2026

**Every friend has a street, every reader has a dog of their own, and all four versions are the same again.** The iPhone, Android and Windows apps go straight from 1.2.0 to 2.1.0, so they also get everything from 2.0.0 below.

### New

**Reading with friends**

- **A Friends page that looks like the rest of Storeys.** It replaces Together. Everyone you read with is at a window along the top, under the sky of the place they're in. A lit window means they're reading now.
- **A street for each friend,** with up to five books and the rest one tap away. Your charm is on the roof, and they stand on a ledge at the floor they've reached. The windows are your own reading and notes.
- **Another book with one tap.** Choose **Share a book** and pick the next one from your Library. They join without a link.
- **A noticeboard** for new notes, questions and meeting places. On a computer it stands on the pavement.
- **Their notes as windows.** A window in a friend's colour is a note you can open. An envelope is one that waits further on.
- **Book clubs** have a name. One book, up to eight people, in the same building as in your Library.
- **Start afresh** with a book club: begin on the first page with everyone, and get your earlier place back when you leave.
- **Make it a book club:** a book you share with one friend can go on to a club. Your friend is asked first. Notes you two shared go along, notes just for you stay with you, and each of you can carry on or start afresh. It can't be undone.
- **You and your friend:** both your charms are in the corner. That's where you see how many days you both read this week, hide your place, pause, or end it. **Stop sharing** is beside the book you've chosen. Your books, progress and notes stay in your Library.
- **The same person is recognised** in all your books, and keeps one colour everywhere.

**Charms**

- **A dog of your own.** The first charm is still a dog, but its build, ears, tail, markings, colours and neckwear are left to chance. If you already had the dog, you get a new one too.
- **Dress your charm.** Tap it on your street. Every part of every charm has its own colour, from sixteen swatches or mixed by you. The dog's shape can change as well. There's **Surprise me**, **Undo** and **Usual colours**.
- **Your friends see it** the way you made it, everywhere your charm appears.

**iPhone, iPad, Android and Windows**

- **Reading together is in the apps,** with friends on any version.
- Invites made in an app lead to the website, so whoever gets one can start right away. On the website, **Use it in the Storeys app instead** copies an invite for the app.

### Changed

- **Books are added and deleted only in the Library.** Friends is for choosing which of them you share.
- You choose a book by its building, not from a list.
- Tapping your charm opens its box. The whole collection is one tap further, under **All charms**.
- Reading on your other device is now in a book's details in the Library.
- The question for both of you opens on its own.
- An invite is either for a friend or for a book club, so there's one choice fewer.
- **The Android app now asks for permission to use the internet,** and the Windows app lets one address through. Both are only for the relay, and only if you share a book.

### Fixed

- Changing your charm wasn't told to the people you read with until something else changed.
- The Library was a blank page for someone who joined a book before adding any of their own.
- In an invite, a tap on **Read together** could get lost if something on the page changed at that moment.
- With more than twelve shared books, one that had just been opened might not connect until you came back to the page.

### Good to know

- Books you already share stay shared. Until your friend has the new version too, they may be listed twice. Storeys then asks whether it's the same person.
- A friend who still has 2.0 is shown with the usual dog.

### For developers

- New in `app/src/`: `charm.ts`, `ui/charms.tsx`, `ui/friends.tsx` and `ui/tower.tsx`.
- The page's rules now carry the relay's address in every version. It's added while building, in `vite.config.ts`.
- The relay lets the three apps in as well. The change is one line in `relay/wrangler.jsonc`, and has to be deployed before the apps can connect. An ask for the next book travels as a locked event inside a book that's already shared.
- Why it works this way is in [`docs/design/reading-together.md`](docs/design/reading-together.md#friends-and-the-library-you-share).

## 2.0.0, website only, 30 December 2026

**Read a book together.** Two people, or a group of up to eight, each read their own copy at their own pace, and leave each other notes and recordings on the lines they're about. It's free and needs no account. The iPhone, Android and Windows apps got this with 2.1.0.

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
