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

const TEACHER_TOOLS = [
  {
    file:  'seating-chart.html',
    name:  'Seating chart',
    blurb: 'Paste a roster, drag names to seats, print.',
    // Optional. Two-letter tile mark; falls back to the first letter of name.
    mark:  'SC'
  },
  {
    file:  'claude-starter-kit.html',
    name:  'Claude Starter Kit',
    blurb: 'Copy-ready requests for building lessons, handouts and websites with Claude. Fill in the blanks, build your project rules, keep your own.',
    mark:  'SK'
  },
  {
    file:  'nonfiction-article-handouts.html',
    name:  'Nonfiction Article Handouts',
    blurb: 'Reading-class article handouts. Download a blank Word template and the request that has Claude fill it in.',
    mark:  'NA'
  },
  {
    file:  'handout-builder.html',
    name:  'Handout Builder',
    blurb: 'Basic worksheets, exit tickets, notes and organizers for any subject. Download a blank Word template and the request that has Claude fill it in.',
    mark:  'HB'
  },
  {
    file:  'sentence-starters.html',
    name:  'Starting with Claude Sentence Frames',
    blurb: 'Just the starters: type into the blanks and copy the finished sentence.',
    mark:  'SS'
  }
];
