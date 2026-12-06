/* Top bar quick links (every tool page except the shelf).
   Each page carries the bar itself (<nav class="topbar"> with Home and the
   site name) and its CSS (the TOP BAR block). This file only fills the empty
   <ul class="tb-links"> with the teacher's quick links, read from the same key
   the shelf saves them in. The links are changed on the shelf (index.html),
   which draws its own editable copy and does not load this file.
   Nothing here is sent anywhere. */
(function () {
  var list = document.querySelector(".topbar .tb-links");
  if (!list) return;
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem("teachertools:quick-links:v1") || "null"); } catch (e) {}
  var links = (saved && Array.isArray(saved.links)) ? saved.links.slice(0, 4) : [];
  var here = location.pathname.split("/").pop() || "index.html";
  links.forEach(function (x) {
    if (!x || typeof x.href !== "string") return;
    var web = /^https?:\/\//i.test(x.href);
    /* Only a web address or a page on this shelf, so a stored "javascript:"
       link can never be clicked. */
    if (!web && !/^[a-z0-9-]+\.html$/i.test(x.href)) return;
    var a = document.createElement("a");
    a.href = x.href;
    a.textContent = String(x.label || "") || x.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    a.title = a.textContent;
    if (web) { a.target = "_blank"; a.rel = "noopener"; }
    if (!web && x.href === here) a.setAttribute("aria-current", "page");
    var li = document.createElement("li");
    li.appendChild(a);
    list.appendChild(li);
  });
})();
