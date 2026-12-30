# Claude Prompts & Productivity Tools for Teachers

A shelf for standalone classroom utilities. Each tool is a single self-contained
HTML file; `index.html` is the shelf that lists them.

No build step, no framework, no dependencies. Open `index.html` in a browser and
it works.

## Adding a tool

1. Save the `.html` file into this folder.
2. Add one entry to the list in `tools.js`:

```js
{
  file:  'bell-schedule.html',
  category: 'classroom',   // an id from TOOL_CATEGORIES
  name:  'Bell schedule',
  blurb: 'One line about what it does.',
  mark:  'BS'          // optional two-letter tile mark
}
```

3. Commit and push.

That's the whole job. `index.html` builds its cards from that list — you never
edit it to add a tool.

## ⚠ Do not commit student data

Once this is deployed, **every file in this folder is public.** A static site has
no login and can't have one; anyone who types the URL sees everything here.

That's fine for tools that ask for a roster at use time — the text you paste stays
in your browser and is never uploaded. It is not fine for a file with real names,
grades, or IDs baked into it.

If a tool needs to remember data between sessions, have it save and open a file on
your own machine. `seating-chart.html` is the pattern: **Save file** writes a
`.json` to your Downloads, **Open file** reads it back.

If you ever do need something genuinely private, it belongs behind a real login —
not in this repo.

## Usage counts

Every page loads `count.js`, which saves a tiny record (which tool, open/copy/print/download, a random
browser id, the time) in a separate Firebase project. Nothing a teacher types is ever sent. Jonathan sees
the totals at `usage-stats.html` after signing in with his school Google account; nobody else can read
them. The database rules are `tools/usage.rules` (pasted into the Firebase console by hand).

## Running it locally

Opening `index.html` directly off the filesystem works. If you'd rather serve it
(some browsers restrict `file://` for certain features):

```bash
python3 -m http.server 5500
```

Then visit `http://localhost:5500`.

## Deploying to GitHub Pages

Push the repo, then in the repo's **Settings → Pages**, set the source to your
default branch, root folder. The shelf lands at
`https://<user>.github.io/<repo>/`.

## What's here

| File | What it is |
|---|---|
| `index.html` | The shelf. Builds its cards from `tools.js` |
| `tools.js` | The list of tools — the only file you edit to add one |
| `classroom-timer.html` | Classroom Timer: big countdowns to project, with a soft chime or a spoken "Time's up". Up to six at once, each with a note, +1 min and full screen. Copy link makes a link that opens one timer, for Google Slides. Saved in this browser |
| `seating-chart.html` | Any room: pick a layout (rows, tables of 4 or 6, pairs, U), drag tables, teacher desk, door and board; one room shared by every period; paste or upload a roster, seat names, print landscape |
| `phone-pocket-poster.html` | Phone Pocket Assignments and Poster Generator: paste or upload a roster per class and print a landscape poster of big pocket numbers with first names (a last initial only when two first names match). Shares the roster reader (below). Saved in this browser, with Save file / Open file as the backup |
| `score-sheet.html` | Score Sheet in Canvas Order: paste or upload a roster per class; students are sorted the way Canvas sorts them ("Last, First" as one string with the browser's collation, so "Garcia Lopez, Ana" comes before "Garcia, Alex"; accents ignored; ties keep roster order). Prints a portrait sheet (Letter, Legal or A4): `#`, name as "Last, First", then 1 to 20 blank score columns with optional headings, light row shading, header row repeating on every page, and 0 to 10 blank rows for new students. Rows get a little shorter (never under 0.22 in) when that keeps the class on one page, and the preview says how many pages will print. Paper only: nothing is typed into the grid and no scores are stored. Shares the roster reader. Saved in this browser, with Save file / Open file as the backup |
| `name-picker.html` | Random Name Picker: paste or upload a roster per class, pick a student at random with no repeats until everyone has had a turn, skip absent students for the day, Big screen for projecting. Shares the roster reader (below). Saved in this browser, with Save file / Open file as the backup |
| `group-maker.html` | Group Maker: paste or upload a roster per class and split it into random groups, by group size or number of groups. Reshuffle, drag a name to another group, show them on the projector, or print. Optional hidden tags and never-together pairs. Shares the roster reader (below). Saved in this browser, with Save file / Open file as the backup |
| `claude-starter-kit.html` | Build an App - Claude Starter Kit: three steps, one per prompt. Copy the interview prompt and paste it into a new Claude project (Claude asks what you're making and builds a first version), then the polish prompt, then the share prompt. The interview prompt asks for a look (picks from `looks.html`, the teacher's own words, or a website they like) and carries the 14 app-building starters as silent habits. On a wide screen each prompt shows open beside its step. Never calls Claude itself. Saves nothing; it only reads the old full app's saved "own starters" to add them to the prompt |
| `looks.html` | Pick a look for your app: not on the shelf. Mix and match: one pick from each of four rows (text and color, shapes, layout, menu), a live sample app in everyday content, Copy my picks, and the rules for Claude as visible text. Every option is one commented style block under `.app`; check 12 makes sure each has its radio button, rule and block. Under it, four whole app looks (one sample at a time, Copy this look), held by the same check |
| `nonfiction-article-handouts.html` | Structured Reading Handouts for Articles and Informative Texts: four nonfiction reading and article formats (two-read, three Main Idea strategies). Downloads a blank Word template built in the browser, copies it for Google Docs, and writes the prompt that has Claude fill the template. Stores nothing |
| `handout-builder.html` | Handout Builder: the teacher attaches a handout they already use; the copied prompt has Claude interview them (one question at a time, each skippable), then make a new handout with new content in the same format and style, as a Word file. Stores nothing |
| `handout-templates.html` | Handout Templates (under construction): six basic handout types for any subject (worksheet, notes with check-ins, graphic organizer, exit ticket, vocabulary page, guided notes). Downloads a blank Word template built in the browser, copies it for Google Docs, and writes the prompt that has Claude fill the template, add an answer key and check its work. Stores nothing |
| `sentence-starters.html` | The starters page: every starter with blanks and Copy, plus the three habits. Its starter data must match `claude-starter-kit.html` (the kit's prompt lists them) |
| `canvas-quiz.html` | Canvas Quiz Maker: copy a prompt that has Claude turn a quiz you have (or write a new one) into plain text, paste the answer back, check the preview, and download a `.zip` Canvas imports. Keeps the pasted quiz in this browser |
| `noise-meter.html` | Noise Meter: the microphone drives a big green, yellow or red face to project. Nothing is recorded or sent; only the settings stay in this browser |

**Roster pages** (seating chart, phone pocket poster, name picker, group maker, score sheet) share one
roster reader, the `ROSTER READER` block, copied byte for byte into each page
(`tools/checks.mjs` check 10). It reads pasted lists, CSV, Excel and PDF; drops title and footer
lines; splits a file with two periods into two saved periods; and writes tidy
`Last, First (Goes by)` lines into the roster box. Each page has **Edit names and nicknames**
(Last name, First name, Goes by, ✕ to remove) under the box, and **Bring in a class from another tool**, which lists the
classes saved by the other roster pages in this browser. An upload, Clear names and a class brought in can
each be undone. Fix the block in one page, then copy it
to the other pages.
