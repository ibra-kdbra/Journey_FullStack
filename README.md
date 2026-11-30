# LeetCode Clone

This project is a clone of LeetCode, built with a tech stack of Next.js, Firebase, React, TypeScript, and Tailwind CSS. It also uses several important libraries for various functionalities.

## Tech Stack

<div align="left">
<img width="12" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nextjs/nextjs-original.svg"  height="40" alt="next.js logo" />
<img width="12" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg" height="40" alt="typescript logo"  />
<img width="12" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" height="40" alt="react logo"  />
<img width="12"/>
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" height="40" alt="tailwindCss logo" />
<img width="12" />
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/firebase/firebase-plain-wordmark.svg" height="40" alt="firebase logo"  />  
  
</div>

## Libraries

- [**react-firebase-hooks**](https://github.com/CSFrequency/react-firebase-hooks): A set of reusable React hooks for Firebase.

- [**Recoil**](https://recoiljs.org/docs/introduction/core-concepts/): A state management library for React.

- [**react-toastify**](https://www.npmjs.com/package/react-toastify): Allows you to add notifications to your app with ease.

- [**react-confetti**](https://www.npmjs.com/package/react-confetti): Uses the canvas element to create a variety of confetti effects.

- [**react-icons**](https://react-icons.github.io/react-icons/): Include popular icons in your React projects easily with react-icons.

- [**react-split**](https://www.npmjs.com/package/react-split): React wrapper for Split.js.

- [**react-youtube**](https://www.npmjs.com/package/react-youtube): A React component for playing YouTube videos.

## Implementation

<div align="center">
<img src="./public/tep.png"
     alt="markdown-image"
     style="float: left; margin-right: 10px;" />
</div>

## Getting Started

Requires Node.js 18.17 or newer (Next.js 14).

```bash
npm install
cp .env.example .env.local   # then fill in your Firebase values, see below
npm run dev
```

then open `http://localhost:3000`.

### Scripts

| Command         | What it does                       |
| --------------- | ---------------------------------- |
| `npm run dev`   | Start the Next.js dev server       |
| `npm run build` | Production build                   |
| `npm start`     | Serve the production build         |
| `npm run lint`  | Run `next lint`                    |

## Firebase setup

The app needs a Firebase project for authentication and for storing users and problem like/dislike counters.

1. Create a project in the [Firebase console](https://console.firebase.google.com/) and add a **Web app** to it.
2. Copy the web app's config values into `.env.local` (template: `.env.example`):

   | Variable | Firebase config field |
   | -------- | --------------------- |
   | `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
   | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
   | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |

   `.env*.local` is git-ignored, so your values are not committed. On a hosting provider, set the same variables in its environment settings.
3. **Authentication**: enable the **Email/Password** sign-in provider.
4. **Firestore**: create a Firestore database, then publish the security rules from [`firestore.rules`](./firestore.rules) (Firestore > Rules, or `firebase deploy --only firestore:rules`). The rules only let a signed-in user read/update their own `users/{uid}` document and change a problem's `likes`/`dislikes` counters by at most 1.
5. **Seed the `problems` collection**: clients cannot create problem documents, so add one document per problem in the console (document id = problem id, e.g. `two-sum`) with the fields `id`, `title`, `difficulty`, `category`, `order`, `likes` (0), `dislikes` (0) and optionally `videoId`. The values to use are in [`src/mockProblems/problems.ts`](./src/mockProblems/problems.ts). The problem statements and test handlers themselves live in `src/utils/problems/`.

To run `npm run build` without a real project (e.g. in CI), set the six variables to any placeholder value.
