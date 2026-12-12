#!/usr/bin/env node
// Static site generator, no dependencies.
//   node build.mjs      reads site.config.json + src/, writes dist/
// Everything that differs per company lives in site.config.json.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(root, "site.config.json"), "utf8"));
const language = process.env.SITE_LANGUAGE || "da";
const locale = JSON.parse(readFileSync(join(root, "src", "locales", `${language}.json`), "utf8"));
const out = join(root, language === "en" ? "dist/en" : "dist");
const c = cfg.company;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// {name} and {area} can be used in any text in the config.
const t = (s) => esc(String(locale[String(s)] || s)
  .replaceAll("{name}", c.name)
  .replaceAll("{area}", locale[c.area] || c.area)
  .replaceAll("{trade}", locale[c.trade] || c.trade));
const localizeHtml = (html) => {
  if (language !== "en") return html;
  return html.replace(/>([^<>]+)</g, (match, text) => `>${locale[text] || text}<`);
};
const tel = "tel:" + c.phone.replace(/[^\d+]/g, "");
const mail = "mailto:" + c.email;
const maps = c.mapsUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${c.street}, ${c.city}`);

const icons = {
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  home: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 14.5a4.2 4.2 0 0 1 6 0M10.8 17a1.7 1.7 0 0 1 2.4 0"/>',
  sun: '<circle cx="12" cy="7" r="3"/><path d="M12 1v1.5M5.6 7H4M20 7h-1.6M7.4 2.9l1 1M16.6 2.9l-1 1M4 21l2-8h12l2 8zM9.5 13l-1 8M14.5 13l1 8M5 17h14"/>',
  fan: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9.5" cy="12" r="4"/><path d="M9.5 8v8M5.5 12h8M17 9h1.5M17 12h1.5M17 15h1.5"/>',
  build: '<path d="M3 21V10l7-5 7 5v11M3 21h18M8 21v-6h4v6M14 3h6v6M17 3v18"/>',
  plug: '<rect x="6" y="3" width="9" height="18" rx="2"/><path d="M9 7h3M15 10h2a2 2 0 0 1 2 2v4.5a1.5 1.5 0 0 0 3 0V9l-2-2M11 11l-2 3h3l-2 3"/>',
  panel: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7v5M12 7v5M16 7v5M7 16h10"/><path d="M8 9.5h0M12 9.5h0M16 9.5h0" stroke-width="3"/>',
  check: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 12.5l2.5 2.5 4.5-5"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(icons[name] || icons.check)}</svg>`;

// Optional uploaded logo in site.logo; fall back to the Danish wall-socket mark.
const mark = cfg.site.logo
  ? `<img src="${esc(cfg.site.logo)}" alt="${esc(c.name)}" />`
  : '<svg viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="7" fill="#10294d"/><circle cx="11.5" cy="13" r="2.6" fill="#f5c400"/><circle cx="22.5" cy="13" r="2.6" fill="#f5c400"/><path d="M12.5 21h9a4.5 4.5 0 0 1-9 0z" fill="#f5c400"/></svg>';
const favicon = cfg.site.logo ? esc(cfg.site.logo) : "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><rect width="34" height="34" rx="7" fill="#10294d"/><circle cx="11.5" cy="13" r="2.6" fill="#f5c400"/><circle cx="22.5" cy="13" r="2.6" fill="#f5c400"/></svg>');
const languageFlag = language === "en"
  ? '<svg class="language-flag" viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#c8102e"/><path d="M7 0h3v16H7zM0 6.5h24v3H0z" fill="#fff"/></svg>'
  : '<svg class="language-flag" viewBox="0 0 24 16" aria-hidden="true"><rect width="24" height="16" fill="#012169"/><path d="M0 0 24 16M24 0 0 16" stroke="#fff" stroke-width="4"/><path d="M0 0 24 16M24 0 0 16" stroke="#c8102e" stroke-width="1.5"/><path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="6"/><path d="M12 0v16M0 8h24" stroke="#c8102e" stroke-width="2.5"/></svg>';

const nav = [
  ["index.html", "Forside"],
  ["#ydelser", "Ydelser"],
  ["service.html", "Service"],
  ["erhverv.html", "Erhverv"],
  ["billeder.html", "Billeder"],
  ["om-os.html", "Om os"],
];

function header(current) {
  const cur = (href) => (href === current ? ' aria-current="page"' : "");
  const items = nav.map(([href, label]) => {
    if (href !== "#ydelser") return `<li><a href="${href}"${cur(href)}>${label}</a></li>`;
    return `<li class="has-sub">
          <button class="sub-toggle" type="button" aria-expanded="false" aria-controls="submenu">${t(label)}<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg></button>
          <ul class="submenu" id="submenu">
            ${cfg.services.map((s) => `<li><a href="${s.slug}.html"${cur(s.slug + ".html")}>${t(s.title)}</a></li>`).join("\n            ")}
          </ul>
        </li>`;
  }).join("\n        ");
  const social = [["facebook", "Facebook"], ["instagram", "Instagram"]].filter(([k]) => c[k]).map(([k, l]) => `<a href="${esc(c[k])}" rel="noopener">${t(l)}</a>`).join("");
  return `<a class="skip" href="#indhold">Spring til indhold</a>
<div class="topbar">
  <div class="wrap">
    <div class="topbar-links"><a href="${tel}">${t("Tlf.")} ${esc(c.phone)}</a><a href="${mail}">${esc(c.email)}</a></div>
    <div class="topbar-links"><span>${t(c.hours[0][0])} ${t(c.hours[0][1])}</span>${social}<a class="language-switch" href="${language === "en" ? `../${current}` : `en/${current}`}" hreflang="${language === "en" ? "da" : "en"}" lang="${language === "en" ? "da" : "en"}">${languageFlag}${t(language === "en" ? "Dansk" : "English")}</a></div>
  </div>
</div>
<header class="header">
  <div class="wrap">
    <a class="logo" href="index.html">${mark}</a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav">${t("Menu")}</button>
    <nav class="nav" id="nav" aria-label="${t("Hovedmenu")}">
      <ul class="nav-list">
        ${items}
        <li class="nav-cta"><a href="kontakt.html"${cur("kontakt.html")}>${t("Kontakt")}</a></li>
      </ul>
    </nav>
  </div>
</header>`;
}

const hoursRows = () => c.hours.map(([d, h]) => `<tr><th scope="row">${t(d)}</th><td>${t(h)}</td></tr>`).join("");
const mapEmbed = () => c.mapsEmbedUrl
  ? `<iframe class="map-embed" src="${esc(c.mapsEmbedUrl)}" title="${t("Kort")}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
  : "";

function plate(extraClass = "") {
  const rows = [
    ["Telefon", `<a class="big" href="${tel}">${esc(c.phone)}</a>`],
    ["E-mail", `<a href="${mail}">${esc(c.email)}</a>`],
    ["Åbent", c.hours.map(([d, h]) => `<span class="hours-line">${t(d)} ${t(h)}</span>`).join("")],
    ["Område", t(c.area)],
    c.authorisation ? ["Aut.nr.", esc(c.authorisation)] : null,
    ["CVR", esc(c.cvr)],
  ].filter(Boolean);
  return `<aside class="plate ${extraClass}" aria-label="${t("Kontaktoplysninger")}">
      <p class="plate-name">${esc(c.legalName)}</p>
      <dl>
        ${rows.map(([k, v]) => `<div class="plate-row"><dt>${t(k)}</dt><dd>${v}</dd></div>`).join("\n        ")}
      </dl>
    </aside>`;
}

function contactBand() {
  return `<section class="section section-navy contact-band" id="kontakt">
  <div class="wrap split">
    <div>
      <h2>${t("Ring eller skriv til os")}</h2>
      <p style="margin-top:.75rem;color:#dbe4f2;max-width:48ch">${t("Fortæl kort, hvad opgaven går ud på, og send gerne et par billeder med. Tilbuddet er uforpligtende.")}</p>
      <div class="contact-lines"><a href="${tel}">${esc(c.phone)}</a><a href="${mail}">${esc(c.email)}</a></div>
    </div>
    <div>
      <table class="hours"><caption class="muted" style="text-align:left;color:#dbe4f2;padding-bottom:6px">${t("Åbningstider")}</caption><tbody>${hoursRows()}</tbody></table>
      <p style="margin-top:1rem;color:#dbe4f2">${t(c.street)}, ${t(c.city)}. <a href="${esc(maps)}" rel="noopener" style="color:#fff">${t("Find vej")}</a></p>
      ${mapEmbed()}
    </div>
  </div>
</section>`;
}

function footer() {
  const areas = c.areas?.length ? `<div><h2>${t("Vi kører i")}</h2><ul>${c.areas.map((a) => `<li>${t(a)}</li>`).join("")}</ul></div>` : `<div><h2>${t("Åbningstider")}</h2><ul>${c.hours.map(([d, h]) => `<li>${t(d)}: ${t(h)}</li>`).join("")}</ul></div>`;
  return `<footer class="footer">
  <div class="earth"></div>
  <div class="wrap">
    <div class="footer-grid">
      <div><h2>${esc(c.legalName)}</h2><p>${t(c.trade)} ${t("i")} ${t(c.area)}. ${t("Vi hjælper private og virksomheder med installation, service og fejlfinding.")}</p></div>
      <div><h2>${t("Ydelser")}</h2><ul>${cfg.services.map((s) => `<li><a href="${s.slug}.html">${t(s.title)}</a></li>`).join("")}</ul></div>
      <div><h2>${t("Kontakt")}</h2><ul><li><a href="${tel}">${esc(c.phone)}</a></li><li><a href="${mail}">${esc(c.email)}</a></li><li>${t(c.street)}</li><li>${t(c.city)}</li></ul></div>
      ${areas}
    </div>
    <div class="footer-bottom"><span>© ${new Date().getFullYear()} ${esc(c.legalName)}, CVR ${esc(c.cvr)}</span><span><a href="om-os.html">${t("Om os")}</a> &nbsp; <a href="kontakt.html">${t("Kontakt")}</a></span></div>
  </div>
</footer>`;
}

function layout({ file, title, description, body, band = true }) {
  const fullTitle = file === "index.html" ? `${c.name} – ${t(c.trade)} ${t("i")} ${t(c.area)}` : `${t(title)} – ${c.name}`;
  const canonical = cfg.site.url ? `\n<link rel="canonical" href="${esc(cfg.site.url.replace(/\/$/, "") + "/" + (file === "index.html" ? "" : file))}">` : "";
  const preview = process.env.PREVIEW && file === "index.html" ? `\n<meta name="claude:search" content="Template for a Danish electrician's company website with placeholder company details. A front page with services, process steps, FAQ and contact info, plus subpages for each service, about, gallery and contact. Dark blue and yellow, static HTML.">` : "";
  const ld = file === "index.html" ? `\n<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Electrician", name: c.legalName, telephone: c.phone, email: c.email, address: { "@type": "PostalAddress", streetAddress: c.street, addressLocality: c.city, addressCountry: "DK" }, areaServed: locale[c.area] || c.area, ...(cfg.site.url ? { url: cfg.site.url } : {}) })}</script>` : "";
  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>${preview}
<meta name="description" content="${t(description || cfg.site.description)}">${canonical}
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:type" content="website">
<link rel="icon" href="${favicon}">
<link rel="preload" href="assets/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/styles.css">${ld}
</head>
<body>
${header(file)}
<main id="indhold">
${body}
${band ? contactBand() : ""}
</main>
${footer()}
<script src="assets/main.js" defer></script>
</body>
</html>
`;
}

const pageHead = (title, lead, crumbs = []) => `<section class="page-head">
  <div class="wrap">
    <ol class="crumbs"><li><a href="index.html">${t("Forside")}</a></li>${crumbs.map((x) => `<li>${t(x)}</li>`).join("")}<li aria-current="page">${t(title)}</li></ol>
    <h1>${t(title)}</h1>
    <p>${t(lead)}</p>
  </div>
</section>
<div class="earth"></div>`;

const serviceCard = (s) => `<a class="card" href="${s.slug}.html">
        <div class="card-media">${s.image ? `<img src="${esc(s.image)}" alt="" loading="lazy">` : icon(s.icon)}</div>
        <div class="card-body"><h3>${t(s.title)}</h3><p>${t(s.teaser)}</p><span class="card-more">${t("Læs mere")}</span></div>
      </a>`;

const paras = (list) => list.map((p) => `<p>${t(p)}</p>`).join("\n        ");

// ---------- Pages ----------
const pages = [];

// Front page
{
  const heroBg = cfg.site.heroImage ? ` style="background-image:linear-gradient(rgba(10,28,56,.78),rgba(10,28,56,.78)),url('${esc(cfg.site.heroImage)}')"` : "";
  const reviews = cfg.reviews?.length ? `<section class="section">
  <div class="wrap">
    <div class="section-head"><h2>Det siger kunderne</h2></div>
    <div class="reviews">
      ${cfg.reviews.map((r) => `<figure class="review${r.placeholder ? " is-placeholder" : ""}"><blockquote><p>${t(r.text)}</p></blockquote><figcaption>${t(r.name)}${r.source ? `, ${t(r.source)}` : ""}</figcaption></figure>`).join("\n      ")}
    </div>
  </div>
</section>` : "";
  pages.push({
    file: "index.html",
    body: `<section class="hero"${heroBg}>
  <div class="wrap">
    <div class="hero-copy">
      <p class="hero-trade">${t(c.trade)}</p>
      <h1>${t(cfg.hero.title)}</h1>
      <p class="hero-text">${t(cfg.hero.text)}</p>
      <div class="btn-row"><a class="btn btn-primary" href="${tel}">${t("Ring")} ${esc(c.phone)}</a><a class="btn btn-ghost" href="#ydelser">Se hvad vi laver</a></div>
    </div>
    ${plate()}
  </div>
</section>
<div class="earth"></div>

<section class="section section-white">
  <div class="wrap split">
    <h2>${t(cfg.intro.title)}</h2>
    <div class="stack">
      ${paras(cfg.intro.paragraphs)}
      <div class="btn-row" style="margin-top:1.5rem"><a class="btn btn-line" href="kontakt.html">Få et uforpligtende tilbud</a></div>
    </div>
  </div>
</section>

<section class="section" id="ydelser">
  <div class="wrap">
    <div class="section-head"><h2>Det hjælper vi med</h2><p>Vælg en ydelse for at læse mere, eller ring, hvis din opgave ikke står på listen.</p></div>
    <div class="cards">
      ${cfg.services.map(serviceCard).join("\n      ")}
    </div>
  </div>
</section>

<section class="section section-white">
  <div class="wrap">
    <div class="section-head"><h2>Hvad har du brug for?</h2></div>
    <div class="needs">
      ${cfg.needs.map((n) => `<a href="${esc(n.href)}"><h3>${t(n.title)}</h3><p>${t(n.text)}</p></a>`).join("\n      ")}
    </div>
  </div>
</section>

<section class="section section-navy">
  <div class="wrap">
    <div class="section-head"><h2>Sådan foregår det</h2></div>
    <ol class="steps">
      ${cfg.process.map((p) => `<li><h3>${t(p.title)}</h3><p>${t(p.text)}</p></li>`).join("\n      ")}
    </ol>
  </div>
</section>

${reviews}

<section class="section section-white">
  <div class="wrap">
    <div class="section-head"><h2>Ofte stillede spørgsmål</h2></div>
    <div class="faq">
      ${cfg.faq.map((f) => `<details><summary>${t(f.q)}</summary><p>${t(f.a)}</p></details>`).join("\n      ")}
    </div>
  </div>
</section>`,
  });
}

// One page per service
for (const s of cfg.services) {
  pages.push({
    file: `${s.slug}.html`,
    title: s.title,
    description: s.lead,
    body: `${pageHead(s.title, s.lead, ["Ydelser"])}
<section class="section section-white">
  <div class="wrap split split-aside">
    <div class="prose">
        ${paras(s.body)}
      <h2>Det kan vi hjælpe med</h2>
      <ul class="ticks">${s.bullets.map((b) => `<li>${t(b)}</li>`).join("")}</ul>
      ${s.image ? `<img src="${esc(s.image)}" alt="${t(s.title)}" style="border-radius:10px;margin-top:2rem">` : ""}
    </div>
    ${plate("flat")}
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="section-head"><h2>Andre ydelser</h2></div>
    <div class="pill-links">${cfg.services.filter((x) => x !== s).map((x) => `<a href="${x.slug}.html">${t(x.title)}</a>`).join("")}</div>
  </div>
</section>`,
  });
}

// Fixed pages
const simplePage = (file, title, lead, html) => pages.push({
  file, title, description: lead,
  body: `${pageHead(title, lead)}
<section class="section section-white">
  <div class="wrap split split-aside">
    <div class="prose">${html}</div>
    ${plate("flat")}
  </div>
</section>`,
});

simplePage("service.html", "Service og fejlfinding", "Når sikringen slår fra, lyset blinker eller noget er holdt op med at virke, finder vi fejlen og får det lavet.", `
      <p>${t("Vores servicebiler har de mest brugte materialer med, så mange opgaver kan klares ved første besøg. Du betaler for den tid, opgaven tager, og de materialer, vi bruger.")}</p>
      <p>${t("Har du en akut fejl, så ring. Skriv ikke en mail, hvis der lugter brændt eller en tavle er varm. Slå hovedafbryderen fra og ring til os.")}</p>
      <h2>Typiske serviceopgaver</h2>
      <ul class="ticks"><li>HPFI-afbryder der slår fra</li><li>Stikkontakter og afbrydere uden strøm</li><li>Nye stikkontakter og lampeudtag</li><li>Tilslutning af komfur, ovn og andre hårde hvidevarer</li><li>Udskiftning af defekte armaturer og lysdæmpere</li></ul>
      <h2>Fast serviceaftale</h2>
      <p>${t("Virksomheder og boligforeninger kan få en fast aftale om eftersyn og vedligehold. Så bliver småfejl taget, før de bliver til driftsstop.")}</p>`);

simplePage("erhverv.html", "Erhverv og industri", "El-installationer til butik, kontor, lager, landbrug og produktion. Vi planlægger arbejdet, så det forstyrrer driften mindst muligt.", `
      <p>${t("{name} arbejder for både mindre virksomheder og større produktionsanlæg. Vi kan stå for en enkelt opgave eller være jeres faste elektriker.")}</p>
      <p>${t("Skal noget laves uden for åbningstid, finder vi en løsning. Fortæl os, hvornår det passer jer bedst.")}</p>
      <h2>Det laver vi for virksomheder</h2>
      <ul class="ticks"><li>Nye installationer og ombygninger</li><li>Tavler og maskintilslutninger</li><li>Belysning i lager, produktion og butik</li><li>Ladestandere til firmabiler og kunder</li><li>Fejlfinding og løbende service</li><li>Eftersyn og dokumentation</li></ul>
      <h2>En fast kontaktperson</h2>
      <p>${t("I får én kontaktperson, der kender jeres installation og kan svare på spørgsmål undervejs.")}</p>`);

simplePage("om-os.html", "Om {name}", "{trade} i {area}.", `
      <p>${t("{name} er en lokal elinstallatør, der arbejder for private, virksomheder og boligforeninger i {area}.")}</p>
      <p>${t("Vi lægger vægt på at møde til tiden, forklare tingene i et sprog, man kan forstå, og aflevere en installation, der er lavet efter reglerne. Du får altid en pris eller en timepris, før vi går i gang.")}</p>
      <h2>Det kan du regne med</h2>
      <ul class="ticks"><li>Autoriseret el-arbejde med dokumentation</li><li>Aftalt pris eller timepris på forhånd</li><li>Vi rydder op efter os</li><li>Vi ringer, hvis der opstår noget uventet</li></ul>
      <h2>Vil du vide mere?</h2>
      <p>${t("Ring på")} <a href="${tel}">${esc(c.phone)}</a> ${t("eller skriv til")} <a href="${mail}">${esc(c.email)}</a>.</p>`);

{
  const items = cfg.gallery?.length
    ? cfg.gallery.map((g) => `<figure><img src="${esc(g.src)}" alt="${t(g.alt || g.caption || "")}" loading="lazy">${g.caption ? `<figcaption>${t(g.caption)}</figcaption>` : ""}</figure>`).join("\n      ")
    : Array.from({ length: 6 }, () => `<div class="ph">Billede på vej</div>`).join("\n      ");
  pages.push({
    file: "billeder.html", title: "Billeder", description: "Billeder fra opgaver, vi har løst.",
    body: `${pageHead("Billeder", "Et udvalg af opgaver, vi har løst for private og virksomheder.")}
<section class="section section-white">
  <div class="wrap">
    <div class="gallery">
      ${items}
    </div>
  </div>
</section>`,
  });
}

pages.push({
  file: "kontakt.html", title: "Kontakt", description: "Kontakt {name} på telefon eller e-mail.", band: false,
  body: `${pageHead("Kontakt", "Ring eller skriv, så vender vi tilbage med et uforpligtende tilbud.")}
<section class="section section-white">
  <div class="wrap split split-aside">
    <div class="prose">
      <h2 style="margin-top:0">Den hurtigste vej er telefonen</h2>
      <p>Vi tager telefonen i åbningstiden. Træffer du os ikke, så læg en besked eller send en mail, så ringer vi tilbage.</p>
      <div class="btn-row"><a class="btn btn-primary" href="${tel}">${t("Ring")} ${esc(c.phone)}</a><a class="btn btn-line" href="${mail}">${t("Skriv til")} ${esc(c.email)}</a></div>
      <h2>Skriv gerne dette i din mail</h2>
      <ul class="ticks"><li>Hvad opgaven går ud på</li><li>Adressen, hvor arbejdet skal udføres</li><li>Et par billeder af eltavlen eller stedet</li><li>Hvornår du helst vil have det lavet</li></ul>
      <h2>Adresse</h2>
      <p>${esc(c.legalName)}<br>${t(c.street)}<br>${t(c.city)}<br><a href="${esc(maps)}" rel="noopener">${t("Find vej på kort")}</a></p>
      ${mapEmbed()}
      <h2>Åbningstider</h2>
      <table class="hours on-light" style="max-width:420px"><tbody>${hoursRows()}</tbody></table>
    </div>
    ${plate("flat")}
  </div>
</section>`,
});

// ---------- Write ----------
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets"), { recursive: true });
cpSync(join(root, "src/styles.css"), join(out, "assets/styles.css"));
cpSync(join(root, "src/main.js"), join(out, "assets/main.js"));
cpSync(join(root, "src/fonts"), join(out, "assets/fonts"), { recursive: true });
if (existsSync(join(root, "src/img"))) cpSync(join(root, "src/img"), join(out, "assets/img"), { recursive: true });
for (const p of pages) writeFileSync(join(out, p.file), localizeHtml(layout(p)));
if (cfg.site.url) {
  const base = cfg.site.url.replace(/\/$/, "");
  writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${base}/${p.file === "index.html" ? "" : p.file}</loc></url>`).join("\n")}\n</urlset>\n`);
  writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
}
console.log(`Built ${pages.length} pages to dist/`);

if (!process.env.SITE_LANGUAGE) {
  const result = spawnSync(process.execPath, [join(root, "build.mjs")], {
    env: { ...process.env, SITE_LANGUAGE: "en" },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = result.status || 1;
}
