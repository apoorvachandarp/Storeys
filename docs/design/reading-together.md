# Reading together: how it works and why

First written for version 2.0 of the website, on 30 December 2026. Since version 2.1.0 it covers the iPhone, Android and Windows apps too.

Two people read the same book, each at their own pace. They see how far the other one is, live. They leave notes and recordings on the exact line, and a note stays closed until the other one gets there. It costs nothing to run, there are no accounts, and nobody in between can read the notes.

**Contents:** [Scope](#scope) · [Numbers](#numbers) · [The design](#the-design) · [What is kept](#what-is-kept) · [The interface](#the-interface) · [Decisions](#decisions) · [When things break](#when-things-break) · [Privacy and abuse](#privacy-and-abuse) · [Growing](#growing) · [Not settled yet](#not-settled-yet)

## Scope

**It has to:**

1. Connect two people, or a group of up to eight, with one link and no account.
2. Show everyone's place in the book within a second or so.
3. Put a note, spoken or written, on the same line in everyone's copy, even when the copies differ a little.
4. Keep a note closed until its reader has got to its page.
5. Keep working without a connection, and catch up later without losing or doubling anything.
6. Let a reader keep a note private, take it back, pause, or leave.
7. Keep one reader's own devices in step with the same machinery.

**Limits it has to live with:**

| Limit | What it means here |
|---|---|
| Free | No paid plan, and nothing that could turn into a bill |
| Private | Whoever runs the relay can't read notes, names, places or book titles |
| Offline first | Reading and writing never wait for the network |
| Static website | GitHub Pages serves files and nothing else |
| iPhone | It has to work as a web app on the Home Screen, which has its own storage, separate from Safari |

**Left out on purpose:** sharing book files, public profiles or feeds, leaderboards, shared streaks and "seen" receipts. The iPhone, Android and Windows apps joined with version 2.1.0.

## Numbers

Assumptions for one hour of reading by one person:

| What | How often | Cost on the relay |
|---|---|---|
| Page turns, each sending the reader's place (at most one every 1.2 seconds) | about 100 | 100 live messages |
| A small "still there?" every 40 seconds | 90 | answered without waking the room, counted here as messages to be safe |
| Notes, reactions and answers | about 5 | 5 live messages |
| Connecting again after the phone was locked | about 4 | 4 requests |
| Recordings sent or fetched | about 3 | 3 requests |

Cloudflare counts 20 live messages as one request, so that is about 10 + 7, rounded up to **20 requests an hour**.

A recording is made at 64 kbit/s, so 20 seconds is about 160 KB. A pair that leaves 40 of them in a book needs about **7 MB**. Written notes are about 1 KB each and hardly matter.

| Free limit ([Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), checked 30 December 2026) | Enough for |
|---|---|
| 100,000 requests a day | about 5,000 hours of reading a day |
| 13,000 GB-s of running time a day, with 128 MB per room | about 100,000 seconds of actual work, far more than the requests allow |
| 100,000 rows written a day | about 100,000 new notes a day. Places aren't written down while someone reads. |
| 5 GB stored | **about 700 shared books at a time** |

Two things follow. **Storage runs out first, not speed.** And if the 20-to-1 rule turned out not to apply to the free limit, there would still be room for about 440 hours of reading a day.

## The design

```mermaid
flowchart LR
  subgraph A["Ana's browser"]
    A1[Storeys] <--> A2[(Library, notes,<br/>copies of shared notes)]
  end
  subgraph B["Ben's browser"]
    B1[Storeys] <--> B2[(Library, notes,<br/>copies of shared notes)]
  end
  G[GitHub Pages<br/>the website's files] -.-> A1 & B1
  A1 <-- "live connection,<br/>locked messages" --> R
  B1 <-- "live connection,<br/>locked messages" --> R
  A1 -- "locked recordings" --> R
  R -- "locked recordings" --> B1
  subgraph C["Cloudflare, free plan"]
    R["Room: one Durable Object<br/>for each shared book"] <--> D[(SQLite in the room)]
  end
```

**The relay is a letterbox, not a library.** Each shared book gets one small room. The room passes locked messages between the people in it and keeps them for whoever is away. Every device has its own full copy, so the room can disappear without anyone losing a note.

**How a note travels:**

1. Ana writes on a line. The note is saved on her device first, and the page is ready again at once.
2. If it's shared, it is locked with the book's key and put in a waiting list, which survives closing the app.
3. The room gives it a number, stores it and passes it on.
4. Ben's device unlocks it and looks for the line in Ben's own copy. If Ben hasn't got that far, the app only says that a note waits further on.
5. When Ben gets to its page, it opens.

**How a place travels:** each page turn sends how far the reader is, as a share of the book. The room passes it on and keeps only the newest one, in the memory of the connection. It writes it down once, when that connection closes.

**How the line is found in another copy.** A note carries its words, the words around it and roughly where it is. If both copies are the same, the position is used directly. If not, the words are looked up near that place, ignoring differences in quotation marks, dashes and spaces. If they aren't there at all, the note is shown near its place and says "Near here".

## Friends and the library you share

Added in 2.1.0. A room is still one book, and the relay doesn't know that two rooms belong to the same friend. The devices work that out.

**Asking for the next book.** Ana chooses a book in the library she shares with Ben. Her device makes a new room and puts its key into a locked `next-<room>` event, inside a room the two already share. Ben's device shows it as a question. If he joins, he uses that key, just as if he'd opened an invite. Ana's device takes the question back once he's in, or when she changes her mind.

**Recognising a friend.** Names aren't enough, because two people can both be called Maya. So each device makes a signing key (ECDSA, P-256) and signs `room|person` with it for every book shared with one friend. The same key in two rooms means the same person. The key itself never leaves the device and isn't in a backup. It isn't used in book clubs, so people in a club can't recognise each other elsewhere by it.

If the keys don't settle it, for example because a friend is still on 2.0, Storeys asks once: "Is this the same Ben?"

**Days you both read.** For books with one friend, each device also sends the last 14 days on which its reader read that book. It stops if they hide their place. The number of days both have in common this week is shown under "You and Ben", and nowhere else.

**The Library is yours, and Friends is only about sharing.** Books are added and deleted in the Library, and progress belongs to it. Friends never uses the book that happens to be chosen in the Library: it opens on the street shared with whoever you read with last, with everyone else at their window along the top. An invite asks which book first. The one exception is a free classic: joining an invite brings it into the Library, because it's the book someone just said yes to.

**What a charm looks like** travels in the same locked card as the name: up to nine colours, and for the dog five small numbers for its shape. The other device draws it, and ignores anything that isn't a colour or a shape it knows.

**Ending it.** This leaves every room with that friend at once and marks them `over`, so the shared library and finished books go too. The device keeps the books, the progress and the reader's own notes. The reader chooses whether the friend may keep the notes they were given. The friend sees that it has ended and can clear their side. A new invite starts a new library.

**From a book for two to a book club.** A room keeps the number of seats it was made with, and its key is known to exactly the people who were invited. So a club is a new room with a new key, and the book moves there:

1. Ana chooses **Make it a book club**. Her device makes the club's room and keeps it out of sight (`from` points to the old room). The key goes to Ben in the same `next-<room>` event that asks for a next book, with the club's name in it.
2. Ben is told what will happen and chooses. **Not now** puts the question away, Ana isn't told, and nothing changes. Ana can take the question back for as long as it's open.
3. On a yes, Ben's device enters the club. When Ana's device sees Ben arrive, it moves the book on Ana's side. Each device sends its own reader's shared notes, but only if that reader turned on **Bring the notes you shared**. A note can only be sent by its author, so nobody can bring somebody else's.
4. Notes that don't come along go back to being private, and the other one's copy of them is removed.
5. The old room stays as an empty thread between the two (`moved` points to the club). It keeps them recognised as friends, keeps their days together, and carries the question for the next book. What they'd shared in it is taken off the relay once both have moved.

Special cases: an invite nobody has opened becomes a club straight away, and the old link stops working. If Ben doesn't answer, Ana can choose **Don't wait**: the club starts, and Ben's question turns into an invite to it. If the friend leaves while the question is open, it's withdrawn. If both ask at the same time, the first yes counts. The reader's other device gets the club's key in an event only the reader can open, and follows by itself.

**One place at a time.** Added in 2.2.0. A book is shared with one friend or in one club, never in two places, so a note always has one audience. Sharing it somewhere else is a move, and a move either happens or doesn't:

1. The new room is made first and kept out of sight (`draft`). If the relay can't be reached, it's dropped, and the book is still where it was.
2. Once the relay has the new room, the device changes the book, its notes and both rooms in one step and saves them together.
3. The old room is told with `moved`. The friend there sees that the book is read somewhere else now, but not where or with whom, and puts it away with **All right**. In a club, the reader stops with that book and stays a member.

What each reader decides is only about their own notes. The default is not to bring them, because a note written for one person shouldn't reach seven others by accident. An answer goes along only if the note it answers does (`goes` in `circle.ts`). Notes a new audience has already read can't be taken back, and the dialog says who gets them.

| Decision | Solves | Costs | Would change if |
|---|---|---|---|
| One place at a time | Nobody has to work out who sees a note | Reading the same book with two separate friends needs a club | Readers often ask for the same book with separate friends |
| Every reader moves themselves | Works without a server that knows accounts, and nobody's notes are moved by somebody else | For a while, one friend has moved and the other hasn't | The relay had to know who's in which club |
| Notes stay behind unless brought | No note reaches more people than it was written for | One more switch in the dialog | Nearly everyone turned it on |

**Several books in a club.** Added in 2.2.0. Every book is still a room of its own, so the relay didn't change. The club's first room is its hall (`hall` in the others points to it). It's where members meet, and the invite link is the hall's.

- A book is put up in the hall as `book-<room>-<who>`, locked like everything else, with the key to its room. Everyone who reads the book posts one, so it can be found for as long as anybody reads it.
- Members join a book by themselves. **Not now** puts it away, and it stays under **Also in this club** in the club's settings.
- Whoever stops reading the first book stays in the hall with `moved` set to the hall itself, and is still a member.
- If two people put up the same book at the same moment, the room with the smaller number wins. The others move there with their notes, without being asked.
- Someone removed from the hall is removed from the club's other books too, each time by the device that made that room.
- A colour belongs to a person in the whole club, not to one book.

**What gives first:** the relay lets one address make 12 rooms a minute, and a device keeps 12 connections open. A club with more than a dozen books would show the ones it isn't connected to a little late.

**Starting afresh.** For a book club, the place, the lit windows and the reading history move to `was` on the book, and reading starts on the first page. They come back when the reader leaves, unless they've got further in the meantime.

**Live connections.** A device keeps up to 12 rooms open, with at least one for each friend while there's space. The others catch up when their book or street is opened.

**What it costs.** Each open room sends its own "still there?", so a reader with five shared books uses about 5 requests an hour more for each extra book. The numbers above are for one.

## What is kept

**In a room on the relay** (SQLite, one database per shared book):

| Table | Holds | Key |
|---|---|---|
| `room` | when it was made, number of seats, who started it | one row |
| `people` | a random name, a fingerprint of their key, when they joined, their last place (locked) | `id` |
| `events` | everything shared: notes, reactions, meeting places, names. Each has a rising number, an id, its author and the locked content. | `seq`, and a unique `id` |
| `voices` | locked recordings in parts of 1 MB | `id, part` |

There's one row per thing, not one per change. Changing a note replaces its row and gives it a new number, so someone who was away for a month fetches the newest version once. A note that was taken back leaves an empty row, so the removal reaches everyone too.

**On each device:** the same things unlocked, plus the key, the list of what still has to be sent, and the last number it has seen.

**Limits for each room:** 8 people with up to 7 devices each at the same time, 6,000 events, 64 KB per event, 5 MB per recording and 80 MB of recordings. After 120 days without anyone opening the book, the room is deleted.

## The interface

A room's address is worked out from the secret in the invite. The secret can't be worked out from the address.

| Request | What it's for |
|---|---|
| `GET /r/<room>/ws` | Opens the live connection |
| `GET /r/<room>` | Looks at an invite: how many seats are taken, and a locked card with the book and who sent it |
| `PUT` or `GET /r/<room>/v/<note>` | Sends or fetches a locked recording. Needs `Authorization: Bearer <me>.<key>`. |

Over the live connection, in JSON:

| From a device | Meaning |
|---|---|
| `{t:"hi", v:1, me, key, dev, since, born, make?}` | I'm here. Send me everything after number `since`. |
| `{t:"put", id, d}` | Store this locked thing, or replace it. Sending it twice changes nothing. |
| `{t:"drop", id}` | Take it back |
| `{t:"here", d}` | My place, locked |
| `{t:"more", since}` | The next 100 |
| `{t:"free", id}` / `{t:"bye", take}` | Free a seat / leave, and take my notes along or not |

| From the room | Meaning |
|---|---|
| `{t:"hi", now, born, seats, maker, people, evs, more}` | Welcome, with what you missed. `born` changes if the room was made again. |
| `{t:"ev", evs, more}` | Something new |
| `{t:"ok", id, seq}` / `{t:"bad", id, why}` | Stored / not stored, because it's `odd`, `theirs` or `full` |
| `{t:"here", by, at, d}` / `{t:"who", people}` | Someone's place / who is in the room |
| `{t:"no", why}` | Closed, because of `gone`, `full`, `wrong`, `odd`, `big`, `often`, `out` or `devices` |

## Decisions

| Decision | Solves | Worsens | Change it when… |
|---|---|---|---|
| **A small relay**, not only files or a direct connection between browsers | Places are live, and notes arrive even if the other one is asleep. It works on every network that allows websites. | There is now something to run, and someone has to have a Cloudflare account | Browsers can deliver messages to each other while one of them is closed |
| **One Durable Object per book** with SQLite, not one shared database | Everything about a book happens in one place in order, so there are no conflicts to settle and no other book can slow it down | No view across all books, and one room can only grow so far | A group needs more than about 50 people in one book |
| **Every device keeps everything**, and the relay only passes it on | Works offline, and a lost room is made again by the devices | Each device stores all recordings of the book | Shared recordings pass 200 MB on one phone. Then fetch them when they're played. |
| **Locked end to end, with the key in the link** | No accounts and no passwords, and the relay can't read anything. The key sits after the `#`, which browsers don't send. | Whoever gets the link first gets in. A lost key can't be recovered. The relay can't search or help. | People need to join from a new device without the old one or a backup |
| **The newest version wins, and only the author can change a note** | No merging rules at all. Doubles are impossible, because every note has its own id. | Two devices of the same reader can overwrite each other's edit of one note | People want to edit the same text together |
| **Notes are closed by the reader's own app** | Simple, and works offline | Someone who takes the app apart could look early | Closed notes become a game with something to win |
| **Recordings in the room's own database** | One service, no payment card. A recording goes when its note goes. | Uses up the 5 GB fastest | **Stored data passes 3.5 GB.** Then shorten the 120 days, record at 32 kbit/s, or move recordings to R2, which needs a card. |
| **One room per book, and friends are put together on the devices** | The relay didn't have to change, and it can't see who is friends with whom | Someone with a new device looks like a new person until they answer the question or restore a backup | People want things that belong to a friendship and not to a book, like a chat |
| **Places are sent as they change, and written down only at the end** | Feels live, and hardly uses the write limit | If the room fails, the last place is missing until the reader turns a page | Someone wants a history of who read when |

Other ways that were considered: **shared files** (iCloud, Drive) sync in minutes and not on every phone. **Supabase's** free projects pause after a week without use. **Firebase** needs a paid plan to store recordings. **WebRTC** needs both people online at once, and a relay anyway on many mobile networks.

## When things break

| What breaks | What the reader notices | What happens |
|---|---|---|
| No connection | Nothing while reading. Notes are kept. | The waiting list is sent later. Devices try again after a short pause that gets longer each time, with some randomness so they don't all come back at once. |
| The relay restarts | The other one's place stands still for a moment | Devices connect again by themselves. In the test, both were back about 2 seconds after it was. |
| The room is deleted or lost | Nothing | `born` is different, so each device makes the room again and sends its own notes |
| An answer gets lost | Nothing | The same thing is sent again, and the room sees that it already has it |
| The free limit is used up | Reading together pauses. Reading, writing and everything else goes on. | It works again after midnight UTC. There's never a bill. |
| The 5 GB are full | New notes wait on the device | See "Growing" |
| A recording can't be fetched | The words are there, and the sound isn't | Tried again at the next connection |
| The copies differ | A note may say "Near here" | See "How the line is found" |
| Two windows of the website are open | The second one doesn't save over the first | One window owns the library |
| Someone clears their browser's data | Their library and their key are gone | A backup brings everything back, including shared books. Without one, they need a new invite. |

## Privacy and abuse

**The relay can see:** random names, when messages come and how big they are, and, like every website, internet addresses. It logs nothing.

**The relay can't see:** names, book titles, places in the book, notes or recordings. All of it is locked with AES-256 in GCM mode. Each lock is tied to its author and note, so the relay can't pass one off as another.

- **The link is the key.** Send it the way you'd send anything private. After it's used, it can't let anyone else in. If the wrong person used it, the one who started can remove them.
- **Removing someone** stops anything new from reaching them. They keep what they already had.
- **Taking a note back** removes it from the relay and from the other devices the next time they connect. It can't undo a copy someone made.
- **Against misuse:** only the Storeys website and apps may use the relay, new rooms and requests are counted per internet address, everything has a size limit, and a connection that sends more than 150 messages in 10 seconds is closed.
- **In every version,** the page may talk to its own address and to this one relay, and to nothing else. The Windows app checks this a second time outside the page. Books still can't run scripts.

## Growing

| Shared books at a time | What gives way | What to do |
|---|---|---|
| up to about 700 | Nothing | Nothing |
| about 1,400 | Storage | Record at 32 kbit/s, which halves the size of recordings. Deleting rooms after 60 quiet days instead of 120 makes more room still. |
| about 5,000 | Storage again, then requests on busy days | This is where free ends. Cloudflare's paid plan costs $5 a month, then about $0.20 for each extra GB and $0.15 for each extra million requests. |
| far more | The relay belongs to one person | More relays. The invite would have to say which one. |

**The weakest point is storage for recordings.** It fills up at about 700 shared books. The first move is a lower bitrate for shared recordings. It's one number in `voice.ts`, but someone should listen to the result first.

## Not settled yet

- **A real iPhone.** Everything was tested in Safari's engine on a Mac at iPhone size, not on a phone's Home Screen.
- **Networks that block `workers.dev`.** Some internet providers are said to. A domain of its own would fix it, but costs a little every year.
- **Notifications** when a note arrives. They would need another free service and a permission, so there are none.
- **Opening the app from an invite.** Android and iOS can do this for a website that names its apps, which needs a file at the top of the domain, and for the iPhone a paid developer account. A link type of our own would be simpler, but any other app could claim it and catch the key in the invite. So for now you copy the invite and paste it.
