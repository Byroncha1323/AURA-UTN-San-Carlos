# AURA - clone and run guide

## Requirements

- Node.js 20 or newer.
- Git.
- SQL Server only for the real database mode.

## Demo mode

```bash
git clone --branch public-release https://github.com/Byroncha1323/AURA-UTN-San-Carlos.git
cd AURA-UTN-San-Carlos
npm install
npm --prefix server install
copy server\.env.demo.example server\.env
npm --prefix server start
npm run dev
```

Open:

```text
http://127.0.0.1:5173/
```

Demo account:

```text
admin@utn.ac.cr
AdminUTN#2026
```

On Windows, `INICIAR-DEMO.bat` performs the setup and opens the API and web
servers in separate windows.

## Checks

```bash
npm run check
```

The command runs the comment audit, ESLint, the Vite build and the server tests.

## Production mode

Create `server/.env` with real SQL Server values and use a long random
`JWT_SECRET`. Do not commit `.env`, passwords, tokens or private keys.

The demo stores changes in memory. Data is reset when the API stops.
