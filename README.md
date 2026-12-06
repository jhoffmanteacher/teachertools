# Teacher Tools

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
| `seating-chart.html` | Any room: pick a layout (rows, tables of 4 or 6, pairs, U), drag tables, teacher desk, door and board; one room shared by every period; paste or upload a roster, seat names, print landscape |
| `claude-starter-kit.html` | Build an App - Claude Starter Kit: three steps, one per prompt. Copy the interview prompt and paste it into a new Claude project (Claude asks what you're making and builds a first version), then the polish prompt, then the share prompt. The first two point Claude to `app-template.html`. The interview prompt lists every starter. Never calls Claude itself. Saves nothing; it only reads the old full app's saved "own starters" to add them to the prompt |
| `app-template.html` | Page layout for Claude: not on the shelf. A sample page in the site's look (a steps layout and a workspace layout) with the layout rules as visible text. The Build an App prompts send Claude here so a teacher's app starts from this look. A step-by-step page, so check 11 keeps its look in step with the others |
| `looks.html` | Pick a look for your app: not on the shelf. The gallery of sample looks for Build an App (Clean, Projector, Playful, Paper), each drawn as a small preview in its own colors and fonts, with a button to open it |
| `look-*.html` | One sample look each: not on the shelf. The same steps and workspace sample as `app-template.html`, in that look, with its fonts, colors and rules as visible text and a link to its raw code, so Claude can copy it. System fonts only. `tools/checks.mjs` check 12 keeps the shared rules, sample and script identical, and keeps the site's name off them |
| `handout-builder.html` | Handout Builder: the teacher attaches a handout they already use; the copied prompt has Claude interview them (one question at a time, each skippable), then make a new handout with new content in the same format and style, as a Word file. Stores nothing |
| `handout-templates.html` | Handout Templates (under construction): six basic handout types for any subject (worksheet, notes with check-ins, graphic organizer, exit ticket, vocabulary page, guided notes). Downloads a blank Word template built in the browser, copies it for Google Docs, and writes the prompt that has Claude fill the template, add an answer key and check its work. Stores nothing |
| `nonfiction-article-handouts.html` | Structured Reading Handouts: four nonfiction reading and article formats (two-read, three Main Idea strategies). Downloads a blank Word template built in the browser, copies it for Google Docs, and writes the prompt that has Claude fill the template. Stores nothing |
| `name-picker.html` | Random Name Picker: paste or upload a roster per class, pick a student at random with no repeats until everyone has had a turn, skip absent students for the day, Big screen for projecting. Shares the roster reader (below); can bring in the poster's saved periods. Saved in this browser, with Save file / Open file as the backup |
| `sentence-starters.html` | The starters page: every starter with blanks and Copy, plus the three habits. Its starter data must match `claude-starter-kit.html` (the kit's prompt lists them) |

**Roster pages** (seating chart, phone pocket poster, name picker, group maker) share one
roster reader, the `ROSTER READER` block, copied byte for byte into each page
(`tools/checks.mjs` check 10). It reads pasted lists, CSV, Excel and PDF; drops title and footer
lines; splits a file with two periods into two saved periods; and writes tidy
`Last, First (Goes by)` lines into the roster box. Each page has **Edit names and nicknames**
(Last name, First name, Goes by, ✕ to remove) under the box. Fix the block in one page, then copy it
to the other three.
