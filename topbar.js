/* The top and bottom bars' moving parts, on every page that has them (the shelf too).
   Each page carries the bars themselves (<nav class="topbar"> with Home and the
   site name; <nav class="botbar"> with an empty quick-links list) and their CSS
   (the TOP BAR block). This file adds:
   - today's date and a small analog clock at the right of the top bar, kept current (a short date on phones);
   - on tool pages, the teacher's quick links in the bottom bar, read from the key
     the shelf saves them in. The shelf (its list is #ql-list) draws its own
     editable copy, so there this file leaves the list alone. With no links saved,
     a tool page shows one "Add quick links" link to the shelf;
   - --tb-h and --bb-h on <html>: how much of the window each bar covers.
   Nothing here is sent anywhere. */
(function () {
  var bar = document.querySelector(".topbar");
  if (!bar) return;
  var list = document.querySelector(".botbar .tb-links");

  /* The bars' heights, for anything that sticks or is sized between them: the top bar counts only while it
     is sticky, a hidden bar is 0. A "barheights" event says they changed. This is the one place that measures. */
  var foot = document.querySelector(".botbar");
  function measure() {
    if (window.matchMedia("print").matches) return;   // the screen's numbers stay put while printing
    var css = document.documentElement.style;
    var t = (getComputedStyle(bar).position === "sticky" ? bar.getBoundingClientRect().height : 0) + "px";
    var b = (foot ? foot.getBoundingClientRect().height : 0) + "px";
    if (css.getPropertyValue("--tb-h") === t && css.getPropertyValue("--bb-h") === b) return;
    css.setProperty("--tb-h", t);
    css.setProperty("--bb-h", b);
    window.dispatchEvent(new Event("barheights"));
  }
  window.addEventListener("resize", measure);
  if (window.ResizeObserver) {   // wrapping, the clock and links arriving, a projector view hiding a bar
    var sizes = new ResizeObserver(measure);
    sizes.observe(bar, { box: "border-box" });
    if (foot) sizes.observe(foot, { box: "border-box" });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  setTimeout(measure, 0);   // after the clock and links below are in
  /* A tall text box half under a bar counts as "on screen" to the browser: after Tab, bring all of it in. */
  document.addEventListener("keyup", function (e) {
    var a = document.activeElement;
    if (e.key === "Tab" && a && a.tagName === "TEXTAREA") a.scrollIntoView({ block: "nearest" });
  });

  /* Date and clock */
  var NS = "http://www.w3.org/2000/svg";
  var now = document.createElement("span");
  now.className = "tb-now";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.setAttribute("aria-hidden", "true");
  function el(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    svg.appendChild(e);
    return e;
  }
  el("circle", { cx: 20, cy: 20, r: 18, "class": "face" });
  for (var i = 0; i < 12; i++) {
    var a = i * Math.PI / 6, long = i % 3 === 0;
    el("line", { x1: 20 + Math.sin(a) * (long ? 13 : 14.5), y1: 20 - Math.cos(a) * (long ? 13 : 14.5),
                 x2: 20 + Math.sin(a) * 16.5, y2: 20 - Math.cos(a) * 16.5, "class": "tick" });
  }
  var hh = el("line", { x1: 20, y1: 20, x2: 20, y2: 10, "class": "hh" });
  var mh = el("line", { x1: 20, y1: 20, x2: 20, y2: 6, "class": "mh" });
  el("circle", { cx: 20, cy: 20, r: 2, "class": "hub" });
  var day = document.createElement("span");
  day.className = "tb-day";
  now.appendChild(day);
  now.appendChild(svg);
  bar.appendChild(now);
  /* The long date pushed a phone's page sideways, so phones get the short one. */
  var narrow = window.matchMedia("(max-width: 520px)");

  function tick() {
    var d = new Date(), m = d.getMinutes(), h = d.getHours() % 12 + m / 60;
    hh.setAttribute("transform", "rotate(" + (h * 30) + " 20 20)");
    mh.setAttribute("transform", "rotate(" + (m * 6) + " 20 20)");
    var t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    now.setAttribute("role", "img");
    var full = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    day.textContent = narrow.matches ? d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : full;
    now.setAttribute("aria-label", full + ", " + t);
    now.title = t;
  }
  tick();
  setInterval(tick, 15000);
  if (narrow.addEventListener) narrow.addEventListener("change", tick);

  /* Quick links (tool pages only) */
  if (!list || list.id === "ql-list") return;
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem("teachertools:quick-links:v1") || "null"); } catch (e) {}
  var links = (saved && Array.isArray(saved.links)) ? saved.links.slice(0, 4) : [];
  var here = location.pathname.split("/").pop() || "index.html";
  function add(href, text, web) {
    var a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    a.title = text;
    if (web) { a.target = "_blank"; a.rel = "noopener"; }
    if (!web && href === here) a.setAttribute("aria-current", "page");
    var li = document.createElement("li");
    li.appendChild(a);
    list.appendChild(li);
    return a;
  }
  links.forEach(function (x) {
    if (!x || typeof x.href !== "string") return;
    var web = /^https?:\/\//i.test(x.href);
    /* Only a web address or a page on this shelf, so a stored "javascript:"
       link can never be clicked. */
    if (!web && !/^[a-z0-9-]+\.html$/i.test(x.href)) return;
    if (web && /^https?:\/\/[^\/]*@/i.test(x.href)) return;   // an email or sign-in name, not a website (same as the shelf)
    add(x.href, String(x.label || "") || x.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), web);
  });
  if (!list.children.length) add("index.html", "+ Add quick links", false).className = "tb-add";
})();
