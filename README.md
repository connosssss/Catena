# Catena

### About
Catena is a study app that answers questions using your own course files. You make a course, upload things like slides, notes, and past exams, and then ask for explanations, practice problems, or quizzes based on them. Answers link back to the part of the file they came from, and show when something wasn't in your files and had to be filled in by the AI. It can also turn a course into a concept map that shows how its main ideas connect, which can be exported to Obsidian.

The site is made with React, TypeScript, and Tailwind CSS, and the API is written in Rust and runs on Cloudflare Workers. It uses Neon for the database and sign in, Cloudflare R2 for storing files, and Gemini for the AI. Files are read in the browser using Rust compiled to WebAssembly, PDF.js, and Tesseract.

### How to Install and Run

Start off by making sure you have [Node.js](https://nodejs.org) (22.19 or newer), [Rust](https://rustup.rs), and [wasm-pack](https://github.com/wasm-bindgen/wasm-pack) installed, then run these commands

```bash
git clone https://github.com/connosssss/Catena.git
cd Catena
rustup target add wasm32-unknown-unknown
npm install --prefix web
npm install --prefix crates/api
```

After, make a .env file in the root of the project, declaring these variables
```bash
DATABASE_URL=
CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_DB=${DATABASE_URL}
NEON_AUTH_URL=
R2_ENDPOINT=https://<your account id>.r2.cloudflarestorage.com
R2_REGION=auto
R2_BUCKET=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
GEMINI_API_KEY=
```
---
Next, you will need to make a project on [Neon](https://neon.com) and turn on Auth for it. Then, set the database's connection string and the Auth URL in the env file. To set up the tables, run the files from the `schema` folder in Neon's SQL Editor in this order: `courses`, `sources`, `chunks`, `conversations`, `messages`, `file_concepts`, `course_links`, `artifacts`, `deleted_files`

For storing files, make an R2 bucket on [Cloudflare](https://www.cloudflare.com) and an R2 API token that can read and write to it, then set the bucket name, account ID, and keys in the env file. While you're there, make sure to add this as the CORS policy in the bucket's settings so that files can be uploaded from the browser
```json
[
  {
    "AllowedOrigins": ["http://localhost:5173"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type"]
  }
]
```

To get the Gemini API key, you can make one on [Google AI Studio](https://aistudio.google.com) and paste it into the env file

Then finally, run the API using `npm run dev` in the `crates/api` folder, and the site using `npm run dev` in the `web` folder in another terminal. Once both are running, open http://localhost:5173


##### Warning
The first start will take a few minutes since the Rust code has to compile

Asking questions and making concept maps won't work if your Gemini API key hits its usage limit, however you can still open your files and search them by keyword
