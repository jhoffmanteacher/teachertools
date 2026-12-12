/* ══════════════════════════════════════════════════════════════════════
   TEACHER TOOLS — the shelf's contents.

   TO ADD A TOOL (the whole job, ~30 seconds):
     1. Save the .html file into this folder.
     2. Add one line to the list below.
     3. Commit and push.

   Nothing else needs touching — index.html builds its cards from this list.

   ─────────────────────────────────────────────────────────────────────
   ⚠  ONCE THIS IS DEPLOYED, THESE PAGES ARE PUBLIC.

   A static site has no login and can't have one. Anyone who types the URL
   sees everything in this folder.

   So: a tool may ask you to paste a roster at use time (that text never
   leaves your browser), but NEVER commit student names, grades, IDs or
   anything else confidential into a file here. If a tool needs to remember
   data between sessions, have it save and open a file on your own machine
   — the way seating-chart.html does — rather than storing anything in the
   repo. See README.md.
   ══════════════════════════════════════════════════════════════════════ */

// Quick links: a slim row of four link buttons under the shelf title.
// Each teacher fills their own by clicking one (a tool from this shelf, or
// any website); that choice is saved in their browser. This list is only the
// starting set for someone who has not set any. A link with no href starts
// empty, e.g. { label: 'Google Classroom', href: 'https://classroom.google.com/' }
const QUICK_LINKS = [
  { label: '', href: '' },
  { label: '', href: '' },
  { label: '', href: '' },
  { label: '', href: '' }
];

// The shelf shows one labeled, colored row per category, in this order.
// A tool entry may also have a `note`: one short line shown at the foot of
// its card (e.g. that a roster stays on the teacher's computer). Every tool needs a
// category from this list (tools/checks.mjs checks it). A new category also
// needs its colors in index.html (.cat-<id>).
const TOOL_CATEGORIES = [
  { id: 'ai',           label: 'Working with Claude' },
  { id: 'handouts',     label: 'Handout Builders' },
  { id: 'classroom',    label: 'Classroom Tools' },
  { id: 'organization', label: 'Organization' }
];

const TEACHER_TOOLS = [
  {
    file:  'classroom-timer.html',
    category: 'classroom',
    name:  'Classroom Timer',
    blurb: 'Big countdowns to project, with a soft chime. Run several at once, each with a note.',
    mark:  'CT'
  },
  {
    file:  'seating-chart.html',
    category: 'organization',
    name:  'Seating Chart Builder',
    blurb: 'Lay out any room, seat each period, print.',
    // Optional. Two-letter tile mark; falls back to the first letter of name.
    note:  'Rosters you paste stay on your computer.',
    mark:  'SC'
  },
  {
    file:  'phone-pocket-poster.html',
    category: 'organization',
    name:  'Phone Pocket Assignments and Poster Generator',
    blurb: 'Paste a roster and print a poster of big pocket numbers with first names, readable across the room.',
    note:  'Rosters you paste stay on your computer.',
    mark:  'PP'
  },
  {
    file:  'score-sheet.html',
    category: 'organization',
    name:  'Score Sheet in Canvas Order',
    blurb: 'Paste a roster and print it in the same order as Canvas, with a grid of blank columns for writing scores by hand.',
    note:  'Rosters you paste stay on your computer.',
    mark:  'SS'
  },
  {
    file:  'name-picker.html',
    category: 'classroom',
    name:  'Random Name Picker',
    blurb: 'Pick a student at random, with no repeats until everyone has had a turn. Big enough to project.',
    note:  'Rosters you paste stay on your computer.',
    mark:  'NP'
  },
  {
    file:  'group-maker.html',
    category: 'classroom',
    name:  'Group Maker',
    blurb: 'Paste a roster and split the class into random groups. Reshuffle, show them on the projector, or print.',
    note:  'Rosters you paste stay on your computer.',
    mark:  'GM'
  },
  {
    file:  'claude-starter-kit.html',
    category: 'ai',
    name:  'Build an App - Claude Starter Kit',
    blurb: 'Want to build an Education App for your classroom or to increase your productivity?',
    mark:  'SK'
  },
  {
    file:  'nonfiction-article-handouts.html',
    category: 'handouts',
    name:  'Structured Reading Handouts for Articles and Informative Texts',
    blurb: 'Four ready reading formats. Download a blank Word template and the prompt that has Claude fill it.',
    mark:  'NA'
  },
  {
    file:  'handout-builder.html',
    category: 'handouts',
    name:  'Handout Builder',
    blurb: 'Give Claude a handout you already use, and get a new one in the same format with new content.',
    mark:  'HB'
  },
  {
    file:  'handout-templates.html',
    category: 'handouts',
    name:  'Handout Templates',
    blurb: 'Basic worksheets, exit tickets, notes and organizers for any subject. Download a blank Word template and the prompt that has Claude fill it in.',
    // Optional. A short tag shown on the card, e.g. that a tool isn't finished.
    status: 'Under construction',
    mark:  'HT'
  },
  {
    file:  'sentence-starters.html',
    category: 'ai',
    name:  'Starting with Claude Sentence Frames',
    blurb: 'Copy-ready prompts with blanks to fill, for building an app with Claude.',
    mark:  'SS'
  },
  {
    file:  'canvas-quiz.html',
    category: 'ai',
    name:  'Canvas Quiz Maker',
    blurb: 'Turn a quiz you already have, or a new one Claude writes with you, into a file Canvas imports in one step.',
    mark:  'CQ'
  },
  {
    file:  'noise-meter.html',
    category: 'classroom',
    name:  'Noise Meter',
    blurb: 'Project a big green, yellow or red face that shows how loud the room is.',
    note:  'Uses your microphone. Nothing is recorded or sent.',
    mark:  'NM'
  }
];
