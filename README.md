## Project Introduction

This project is a imitation of the [Honor Official Website Homepage](https://www.honor.com/global/magic-os-7/) website.

## Technical Stack

* React
* Gsap
* TypeScript

## Run

Start the project

```
npm install
```

```
npm run dev
```

The dev server listens on http://localhost:3030 (see `vite.config.ts`).

Build the Project

```
npm run build
```

Preview the production build locally (after `npm run build`)

```
npm run preview
```

## Preview

![alt](./preview/home.png)

## Assets and licensing

This repository is a **non-commercial study / learning project** that imitates the [Honor Official Website Homepage](https://www.honor.com/global/magic-os-7/). It is not affiliated with, endorsed by, or sponsored by Honor, and it is not intended for commercial use or redistribution.

* **Media (images, videos, logos).** Everything under `src/assets/` and `public/honor.svg` (product renders, key visuals, the Honor logo, and the `.mp4` clips) was taken from, or recreated after, the public honor.com page. These files and the "Honor" / "MagicOS" names and marks remain the property of their respective owners (Honor Device Co., Ltd.). No licence is granted for them by this repository, and they have not been relicensed. The original upstream URLs were not recorded when the files were added.
* **Videos.** The `.mp4` files in `src/assets/section-connect/` and `src/assets/section-tvc/` were re-encoded (H.264, up to 1280px wide, 30 fps, audio stripped) to keep every tracked video under about 1 MB. They are derived from the original honor.com clips and carry the same ownership.
* **Fonts.** `public/font/HYQiHei-50S.woff` and `public/font/HYQiHei-70S.woff` are **HYQiHei**, a commercial typeface by Hanyi (HanYi Fonts) that honor.com uses. It is **not** freely licensed, and this repository holds no licence for it. Obtain a licence from the foundry before using it in anything other than private study, or replace it with a freely licensed font.
* **Code.** The original source code in this repository (React, GSAP, TypeScript, SCSS) is the author's own study code. Third-party libraries keep their own licences (see `package.json`).

If you are a rights holder and want any asset removed, please open an issue.
