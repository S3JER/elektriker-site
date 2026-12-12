// Mobile menu and the "Ydelser" dropdown. The site works without this file;
// the menu just stays closed on small screens.
(function () {
  var nav = document.getElementById("nav");
  var navToggle = document.querySelector(".nav-toggle");
  var subToggle = document.querySelector(".sub-toggle");
  var submenu = document.getElementById("submenu");

  function set(button, panel, open) {
    if (!button || !panel) return;
    panel.classList.toggle("open", open);
    button.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (navToggle) {
    navToggle.addEventListener("click", function () {
      set(navToggle, nav, !nav.classList.contains("open"));
    });
  }
  if (subToggle) {
    subToggle.addEventListener("click", function () {
      set(subToggle, submenu, !submenu.classList.contains("open"));
    });
  }
  document.addEventListener("click", function (e) {
    if (subToggle && !e.target.closest(".has-sub")) set(subToggle, submenu, false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    set(subToggle, submenu, false);
    set(navToggle, nav, false);
  });
})();
