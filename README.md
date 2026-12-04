# Metaverse Hero Section

A hero section for a personal site: a full-screen background image with a greeting, and a 3D avatar rendered with [three.js](https://threejs.org/) through [React Three Fiber](https://docs.pmnd.rs/react-three-fiber). A button cycles through the avatar's animations.

<p>
  <img alt="three.js" width="30px" src="https://global.discourse-cdn.com/standard17/uploads/threejs/original/2X/e/e4f86d2200d2d35c30f7b1494e96b9595ebc2751.png" />
  <img alt="React" width="30px" src="https://www.vectorlogo.zone/logos/reactjs/reactjs-icon.svg" />
  <img alt="TypeScript" width="30px" src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-plain.svg" />
</p>

Built with Vite, React 18, TypeScript, Tailwind CSS, `@react-three/fiber` and `@react-three/drei`.

## Getting started

Requires Node.js 18.18 or newer.

```bash
npm install
npm run dev
```

Then open the URL Vite prints (by default http://localhost:5173).

## Scripts

| Script            | What it does                                              |
| ----------------- | --------------------------------------------------------- |
| `npm run dev`     | Start the Vite dev server with hot reload                 |
| `npm run build`   | Type-check with `tsc`, then create a production build in `dist/` |
| `npm run preview` | Serve the production build locally                        |
| `npm run lint`    | Lint the code with ESLint                                 |
| `npm test`        | Run the unit tests once with Vitest                       |

CI (`.github/workflows/ci.yml`) runs install, lint, test and build on every push and pull request.

## The avatar

The model is `public/myavatar.glb`, loaded in `src/components/AvatarCanvas.tsx`. You can create an avatar with [Ready Player Me](https://readyplayer.me/) and get animations from [Mixamo](https://www.mixamo.com/). To use your own avatar, export a `.glb` that includes animations and replace `public/myavatar.glb` (or change the path passed to `useGLTF`). The background image is `public/hero-bck.webp`.

## Project layout

- `src/components/Hero.tsx` - greeting text and background
- `src/components/AvatarCanvas.tsx` - the 3D canvas, avatar and animation button
- `src/components/MyLoader.tsx` - loading indicator while the model downloads

## Resources

- [Mixamo](https://www.mixamo.com/)
- [Ready Player Me](https://readyplayer.me/)
