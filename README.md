# Lega Pauper Roma — sito

Static site (HTML/CSS/JS, no build step) hosted on GitHub Pages.
Data comes from the league's public Google Sheet: a GitHub Action
(`.github/workflows/update-data.yml`) runs `scripts/fetch-data.mjs` every hour
and commits `data/current.json` + `data/<season>/season.json`.

Local preview (Mac Terminal, inside this folder):

    python3 -m http.server 8000

then open http://localhost:8000

Note: the `data/` folder in the first commit contains FAKE sample data
(Negozio Alfa, Giocatore A…). The first run of the Action replaces it with real data.
