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
| `claude-starter-kit.html` | Claude Starter Kit for Teachers: copy-ready requests for teachers starting out with Claude. Type into the blanks and copy; tick rules to build one block for Project instructions; star starters and add your own; describe what you're making and it writes a request (or an interview) to paste into Claude. Never calls Claude itself. Saved in this browser, with Save file / Open file as the backup |
| `handout-builder.html` | Handout Builder: six basic handout types for any subject (worksheet, notes with check-ins, graphic organizer, exit ticket, vocabulary page, guided notes). Downloads a blank Word template built in the browser, copies it for Google Docs, and writes the request that has Claude fill the template, add an answer key and check its work. Stores nothing |
| `nonfiction-article-handouts.html` | Structured Reading Handouts: four nonfiction reading and article formats (two-read, three Main Idea strategies). Downloads a blank Word template built in the browser, copies it for Google Docs, and writes the request that has Claude fill the template. Stores nothing |
| `name-picker.html` | Random Name Picker: paste or upload a roster per class, pick a student at random with no repeats until everyone has had a turn, skip absent students for the day, Big screen for projecting. Roster reader copied from `phone-pocket-poster.html`; can bring in the poster's saved periods. Saved in this browser, with Save file / Open file as the backup |
| `sentence-starters.html` | The simple version: the same starters with blanks and Copy, nothing else. Its starter data must match `claude-starter-kit.html` |
