# React S.O.L.I.D Principles for writing clean code

![SOLID Principles](./src/assets/solid-principles.png)

- SRP: Single Responsibility Principle
- OCP: Open-Closed Principle
- LSP: Liskov Substitution Principle
- ISP: Interface Segregation Principle
- DIP: Dependency Inversion Principle

## Code

This directory has examples for every principle implemented in React:

- `src/principles/` - simple demos (`srp`, `OCP`, `LSP`, `ISP`, `DIP`), each with a `bad` and a `good` version.
- `src/advanced/` - larger demos (`SRP`, `OCP`, `LSP`, `ISP`, `DIP`) with the same bad/good structure.
- `src/di/` - a small dependency-injection example: `ServicesProvider`, `useProductRepository`, a Fake Store API repository and an in-memory one. `App.tsx` mounts it with `ProductListDemo`; unit tests in `tests/di/` swap in the in-memory repository.

## Running

Requires Node 22 and npm (the lockfile is `package-lock.json`).

```bash
npm ci
npm run dev
```

Other scripts: `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`.

## Switching demos

Uncomment the component you want to see in `src/App.tsx` (and comment out the others):

```tsx
function App() {
  return (
    <div className="flex min-w-full h-full justify-center items-center p-8">
      {/* simple SOLID principles */}
      {/* <SRP /> */}
      {/* <OCP /> */}
      {/* <LSP /> */}
      {/* <ISP /> */}
      {/* <DIP /> */}

      {/* advanced SOLID principles */}
      {/* <SRP_ADVANCED/> */}
      {/* <DIP_ADVANCED/> */}

      {/* dependency injection container (src/di) */}
      <ServicesProvider>
        <ProductListDemo />
      </ServicesProvider>
    </div>
  );
}
```

## Endpoints

Base URLs are read from Vite env vars; copy `.env.example` to `.env.local` to override them.

| Variable | Default | Used by |
| --- | --- | --- |
| `VITE_FAKESTORE_API_URL` | `https://fakestoreapi.com` | `src/di` (real public API) |
| `VITE_AUTH_API_URL` | `http://localhost:3000` | `src/principles/DIP` login demos |
| `VITE_PROFILE_API_URL` | `http://localhost:9000` | `src/advanced/SRP` demos |
| `VITE_FEEDBACK_API_URL` | `http://localhost:9000/feedback` | `src/advanced/DIP` demos |

The localhost endpoints are placeholders: this repo ships no server, so those demos only illustrate the code structure and their requests will fail unless you run your own backend.
