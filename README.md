# Glider Transition

A WebGL image-gallery demo with animated page transitions. A grid of images on the home page
is rendered as textured planes in a three.js scene; clicking one morphs it into its detail
page using custom GLSL shaders (vertex wave and displacement effects) driven by GSAP, with smooth
scrolling and route animations.

Live demo: https://transition-glider.netlify.app/ (please do not overuse it)

## Built with

- [React](https://react.dev/) 18 and [Vite](https://vitejs.dev/)
- [three.js](https://threejs.org/), [@react-three/fiber](https://docs.pmnd.rs/react-three-fiber) and [@react-three/drei](https://github.com/pmndrs/drei)
- [GSAP](https://gsap.com/) and [Framer Motion](https://www.framer.com/motion/)
- [React Router](https://reactrouter.com/) and [Zustand](https://zustand-demo.pmnd.rs/)
- [Tailwind CSS](https://tailwindcss.com/)

## Getting started

```sh
npm install
npm run dev       # start the Vite dev server
npm run build     # production build into dist/
npm run preview   # serve the production build locally
npm run lint      # ESLint
```

## Project layout

- `src/canvas/` - three.js scene, meshes for the home, transition and detail views
- `src/canvas/shaders/` - GLSL vertex/fragment shaders (as JS strings)
- `src/pages/`, `src/components/` - routes and DOM UI
- `src/hooks/useSmoothScroll.jsx` - smooth scrolling
- `src/data.js` - gallery items

## Credits

Gallery images (`src/assets/images/`), the displacement map, the `SuisseIntlM` font and the
shaders were collected for this learning project and their original sources were not
recorded in the repository, so they cannot be attributed here. If you know the source of
an asset, please open an issue or PR so it can be credited properly; assets remain the
property of their respective authors.
