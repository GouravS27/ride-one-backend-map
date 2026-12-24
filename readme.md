# Captain Service (Authentication)

A Node.js / Express microservice that manages captain (driver) accounts. It handles registration with vehicle details, login, and session management using short-lived JWT access tokens and long-lived, database-backed refresh tokens.

## Features

- Captain registration with validation and bcrypt password hashing
- Vehicle details captured at signup, with duplicate registration number detection
- Login with JWT access token (15 min) and refresh token (7 days)
- Refresh token stored in an `httpOnly`, `secure`, `sameSite=strict` cookie
- Refresh tokens are hashed (bcrypt) before being stored in the database
- Token refresh with refresh token rotation
- Per-device session tracking (IP address and user agent)
- Logout from the current session or from all sessions
- Consistent JSON error responses

## Tech Stack

| Purpose            | Library                |
| ------------------ | ---------------------- |
| Web framework      | Express                |
| Database / ODM     | MongoDB / Mongoose     |
| Password hashing   | bcryptjs               |
| Tokens             | jsonwebtoken           |
| Cookie parsing     | cookie-parser          |

## Project Structure

```
.
├── controllers/
│   └── auth.controller.js    # register, login, getMe, refreshToken, logout, logoutAll
├── routes/
│   └── auth.routes.js        # Express router for auth endpoints
├── models/
│   ├── captain.model.js      # Captain schema (includes vehicle details)
│   └── session.model.js      # Captain session schema (refresh token store)
├── configs/
│   └── config.js             # Environment configuration
└── README.md
```

## Prerequisites

- Node.js v18 or higher
- A running MongoDB instance
- ES modules enabled (`"type": "module"` in `package.json`)

## Installation

```bash
npm install express mongoose bcryptjs jsonwebtoken cookie-parser
```

## Configuration

The controller reads its secrets from `configs/config.js`. Provide these values (typically via environment variables):

| Variable               | Description                                  |
| ---------------------- | -------------------------------------------- |
| `ACCESS_TOKEN_SECRET`  | Secret used to sign access tokens            |
| `REFRESH_TOKEN_SECRET` | Secret used to sign refresh tokens           |
| `MONGO_URI`            | MongoDB connection string                    |
| `PORT`                 | Port the service listens on (e.g. `3002`)    |

Example `.env`:

```env
PORT=3002
MONGO_URI=mongodb://localhost:27017/captain-service
ACCESS_TOKEN_SECRET=change-me-access
REFRESH_TOKEN_SECRET=change-me-refresh
```

> Use long, random, and different values for the two secrets in production, and don't reuse the secrets from the user service.

## Wiring Up the Router

Mount the auth router in your app and make sure `cookie-parser` and JSON body parsing are enabled, since the refresh and logout endpoints read `req.cookies`:

```javascript
import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes.js";

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use("/auth", authRouter);
```

The examples below assume the router is mounted at `/auth`. Behind the API gateway, requests go through the `/captain` prefix (for example `POST /captain/auth/login`).

## API Reference

All endpoints use `POST`.

| Endpoint              | Auth required          | Description                              |
| --------------------- | ---------------------- | ---------------------------------------- |
| `/auth/register`      | None                   | Create a new captain account             |
| `/auth/login`         | None                   | Log in and receive tokens                |
| `/auth/get-me`        | Bearer access token    | Get the current captain's profile        |
| `/auth/refresh-token` | Refresh token cookie   | Issue a new access and refresh token     |
| `/auth/logout`        | Refresh token cookie   | Revoke the current session               |
| `/auth/logout-all`    | Refresh token cookie   | Revoke all of the captain's sessions     |

All error responses share this shape:

```json
{ "message": "Description of the error" }
```

### `POST /auth/register`

**Body**

```json
{
  "fullName": "Ravi Kumar",
  "email": "ravi@example.com",
  "password": "supersecret123",
  "phoneNumber": "+911234567890",
  "vehicle": {
    "type": "car",
    "model": "Swift Dzire",
    "color": "White",
    "registrationNumber": "KA01AB1234",
    "city": {
      "type": "Bengaluru"
    }
  }
}
```

| Field                        | Required | Notes                                           |
| ---------------------------- | -------- | ----------------------------------------------- |
| `fullName`                   | Yes      | Trimmed                                         |
| `email`                      | Yes      | Trimmed and lowercased; must be unique          |
| `password`                   | Yes      | Minimum 8 characters                            |
| `phoneNumber`                | No       | Trimmed                                         |
| `vehicle.type`               | Yes      | Vehicle category                                |
| `vehicle.model`              | No       | Trimmed                                         |
| `vehicle.color`              | No       | Trimmed                                         |
| `vehicle.registrationNumber` | No       | Trimmed and uppercased; must be unique if given |
| `vehicle.city.type`          | No       | Trimmed                                         |

**Responses**

| Status | Meaning                                                                    |
| ------ | -------------------------------------------------------------------------- |
| `201`  | Captain registered successfully                                            |
| `400`  | Missing fields, short password, or duplicate email or registration number  |
| `500`  | Server error                                                               |

**Success response**

```json
{
  "message": "Captain registered successfully",
  "captain": {
    "id": "665f1c...",
    "fullName": "Ravi Kumar",
    "email": "ravi@example.com",
    "phoneNumber": "+911234567890",
    "vehicle": {
      "type": "car",
      "model": "Swift Dzire",
      "color": "White",
      "registrationNumber": "KA01AB1234",
      "city": { "type": "Bengaluru" }
    }
  }
}
```

### `POST /auth/login`

**Body**

```json
{
  "email": "ravi@example.com",
  "password": "supersecret123"
}
```

**Responses**

| Status | Meaning                                         |
| ------ | ----------------------------------------------- |
| `200`  | Logged in; refresh token cookie is set          |
| `400`  | Missing fields, unknown captain, or wrong password |
| `500`  | Server error                                    |

**Success response**

```json
{
  "message": "Captain logged in successfully",
  "captain": {
    "id": "665f1c...",
    "fullName": "Ravi Kumar",
    "email": "ravi@example.com",
    "phoneNumber": "+911234567890",
    "vehicle": { "type": "car", "model": "Swift Dzire", "color": "White", "registrationNumber": "KA01AB1234", "city": { "type": "Bengaluru" } }
  },
  "accessToken": "<jwt>"
}
```

The refresh token is returned only as an `httpOnly` cookie named `refreshToken`.

### `POST /auth/get-me`

Returns the profile of the authenticated captain.

**Headers**

```
Authorization: Bearer <accessToken>
```

**Responses**

| Status | Meaning                                  |
| ------ | ---------------------------------------- |
| `200`  | Captain found                            |
| `401`  | Access token missing, invalid, or expired |
| `404`  | Captain not found                        |

### `POST /auth/refresh-token`

Reads the `refreshToken` cookie, validates it against the stored session, and issues a new access token along with a rotated refresh token cookie.

**Responses**

| Status | Meaning                                    |
| ------ | ------------------------------------------ |
| `200`  | Returns a new `accessToken`                |
| `401`  | Refresh token missing, invalid, or expired |

### `POST /auth/logout`

Revokes the current session and clears the `refreshToken` cookie.

**Responses**

| Status | Meaning                                    |
| ------ | ------------------------------------------ |
| `200`  | Logged out                                 |
| `401`  | Refresh token missing, invalid, or expired |

### `POST /auth/logout-all`

Revokes every active session for the captain and clears the cookie.

**Responses**

| Status | Meaning                                    |
| ------ | ------------------------------------------ |
| `200`  | Logged out from all sessions               |
| `401`  | Refresh token missing, invalid, or expired |

## Authentication Flow

```
Client                                   Server
  │  POST /auth/login                      │
  │───────────────────────────────────────▶│  verify password
  │                                        │  create session (hashed refresh token)
  │◀───────────────────────────────────────│  accessToken (body) + refreshToken (cookie)
  │                                        │
  │  Authorization: Bearer <accessToken>   │
  │───────────────────────────────────────▶│  protected requests (15 min)
  │                                        │
  │  POST /auth/refresh-token (cookie)     │
  │───────────────────────────────────────▶│  verify + rotate refresh token
  │◀───────────────────────────────────────│  new accessToken + new cookie
  │                                        │
  │  POST /auth/logout (cookie)            │
  │───────────────────────────────────────▶│  revoke session, clear cookie
```

Tokens carry a `captainId` claim (not `userId`), so tokens issued by the user service can't be used here and vice versa.

## Data Models

### Captain

| Field                        | Type   | Notes                         |
| ---------------------------- | ------ | ----------------------------- |
| `fullName`                   | String |                               |
| `email`                      | String | Unique, lowercased            |
| `password`                   | String | bcrypt hash                   |
| `phoneNumber`                | String | Optional                      |
| `vehicle.type`               | String | Required                      |
| `vehicle.model`              | String | Optional                      |
| `vehicle.color`              | String | Optional                      |
| `vehicle.registrationNumber` | String | Unique, uppercased            |
| `vehicle.city`               | Object | Contains the `type` field     |

### Captain Session

| Field                | Type     | Notes                                 |
| -------------------- | -------- | ------------------------------------- |
| `captainId`          | ObjectId | Reference to the captain              |
| `refreshTokenHashed` | String   | bcrypt hash of the refresh token      |
| `ip`                 | String   | Client IP at login                    |
| `userAgent`          | String   | Client user agent at login            |
| `revoked`            | Boolean  | `true` after logout                   |

## Security Notes

- Passwords are hashed with bcrypt (cost factor 12) and never returned in responses.
- Refresh tokens are stored only as bcrypt hashes, so a database leak does not expose usable tokens.
- The refresh cookie is `httpOnly`, `secure`, and `sameSite=strict`. Because `secure` is set, browsers will only send it over HTTPS (localhost is generally exempt in modern browsers).
- Refresh tokens are rotated on every refresh.
- Duplicate key errors from MongoDB (`11000`) are translated into a `400` response.

## Known Limitations

- Session lookup uses only `captainId` and `revoked: false`. With several active sessions for one captain (multiple devices), the wrong session may be matched during refresh and logout, causing valid tokens to be rejected.
- The `catch` blocks in `refresh-token`, `logout`, and `logout-all` return `401` for every error, including database failures, which hides real server errors.
- Login distinguishes between "Captain does not exist" and "Invalid password", which allows account enumeration.
- The `500` responses from `register` and `login` include `error.message`, which can leak internal details in production.
- The nested `vehicle.city.type` field name may clash with Mongoose's reserved `type` keyword depending on how the schema is declared. Renaming it (for example to `vehicle.city.name`) avoids the ambiguity.
- The vehicle registration check happens before the insert, so two simultaneous signups can race; the unique index is what actually guarantees uniqueness.

## Suggested Improvements

- Extract access token verification into an auth middleware
- Add input validation with `zod` or `joi`
- Add rate limiting on `/login` and `/register`
- Add a TTL index on sessions to auto-expire old records
- Add captain availability and live location endpoints for ride matching
- Add automated tests (Jest and Supertest)

## License

MIT