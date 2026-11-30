## 🚀 Project using Clean Architecture recommend by Google Developer
This guide encompasses best practices and recommended architecture for building robust, high-quality apps
- [Guide to app architecture (Google Developers)](https://developer.android.com/topic/architecture?continue=https%3A%2F%2Fdeveloper.android.com%2Fcourses%2Fpathways%2Fandroid-architecture%3Fhl%3Dvi%23article-https%3A%2F%2Fdeveloper.android.com%2Ftopic%2Farchitecture)
## Introduction
This sample demonstrates how one can

- Setup base architecture of React Native app using Clean Architecture
- Use dependency injection for layers separation
- Make api calls using Axios plugin.

```
├── common
|   ├── di (injection tokens)
|   └── helper
├── data
|   ├── config
|   ├── datasources
|   ├── gateway
|   ├── helper
|   ├── mappers
|   ├── models
|   └── repositories
├── di (dependency injection container)
├── domain
|   ├── entities
|   ├── repositories
|   └── usecases
└── presentation
    ├── components
    ├── features
    └── providers
```

## Getting started

Requires Node 18+ and the React Native [environment setup](https://reactnative.dev/docs/set-up-your-environment) for the platform you target.

```bash
npm install --legacy-peer-deps   # or `npm ci --legacy-peer-deps` for a clean, locked install
cp .env.example .env             # then set PIXABAY_API_KEY (see Configuration)
cd ios && bundle install && bundle exec pod install && cd ..   # iOS only
npm run android                  # or: npm run ios
```

Other scripts: `npm start` (Metro), `npm test` (jest), `npm run typecheck` (`tsc --noEmit`), `npm run lint`.

#### Dependencies
- [Axios](https://github.com/axios/axios) : http client
- [Styled-components](https://github.com/styled-components/styled-components) : styled-components
- [Inversify](https://github.com/inversify/InversifyJS) : dependency injection

# Module Structure

```
presentation  ->  domain  <-  data
(UI, hooks)       (use cases,   (repositories impl,
                   entities,     data sources,
                   repository    gateways)
                   interfaces)
```

Dependencies point inwards: both `presentation` and `data` depend on `domain`, and `domain` depends on neither. `di` wires the implementations to the interfaces.

There are 3 main modules to help separate the code. They are Data, Domain, and Presentation.

- **Data** contains Local Storage, APIs, Data objects (Request/Response object, DB objects), and the repository implementation.

- **Domain** contains UseCases, Domain Objects/Models, and Repository Interfaces

- **Presentation** contains UI, View Objects, Widgets, etc. Can be split into separate modules itself if needed. For example, we could have a module called Device handling things like camera, location, etc.


# Package structure
- Using modular architecture to architect the app per feature to be easier and more readable and isolate the feature from each other

# Repository
- Bridge between Data layer and Domain layer
- Connects to data sources and returns mapped data
- Data sources include DB and Api

# UseCase
- Responsible for connecting to repository to retrieve necessary data. returns a Stream that will emit each update.
- This is where the business logic takes place.
- Returns data downstream.
- Single use.
- Lives in Domain (No Platform dependencies. Very testable).

# Presentation (Holder)
- Organizes data and holds View state.
- Talks to use cases.

# Presentation (View)
- View,updates UI

#### Configuration
The photo list uses the [Pixabay API](https://pixabay.com/api/docs/). The key is not stored in the repository:
```
cp .env.example .env   # then set PIXABAY_API_KEY
npx react-native start --reset-cache
```
`PIXABAY_API_KEY` is read by `babel.config.js` (from `.env` or the shell) and inlined at bundle time.

`getAppConfig()` picks the environment from `__DEV__`: development builds use the `Dev` config, release bundles the `Production` one. Dev can point at a local mock or proxy through the optional `API_ENDPOINT` variable; Production always uses `https://pixabay.com/api/`.
