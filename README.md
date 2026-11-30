# Terminal-Portfolio

## About The Project

A terminal-style portfolio. Type `help` for the list of commands.

Project is live: https://terminal-theme-resume.netlify.app/

![App Screenshot](./assets/image_scenery.png)
![App Screenshot](./assets/gif_scenery.png)

### Built With

* [HTML5](https://developer.mozilla.org/en-US/docs/Web/HTML) and vanilla JavaScript (`js/`)
* [Tailwind CSS](https://tailwindcss.com/) (3.4.1), compiled with [PostCSS](https://postcss.org/)
* [Last.fm API](https://www.last.fm/api) (the "recently played" widget in the page footer)
* [npm](https://www.npmjs.com/)

## Getting Started

```sh
npm install
npm run build   # one-shot: compile tailwind.css -> main.css and tailwind0.css -> main0.css
npm run dev     # same, but rebuild on change
```

The site is plain static files, so after building you can serve the folder with any
static server, for example `npx serve .`, and open `index.html`.

## Themes and CSS files

There are two themes. `index.html` redirects at random to one of them, and both are live pages:

| Page          | Stylesheet | Tailwind source |
| ------------- | ---------- | --------------- |
| `theme.html`  | `main.css`  | `tailwind.css`  |
| `theme0.html` | `main0.css` | `tailwind0.css` |

The `tailwind*.css` files are the sources; `main*.css` is generated output that is
committed because the site is deployed as-is (no build step on the host). After
changing a source file, `tailwind.config.js`, or any class names in the HTML/JS, run
`npm run build` and commit the regenerated `main*.css`.
