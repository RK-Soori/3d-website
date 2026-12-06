# Skylitter

A 3D space-debris educational site. It is a scroll-driven explainer about orbital pollution: what debris is, how it built up (Kessler syndrome), the risks, and three kinds of solution (prevention, removal, reuse).

Built with Vite, Three.js, GSAP ScrollTrigger, and Lenis.

Live site: https://rk-soori.github.io/3d-website/

## Run it

```bash
npm install
npm run dev      # http://localhost:5173  (add ?fast to shorten the intro)
npm run build    # production build -> dist/
```

Requires Node 18+ and a browser with WebGL.

The GitHub Pages workflow sets the Vite `base` to `/3d-website/` and `VITE_SITE_URL` to the Pages URL (used for Open Graph tags). Local dev and default builds keep a relative base (`./`).

## Edit the content

Copy and figures live in `src/content.js`. Sources are listed there and in the page footer (ESA Space Debris Office and NASA Orbital Debris Program Office).

Earth textures in `public/textures/` derive from NASA Visible Earth / Blue Marble — see `public/textures/CREDITS.md`.
