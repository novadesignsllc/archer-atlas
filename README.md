# Archer Systems Atlas

An interactive 3D line-art study of the Piper PA-28-181 Archer. You can orbit and zoom the aircraft, switch to x-ray, explode it into parts, and click any component to see how it works.

It is a plain static site (HTML, CSS and ES modules, with three.js loaded from a CDN). There is no build step and no server.

## Run locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then select `main` and `/ (root)`.
3. The site is published at `https://<user>.github.io/<repo>/`.

## Structure

- `js/plane.js`: procedural airframe geometry built from published Archer dimensions. All units are feet.
- `js/data.js`: text and specifications for each part and system.
- `js/main.js`: rendering, camera, interaction and animation.

Keyboard: `X` toggles x-ray, `E` toggles the exploded view, `D` toggles dimensions, `Esc` goes back.

Figures come from the Archer II POH and the AOPA fact sheet. This site is for education only and must not be used for flight.
