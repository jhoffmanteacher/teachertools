/* The top bar's moving parts, on every page that has the bar (the shelf too).
   Each page carries the bar itself (<nav class="topbar"> with Home and the
   site name) and its CSS (the TOP BAR block). This file adds:
   - today's date and a small analog clock, kept current;
   - on tool pages, the teacher's quick links, read from the key the shelf
     saves them in. The shelf (its list is #ql-list) draws its own editable
     copy, so there this file leaves the list alone. With no links saved, a
     tool page shows one "Add quick links" link to the shelf.
   Nothing here is sent anywhere. */
(function () {
  var bar = document.querySelector(".topbar");
  if (!bar) return;
  var list = bar.querySelector(".tb-links");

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
  now.appendChild(svg);
  now.appendChild(day);
  /* Date, clock and links sit in one group on the right, so that when the
     bar wraps they move down together and stay right-justified. */
  var right = document.createElement("div");
  right.className = "tb-right";
  bar.insertBefore(right, list || null);
  right.appendChild(now);
  if (list) right.appendChild(list);

  function tick() {
    var d = new Date(), m = d.getMinutes(), h = d.getHours() % 12 + m / 60;
    hh.setAttribute("transform", "rotate(" + (h * 30) + " 20 20)");
    mh.setAttribute("transform", "rotate(" + (m * 6) + " 20 20)");
    var t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    day.textContent = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    now.setAttribute("role", "img");
    now.setAttribute("aria-label", day.textContent + ", " + t);
    now.title = t;
  }
  tick();
  setInterval(tick, 15000);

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
