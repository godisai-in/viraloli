# Viraloli

Viraloli is a web app for learning to touch-type in Tamil. It teaches the Tamil keyboard layout through structured units and lessons, shows which keys and fingers to use, and tracks speed, accuracy and daily activity. The interface switches between English and Tamil.

> **Status:** in active development. Some features are only partly built; see [Known limitations](#known-limitations).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Free practice:** enter Tamil text and type it key by key, with live WPM, CPM and accuracy.
- **Visual keyboard:** an on-screen keyboard and hand guide for the next key.
- **Units and lessons:** each unit is designed as seven lessons and has seven collectible characters. Lessons 1–4 (intro video, new letters, practice on the unit's letters, practice on all unlocked letters) are implemented.
- **Profile:** activity heat map, streak and summary stats.
- **Accounts:** sign-up verified through Google, then login with Google or email and password.
- **PWA:** the built client is installable and precaches its static assets.

## Tech stack

| Area | Technology |
| --- | --- |
| Client | React 19, React Router 7, Vite 8 |
| Styling and UI | Tailwind CSS 4, Lucide icons, Recharts |
| HTTP and PWA | Axios, `vite-plugin-pwa` (Workbox) |
| Server | Node.js, Express 5 (CommonJS) |
| Database | MongoDB with Mongoose 9 |
| Authentication | JWT in HTTP-only cookies, Passport Google OAuth 2.0, bcryptjs |
| Media | Multer uploads, Sharp image processing, local disk or AWS S3 |

## Getting started

### Prerequisites

- **Node.js 20.19+ or 22.12+.** Older 20.x releases cannot build the client.
- **MongoDB**, either local or hosted.
- **Google OAuth 2.0 credentials**, needed for Google login and for signing up through the UI. Placeholder values are enough to start the server.

### 1. Clone

```bash
git clone https://github.com/godisai-in/viraloli.git
cd viraloli
```

If you don't have MongoDB, you can run it in Docker:

```bash
docker run -d --name viraloli-mongo -p 127.0.0.1:27017:27017 mongo:8
```

### 2. Configure and start the server

```bash
cd server
npm ci
cp .env.example .env
```

Edit `server/.env`:

- Set `URL`, for example `mongodb://127.0.0.1:27017/viraloli`.
- Give each of the three `JWT_*` keys its own long random value. `openssl rand -hex 32` generates one.
- Add `NODE_ENV=development`, so auth cookies also work over plain HTTP.
- Keep `PORT=3000`, because the client's API address is hardcoded to it.

For Google sign-in, register this redirect URI in the Google Cloud console:

```text
http://localhost:3000/api/auth/google/callback
```

### 3. Seed the database

**A new database must be seeded before anyone can sign up.** Sign-up needs the username bloom filter and Unit 1 to exist, and the repository has no seed script yet.

<details>
<summary>Minimal development seed script</summary>

Save this as `server/seed.js`. It is safe to run more than once.

```js
require("dotenv").config();
const mongoose = require("mongoose");
const bloomService = require("./services/bloomService");
const Bloom = require("./models/bloomModel");
const Unit = require("./models/unitModel");
const Lesson = require("./models/lessonModel");
const Character = require("./models/characterModel");
const mappings = require("./utils/keyMappings");

(async () => {
  await mongoose.connect(process.env.URL);

  if (!(await Bloom.findOne())) await bloomService.initializeBloomFilter();

  let unit = await Unit.findOne({ unitNumber: 1 });
  if (!unit) {
    const characters = {};
    for (let i = 1; i <= 7; i++) {
      characters[`character${i}`] = {
        nameEnglish: `Character ${i}`, nameTamil: `பாத்திரம் ${i}`,
        descriptionEnglish: "Sample", descriptionTamil: "மாதிரி",
        url: `units/U1/${i}.webp`,
      };
    }
    unit = await Unit.create({
      unitNumber: 1, unitNameEnglish: "Unit 1", unitNameTamil: "அலகு 1",
      unitDescriptionEnglish: "Vowels", unitDescriptionTamil: "உயிர் எழுத்துகள்",
      thumbnail: "units/U1/thumbnail.webp", characters,
    });
  }

  for (const name of ["அ", "ஆ", "இ", "ஈ", "உ", "ஊ"]) {
    if (!(await Character.findOne({ name })))
      await Character.create({ name, unlockLesson: 1, keyMap: mappings[name] });
  }

  const types = ["intro", "teach", "practise", "characters"];
  for (let i = 0; i < types.length; i++) {
    const lessonNumber = i + 1;
    if (await Lesson.findOne({ unitNumber: 1, lessonNumber })) continue;
    await Lesson.create({
      unitId: unit._id, unitNumber: 1, lessonNumber, type: types[i], required: false,
      headingEnglish: `Lesson ${lessonNumber}`, headingTamil: `பாடம் ${lessonNumber}`,
      descriptionEnglish: "Sample", descriptionTamil: "மாதிரி",
      videoUrlEnglish: "units/U1/introEnglish.mp4", videoUrlTamil: "units/U1/introTamil.mp4",
    });
  }

  console.log("Seed complete");
  await mongoose.disconnect();
})().catch((err) => { console.error(err); process.exit(1); });
```

</details>

From `server/`, run the seed and then start the API:

```bash
node seed.js
```

```bash
npm start
```

You should see `Server Running on port 3000` and `Connected to MongoDB`. If the server was already running when you seeded, restart it.

### 4. Start the client

In a second terminal, from the repository root:

```bash
cd client
npm ci
cp .env.example .env
npm run dev
```

Open <http://localhost:5173>. Every page except `/auth` needs a login.

### Local account without Google

The sign-up form requires Google, but the API does not check the `googleId` it receives. For local development you can create an account directly, then log in at `/auth` with the email and password:

```bash
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"username":"dev","fullName":"Dev User","email":"dev@example.com","password":"devpassword","googleId":"local-dev"}'
```

## Environment variables

### Server (`server/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | Yes | API port. Use `3000`. |
| `URL` | Yes | MongoDB connection string. |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID. The server won't start if it is empty. |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth client secret. |
| `FRONTEND_URL` | Yes | Client address used for OAuth redirects. It does not change CORS, which is hardcoded to port 5173. |
| `JWT_ACCESS_KEY` | Yes | Signs access tokens. |
| `JWT_REFRESH_KEY` | Yes | Signs refresh tokens. |
| `JWT_GOOGLE_KEY` | Yes | Signs the one-minute token used during Google sign-up. |
| `NODE_ENV` | No | With any value other than `development`, cookies are marked `Secure`. |
| `STORAGE_DRIVER` | No | `local` (default) or `s3`. |
| `AWS_REGION`, `AWS_BUCKET_NAME` | For S3 | S3 location. Credentials come from the standard AWS SDK provider chain. |

The last three rows are not in `server/.env.example`.

### Client (`client/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_BASE_URL` | Yes | API base URL including `/api`. Used for media and Google login links; other requests use the address in `client/src/api/axios.js`. |

## Scripts

| Directory | Command | Purpose |
| --- | --- | --- |
| `server` | `npm start` | Start the API with nodemon |
| `client` | `npm run dev` | Start the Vite dev server |
| `client` | `npm run build` | Build to `client/dist` |
| `client` | `npm run preview` | Serve the production build locally |
| `client` | `npm run lint` | Not working yet: there is no ESLint config |

There are no automated tests yet.

## Architecture

```mermaid
flowchart LR
    Browser["React client<br/>localhost:5173"]
    API["Express API<br/>localhost:3000/api"]
    DB[("MongoDB")]
    Google["Google OAuth"]
    Storage["Media storage<br/>local disk or S3"]

    Browser -->|"JSON + auth cookies"| API
    Browser -->|"images and video"| API
    API --> DB
    API <-->|"sign-in"| Google
    API --> Storage
```

### Server layers

Each request passes through **route → middleware → controller → service → model**:

- **Routes** define endpoints and attach middleware.
- **Middleware** handles authentication (`protectRoute`), roles (`authorizeRoute`), uploads and errors.
- **Controllers** validate input and shape responses.
- **Services** hold database queries and business logic.
- **Models** define the Mongoose schemas.

### Client

`App.jsx` wraps the routes in providers for authentication, theme and language. Theme and language are saved in `localStorage`.

| Route | Page |
| --- | --- |
| `/` | Free typing practice |
| `/auth` | Login and sign-up |
| `/units` | Current unit and its lessons |
| `/units/:unitNumber/:lessonNumber` | A lesson |
| `/profile/:username` | User profile |

### Typing engine

A Tamil letter often takes several key presses, so text is split into *units*, each with its expected key sequence:

1. `getMappings` splits text into the longest letters found in `keyMappings.js`.
2. `TypeEngine` captures key events and calculates the metrics.
3. `Engine` compares each press, including modifiers, with the expected key.
4. `Keyboard` and `Hand` show the next key.

WPM counts five correct keystrokes as one word. Presses are matched by physical key position (`KeyboardEvent.code`), so no Tamil input method is needed while typing. `getMappings.js` and `keyMappings.js` exist in both `client/src/utils` and `server/utils`; keep the copies in sync.

### Authentication

1. For sign-up, Google verifies the email and the server redirects back with a one-minute token. The user then picks a username and password.
2. Login sets `access_token` and `refresh_token` as HTTP-only, `SameSite=Strict` cookies. Both last 15 days.
3. On a `401`, the Axios interceptor refreshes the access token once and retries the waiting requests.

A **bloom filter** stored in MongoDB speeds up username checks: a definite "not taken" skips the user lookup, and a possible match is confirmed against the database.

### Data model

| Model | Purpose |
| --- | --- |
| `User` | Account, role (`user` or `admin`) and Google ID |
| `Unit` | Bilingual unit details and seven collectible characters |
| `Lesson` | Content and requirements for one lesson in a unit |
| `Characters` | Tamil letters, their key sequences and unlocking unit |
| `Words` | Practice words, unlocked with their latest letter |
| `Progress` | Per-user, per-unit results and unlocked characters |
| `DailySession` | XP per user per UTC day |
| `UserStats` | Streaks and totals |
| `BloomFilter` | Username filter |
| `Game` | Placeholder for game lessons |

`unlockLesson` on letters and words is compared with the **unit** number when lessons are generated.

### Media storage

`server/utils/storage` selects the local or S3 driver using `STORAGE_DRIVER`. Images are resized to fit 1024×1024 and converted to WebP. Local files live in `server/uploads` and are served from `/api/uploads`. With S3, uploads go to the bucket, but the client still loads media from `/api/uploads`, so serving from S3 needs extra work.

## API reference

All paths start with `/api`. "Login" means a valid `access_token` cookie is required.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/signup` | Public | Create an account |
| POST | `/auth/login` | Public | Log in with email and password |
| POST | `/auth/refresh-token` | Refresh cookie | Issue a new access token |
| GET | `/auth/google?flow=login\|signup` | Public | Start Google OAuth |
| GET | `/auth/google/callback` | Google | OAuth callback |
| POST | `/auth/google/verify` | Public | Read the temporary sign-up token |
| GET | `/user/check-username/:username` | Public | Check username availability |
| GET | `/user/user-data/me` | Login | Current user |
| GET | `/unit/all` | Public | List units |
| POST | `/unit/add` | Public \* | Create a unit |
| GET | `/lesson/:unitNumber/:lessonNumber` | Public | Lesson with generated content |
| POST | `/lesson/add` | Public \* | Create a lesson |
| GET | `/character/all`, `/words/all` | Public | List all |
| GET | `/character/all/lesson/:unlockLesson`, `/words/all/lesson/:unlockLesson` | Public | List those unlocked so far |
| GET | `/character/all/lesson/only/:unlockLesson`, `/words/all/lesson/only/:unlockLesson` | Public | List those from one level only |
| POST | `/character/add`, `/words/add` | Public \* | Create a letter or word |
| POST | `/character/random`, `/words/random` | Public | Generate practice text |
| GET | `/progress/current` | Login | Latest unit progress |
| GET | `/progress/:userId/:unitId` | Public \* | Progress for a user and unit |
| POST | `/progress` | Broken | Save a lesson result |
| POST | `/session/add-xp` | Login | Add XP and update the streak |
| GET | `/session/week/:userId` | Login | This week's activity |
| GET | `/session/year/:username` | Login | Past year's activity and stats |
| GET | `/session/:username/:year` | Login | Activity for one year |
| POST, DELETE | `/upload/unit/:unitNumber` | Login \* | Upload unit images, or delete all the unit's media |
| POST, DELETE | `/upload/unit/:unitNumber/intro` | Login \* | Upload or delete intro videos |
| POST | `/bloom/init` | Admin | Broken; use the seed script |

\* These endpoints have weaker access control than they should; see [Known limitations](#known-limitations).

## Project structure

```text
viraloli/
├── client/
│   ├── public/            Static icons
│   └── src/
│       ├── api/           Axios instance and token refresh
│       ├── context/       Auth, language and theme providers
│       ├── pages/         Auth, lessons, profile, practice and units
│       ├── typeEngine/    Typing engine, keyboard and hand guide
│       └── utils/         Tamil key mappings
└── server/
    ├── config/            MongoDB and Passport setup
    ├── controllers/       Request handlers
    ├── middleware/        Auth, roles, uploads and errors
    ├── models/            Mongoose schemas
    ├── routes/            API routes
    ├── services/          Business logic
    ├── socket/            Express app and Socket.IO setup
    ├── uploads/           Media for units 1 and 2
    ├── utils/             Tokens, key mappings and storage drivers
    └── server.js          Entry point
```

## Known limitations

**Fix before deploying**

- Units, lessons, letters and words can be created without logging in, and any logged-in user can upload or delete unit media. These should be admin-only.
- Any user's progress can be read without logging in, and `/session/add-xp` accepts any `userId`.
- Error responses include stack traces.
- The API address and CORS origins are hardcoded to localhost.

**Not working yet**

- `POST /progress` fails, so lesson results are not saved. The client doesn't call it yet either.
- `POST /bloom/init` fails; use the seed script.
- Google login redirects to `/profile`, which has no matching page. The login itself succeeds, so open `/` to continue.
- Free practice crashes on text containing characters without a key mapping, such as English letters.
- Lessons 5–7 are placeholder screens. The lesson 5 API also fails once a word exists for that unit.
- The accuracy and speed chart on the profile page shows sample data.
- Socket.IO is set up but not attached to the running server.
- There is no logout endpoint.

## Contributing

1. Create an issue describing the work.
2. Create a branch from `main` named `<type>/<issue-number>-<short-name>`, for example `feature/12-logout` or `bugfix/15-lesson-progress`.
3. Make your change, and check that `npm run build` succeeds in `client`.
4. Commit using [Conventional Commits](https://www.conventionalcommits.org/), for example `feat: add logout endpoint`.
5. Open a pull request describing what changed and how you tested it.

Do not use emojis in commit messages or descriptions.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

Released under the [MIT License](LICENSE).
