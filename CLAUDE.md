# Claude Prompts & Productivity Tools for Teachers (teachertools) — Claude Instructions

A shelf of standalone classroom tools for Jonathan's classes (guitar and English Intensive, high school). Static
HTML on GitHub Pages at `https://jhoffmanteacher.github.io/teachertools/`. No build step, no framework, no
package.json. `README.md` is the human guide. This file holds the rules every session needs.

## Before you say "done"

1. **Run the checks:** `node tools/checks.mjs`. Every line has to pass. GitHub runs the same script after each push
   (`.github/workflows/checks.yml`). If a check fails, fix the cause. Never loosen a check to get it green.
2. **Run the browser test:** `node tools/browser-test.mjs` (two to three minutes; see "Tests" below). It must end
   `All N page loads passed`.
3. **Changed what the teacher sees?** The users are teachers on laptops, desktops and phones.
   Screenshot it in headless Chrome at **1440×900** and **390 wide**, and look at each screenshot. If the tool prints, print it to PDF and look at that too. Check every state
   you touched (empty, filled, after a toggle), using made-up names.
4. **Report with real numbers** ("12 of 12 names seated", "4 checks passed"), not "looks fine".

## Tests

| Command | What it does | GitHub runs it |
|---|---|---|
| `node tools/checks.mjs` | Repo rules (tools.js, doctype, Home link, storage keys, no data files, shared starter data, shared roster reader, shared step-page look, shared look-page rules, shared Paper look on the classroom tools, top and bottom bars, a meta description on every page that is the tool's blurb). Offline, 1 s. | every push and PR (`checks.yml`) |
| `node tools/browser-test.mjs` | Opens index.html and every tools.js page in headless Chrome at 1440×900 and 390×844, presses every button, runs the walks, fails on a console error, an uncaught exception, a missing file, sideways scrolling or a missing Home link. | every push to main and PR (`browser.yml`) |
| `node tools/live-check.mjs` | After GitHub Pages deploys: every live page answers 200 and matches the deployed commit byte for byte; README/CLAUDE/tools stay unpublished. Retries ~11 min for CDN lag. `--self-test` needs no network. | after each Pages deploy (`live.yml`) |

- The browser test serves the repo itself (no python server) and finds Chrome on its own; set `CHROME` to its path
  if it can't. `--only <file>` runs one page, `--verbose` lists every button pressed. Outside sites (Google Fonts,
  pdf.js) are blocked during the test, so it runs the same offline.
- Its walks are picked by what is on a page, not by file name: **blanks** (type into a blank, Copy, reload, Clear,
  reload) and **roster** (paste made-up names, press the fill button, names appear). `EXPECT` at the top of
  `tools/browser-test.mjs` says which pages must have which walk. A new tool needs nothing there unless it has a walk.
  Rename or rebuild a tool and update `EXPECT` in the same commit.
- A red run means look at the last push; none of these blocks a push or a deploy. Fix the page, never the test,
  unless the test is wrong (say why first). No planted-fault tests, snapshot diffs or accessibility scan here: kept
  light on purpose.

## Adding a tool

1. Put one self-contained `.html` file in the repo root. Inline its CSS and JS.
2. Add one entry to `TEACHER_TOOLS` in `tools.js`, with a `category` from `TOOL_CATEGORIES` (the shelf shows one
   colored row per category). A new category also needs its colors in `index.html` (`section.cat-<id>`). Never edit `index.html` to add a tool, because it builds its
   cards from that list.
3. Run the checks, then commit and push.

Every tool page must:
- start with `<!doctype html>` and `<html lang="en">`, and have a viewport meta tag
- have a back link to the shelf at the top left (`<a class="home" href="index.html">`), styled like the one in
  `seating-chart.html`
- work on laptops and desktops (about 1440 to 1920 wide) and on phones (390 wide) with no page-level horizontal
  scroll
- use the site's one look, the Claude Starter Kit look (copy the `:root` tokens from `claude-starter-kit.html`;
  `index.html`, `sentence-starters.html` and `seating-chart.html` use them too): light background `#f1f4f7`, white
  cards with a `#d5dce4` border and 6px corners, ink `#17202b`, muted `#566373`, accent `#1d57b3`; dark mode
  following the computer's setting (`prefers-color-scheme`) with `#11161c` background, `#19212a` cards and accent
  `#86b4ff`; Bricolage Grotesque for headings and Atkinson Hyperlegible for everything else (Google Fonts, falling
  back to system fonts); body text 19px at every width, phones included; labels, buttons, hints and field text 19px;
  captions at least 16px; headings scaled to match (tool h1 44px desktop, 34px phone; buttons at least 44px tall)
  (Jonathan, 2026-12-05)
- **except the four Classroom Tools** (timer, name picker, group maker, noise meter), which wear the **Paper look**
  Jonathan picked in the look picker (2026-12-06: Paper text and color, Round shapes): cream `#f4ecd8` page,
  `#fffaf0` cards, ink `#221c14`, red-pen accent `#9b2226` (dark: `#1a160f`, `#241e15`, `#ff8a80`), system slab
  and book serifs (no web fonts), 24px card corners, pill buttons, 2px lines. The shared **PAPER LOOK** block sits
  at the end of each page's CSS and `tools/checks.mjs` check 13 holds the copies identical: change one, copy it to
  all four. The page's own `:root` tokens point at its `--p-*` values. Text sizes and the other rules here stay.
  The shelf and every other page keep the Starter Kit look (Jonathan, 2026-12-06).
- keep its directions short and plain (Jonathan, 2026-12-05): one short sentence per step where possible, no
  side explanations, and no lists of file types or options when a general word works ("a document or a photo",
  not "a Word file, PDF, or a photo"). This covers intros, steps and hints, not the Claude requests or the starters
- need no libraries. The one exception is a library loaded lazily for an optional feature, the way
  `seating-chart.html` loads pdf.js only when someone uploads a PDF. The tool still has to work without it.
- load `<script src="count.js" defer></script>` (usage counts, below)
- (`tools/checks.mjs` enforces the doctype, lang, viewport, Home link, the `tools.js` entry, the storage prefix and
  `count.js`; check 11 the shared look and step flow of the step-by-step pages)

## One design scheme: two kinds of page (Jonathan, 2026-12-05)

Every page is one of two kinds. Decide which before you lay anything out.

- **Step-by-step pages** (the teacher follows steps, usually ending in Claude): Build an App, Handout Builder,
  Handout Templates, Structured Reading Handouts, Canvas Quiz Maker. They read **top to bottom**, one step per
  card, each with a circled number. No side column: a preview goes inside the step it belongs to (`.two`), and
  extras that are not steps go in plain `.card`s under the last step.
  - Markup: `<main id="flow">` holds `<section class="step" data-step="name" aria-labelledby="...">`, each starting
    with `<div class="num" aria-hidden="true"></div>` and an `<h2>`. The script numbers the steps and marks them
    done (filled green), current (filled blue, blue card edge) and later (hollow grey, grey heading). A later step
    is never faded: it is still usable, so its text keeps full contrast. The state is also written into the heading
    for screen readers.
  - The **SITE LOOK** block of CSS and the **STEP FLOW** block of script are identical on these pages
    (`tools/checks.mjs` check 11). Change one page, then copy the whole block to the others in the same commit.
    Page-only CSS goes under "This page only", after the block.
  - The Claude hand-off is copy first, then one trip to Claude (Jonathan, 2026-12-06), in the same words on every
    page: "Copy the prompt." (the button reads "Copy the prompt", with a quiet "See the prompt" under it), then
    "In Claude, attach ... and paste the prompt." with an "Open a new Claude chat" button, then "Answer Claude's
    questions, then download the file." Never bring back the long "Click here to copy..." label. On the Canvas Quiz Maker the step reads "In Claude or another AI chat, ..." (Jonathan, 2026-12-06: its prompts work in any AI chat).
  - The text a teacher pastes into Claude is a **prompt** (or "Claude prompt"), never a "request", wherever the page
    talks to the teacher: buttons, headings, directions, status messages, the shelf (Jonathan, 2026-12-06). The
    starters' own wording and the text inside the prompts stay as written.
- **Workspace tools** (the teacher works on one thing and watches the result): seating chart, phone pocket poster,
  name picker, group maker, timer, noise meter. Controls on the **left**, the result on the **right** at laptop
  width; stacked on a phone, in the order the teacher uses them.
- Sentence Frames is a list, not steps: one starter per full-width row.
- Sticky panels stick at `calc(var(--tb-h) + 12px)`, and heights are worked out between `--tb-h` and `--bb-h`
  (`topbar.js` measures both).

On every page: the same header (Home link 44px tall, h1, a one-sentence intro), one level of cards (never a card in
a card), one filled button per step or card, prose no wider than about 70 characters (`max-width:70ch`), control
borders `#7b8794` (3:1 on the page background and on cards; the old `#8a96a3` was 2.73:1), a 3px accent focus
ring, and nothing told by colour alone.

## Usage counts (Firestore)

The one outside call a page makes, besides Google Fonts: `count.js` saves a record in Jonathan's own **teacher-tools**
Firebase project (NOT the guitar-class one: kept apart so nothing here can touch student saves; Jonathan, 2026-12-05).
- A record is exactly `tool` (file name), `kind` (`open`, `copy`, `print`, `download`), `visitor` (a random id in
  `teachertools:visitor:v1`) and `at` (server time). Never send typed text, names, rosters or a button's words.
  `tools/checks.mjs` check 9 holds `count.js` to that.
- `usage-stats.html` is Jonathan's private page (not in `tools.js`; `PRIVATE_PAGES` in `checks.mjs`). It loads Firebase
  when the page opens, only on github.io, so the numbers show if he is already signed in; anywhere else it loads only
  after the sign-in click. The database rules let only his verified `jhoffman@seq.org` account read.
- The rules are `tools/usage.rules`. GitHub does not publish them: after any change, tell Jonathan to paste the whole
  file in Firebase console → Firestore Database → Rules → Publish. Before that, run `tools/usage-rules-test.mjs`
  against the emulator (its header says how).

## Sentence Starters and the Claude Starter Kit: keep them in step

- `sentence-starters.html` is the starters page (the starters, blanks, Copy and the three habits).
  `claude-starter-kit.html` is the short interview page: three steps, one per prompt: copy the interview prompt and paste
  it into a new project, then the polish prompt, then the share prompt (no "What are you making?" box: Claude asks
  first; three short rounds, not one long
  one; each tells Claude to ask follow-up questions often, 3 or 4 answers, clickable where it can; Jonathan, 2026-12-06).
  The first prompt carries the 14 app-building starters from its DATA block (not `model-and-effort` or `hand-to-threads`; the 9 handout tips were deleted from both pages; Jonathan, 2026-12-06) as habits Claude follows silently: it never shows, quotes or numbers a starter to the teacher (his pick, 2026-12-06). Claude test-runs the app after the build and again before sharing. On a wide screen each prompt shows open beside its step (`.two`), closed on a phone. Keep the kit that short: the interview covers the rest
  (Jonathan, 2026-12-05). The prompts' wording is his approved text. The first prompt asks how the app should look:
  picks from `looks.html`, the teacher's own words, or a website they like; Claude never names that page or its site.
- Their starter data (`var DATA = {...}`) is identical. Change both files in the same commit.
  `tools/checks.mjs` check 8 fails if the two blocks differ.
- The starters and their "Why it works" lines are Jonathan's wording. Never reword, add or remove one without
  asking him.

## Roster pages: one roster reader

- The seating chart, phone pocket poster, name picker, group maker and score sheet hold the same `ROSTER READER` block
  (parser, period splitter, Edit names list, Excel and PDF reading). `tools/checks.mjs` check 10 fails if the
  copies differ: fix it in one page and copy the whole block to the other four in the same commit.
- An upload writes tidy `Last, First (Goes by)` lines into the roster box; a two-period file becomes two saved
  periods. The upload sits in one drop area (`#rosterDrop`, the same markup and ROSTER DROP CSS on all five,
  also check 10): pick or drop several files at once, one per class, and each period becomes its own saved period
  (`Roster.readFiles`, `Roster.drop`). Under it, **Clear names** (Jonathan's wording; same button and two-press handler on all five, check
  10) empties the class on screen; each page has its own `clearRoster()`. **Edit names and nicknames** rewrites those lines, and each page carries its saved picks, absences,
  groups, tags or seats across by row. Test with the made-up sample rosters (project files `sample-roster/`).
- A text file is read as bytes and `decode()` works out the encoding: a plain "CSV" from Excel is windows-1252 or Mac
  Roman, not UTF-8, so never go back to `readAsText`.
- **Bring in a class from another tool** (`#otherBox`, the same markup on all five, check 10; `Roster.bringIn`) lists
  the classes saved by the other four pages whose students aren't here yet. It only reads their keys. Each page has
  its own `takeClass()`: into the class on screen when its roster is empty, else a new one. A new roster page needs
  a line in `TOOLS` inside the block.
- An upload, Clear names and Bring in a class each get one **Undo**. It goes away with the next change.
- On the seating chart the student list follows the roster box after a short pause. Anything there that reads or
  changes `state.students` or `state.assign` calls `flush()` first.
- **Two tabs** (`Roster.twoTabs`): each tab saves its whole list of classes, so a tab takes the other's saved data
  before its next change can erase it. A page calls `wrote()` right after every save, and its `take()` never writes.
- Canvas's "Points Possible" and "Student, Test" rows are skipped in the reader, so they never become students.

## Design looks for Build an App (Jonathan, 2026-12-06)

- `looks.html` is the look picker, not on the shelf (`PRIVATE_PAGES`). Mix and match: the teacher picks one option in
  each of four rows (text and color: Notebook, Big Screen; shapes: Sharp, Chunky, Pill, Outline;
  layout: Board, Circle, Cards, Timeline, Zones, Ranked list; menu: Tabs on top, Side menu, Home tiles), sees a live
  sample app, and copies the picks for Claude. Build an App links it.
- **Whole app looks** (Jonathan asked for these as additional, 2026-12-24): Bento Board,
  Bauhaus Blocks, Sketchbook, Game Table. Under the picker, one sample shows at a time and "Copy this look" copies its
  rules. Each is a `.wholepane` (style marked `/* WHOLE APP: Name */`, sample `#look-<id>`, script, every selector
  scoped to the sample) with its rule under "Whole app looks" (`li#rule-whole-<id>`, one line per `<br>`); check 12
  holds the radio, rule and style together. Its first style rules keep this page's CSS out of the sample.
- The sample app must not look like this site (Jonathan: "these looks still look a whole lot like my webpage"): its
  own fonts (system fonts only) and colors, no step circles, and everyday content (fruits, planets, cities), never
  the site's own tools. Never write the site's name on it: Claude repeats it to teachers as the name of their look.
- Each option is a radio button, a visible rule under "Rules for Claude" (`li#rule-<row>-<id>`) and one commented style
  block under `.app` (`/* SHAPES: Pill */`). `tools/checks.mjs` check 12 fails if one of the three is missing.
- The Build an App prompts name `looks.html` and its "Rules for Claude" heading: keep both, or change the prompts in
  the same commit (check 12 holds the heading).

## Saved data and storage keys

Every site under `jhoffmanteacher.github.io` shares **one** browser storage space, guitar-class included. So:
- name every `localStorage` key `teachertools:<tool>:v<N>`, never a bare key or another repo's prefix. Bump
  `<N>` when the saved shape changes (the seating chart is on v2)
- when a key is renamed, copy the old data across once on load and leave the old key in place (see `OLD_KEYS` in
  `seating-chart.html`)
- for anything the teacher must keep between computers, offer **Save file / Open file** (a `.json` file on their own
  machine). Add a `.gitignore` pattern for that file type.

## Student data: never in the repo, never sent to Claude

- **The site is public.** Never commit real names, rosters, grades, IDs or saved tool output. `tools/checks.mjs`
  fails the push if a data file (`.csv`, `.tsv`, `.xlsx`, `.json`, `.pdf`, `.docx`) is committed.
- **Whatever Claude reads, lists, prints or screenshots is sent to Anthropic.** Never open, print or screenshot a
  real roster, an Infinite Campus export or a saved chart file. Test data is made up ("Reyes, Maria").
- Tools take a roster only when they're used, and it stays in the browser.

## Habits that catch the expensive bugs

- Grep before you edit. The same bug lives in sibling tools and in comments that describe old behaviour, so fix them
  together.
- If one kind of mistake turns up three or more times, add a permanent detector for it to `tools/checks.mjs`, and
  watch it fail on a scratch copy before trusting it.
- Product calls and rules that contradict each other go to Jonathan. Don't pick silently.

## Working with Jonathan

- **Model and effort:** match them to the job and name your pick in one line, for every session and every agent it
  starts. Planning, design decisions, hard bugs and reviews: Opus 5.5 at high effort (Fable 5.2 only when Opus has
  failed or the problem is unusually hard). Technical builds from a settled plan or work order: Sonnet 5.5 at medium
  effort (high for multi-part builds). Mechanical jobs (searches, copying, lookups): Haiku 5.5 at low effort. If
  unsure, ask Jonathan in one multiple-choice question.
- Write to him in plain English. Claude handles all the git work.
- **Jonathan doesn't use VS Code.** Claude does all the editing, git and checks itself. Ask him to open VS Code only
  for a specific task that truly needs it, and give him exact step-by-step instructions.
- Don't ask "should I proceed?" before obvious, reversible work. Pick a sensible default, do it, and say why.
  Pause only for a real fork in the road or an outward-facing step.
- **Push when ready:** when work is done and checks pass, push or merge to main yourself. Don't wait for Jonathan
  to approve, merge or click anything. Stop only for content or wording calls that are his.
- **Shipping:** work in its own branch or worktree, then `git fetch` and rebase onto `origin/main`. Run the
  checks on the rebased tip and fast-forward `main`. Never force-push, and never make a merge commit without
  asking.
