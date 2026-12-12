# Static company site

Plain HTML/CSS with a tiny bit of JS for the menu. No framework, no cookies,
no third-party requests (the font is self-hosted), so no cookie banner is needed.

## Use it

`dist/` is the finished site. Upload its contents to any web server.

To change company details, edit `site.config.json`. Site copy and its
translations are in `src/locales/da.json` and `src/locales/en.json`. Keep the
same Danish text keys in both files and rebuild:

    node build.mjs

Needs Node 18+ and nothing else. The build writes Danish pages to `dist/` and
English pages to `dist/en/`. `{name}` and `{area}` in locale text are replaced
with the company name, trade and service area.

## Replace before going live

Everything below is placeholder data in `site.config.json`:

- `company`: name, legal name, phone, email, address, CVR, opening hours, area.
  `authorisation` (shown on the contact plate) and `areas` (footer list),
  `facebook`, `instagram`, `mapsUrl` and `mapsEmbedUrl` are optional. The map
  embed is shown beside the directions link when `mapsEmbedUrl` is set.
- `company.trade` says "Autoriseret elinstallatør". Only keep it if it is true.
- `reviews`: three marked placeholders. Put in real customer quotes or set
  `"reviews": []` to drop the section.
- `faq` and the service texts are generic. Check that prices, response times
  and promises match how the company actually works.
- `site.url`: set it to get canonical links, `sitemap.xml` and `robots.txt`.

## Images

Put files in `src/img/` and reference them as `assets/img/<file>`:

- `site.heroImage`: front page background photo (a dark overlay is added).
- `services[].image`: card and service page photo. Without one the card shows an icon.
- `gallery`: `[{ "src": "assets/img/x.jpg", "caption": "..." }]` for the Billeder page.

## Look

Colours are CSS variables at the top of `src/styles.css` (`--yellow` is the
accent, `--navy` the dark bands). The logo mark is an inline SVG in
`build.mjs` (`const mark`); swap it for the real logo.

Font: Archivo (SIL Open Font License), self-hosted in `src/fonts/`.
