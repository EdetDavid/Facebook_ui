# Flexbook

Flexbook is an independent community feed demo. The current frontend lives in [`web/`](web/) and uses **React, TypeScript, and Tailwind CSS** with Vite. The earlier Django prototype remains in this repository as historical source.

## Run the rebuilt frontend

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. The feed supports posting, search, filters, likes, and comments. Demo data is stored in the current browser's local storage; there are no accounts or server-side posts in this frontend.

## Repository history and file counts

The repository was created in 2023. The rebuild was added in 2026. Most tracked files in the original prototype are third-party Bootstrap icons and copied static assets. Those files should not be described as user-generated source files. This rebuild does not establish that the repository has more than 1,000 user-generated files.
