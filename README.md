# Darkroom: an AI creative agent on the fal Agent SDK

## Version 1
1. Prompt box with examples
2. Thread with agent text and task progress (polled), image and video results
3. Questions and approvals
4. Attach a file (under 4 MB) or link, and "Edit this" on results
5. Chat history (saved in the browser)
6. Errors, retry and cancel

## Version 2, in priority order
1. Login: history on every device, and per-user spending limits
2. Large uploads: people can edit their own longer videos
3. Model selection: control over cost and style
4. Saved skills: repeat a recipe in one click
5. OpenUI forms, audio and 3D polish: richer input and output

## Changes for the test key
Images only, a model picker for four text-to-image models, approval before every generation, and a password on the whole app.
The model choice is sent to the agent as a preference and instruction; the SDK does not offer a hard model allowlist that I found.
Set `APP_USER` and `APP_PASSWORD` as well as `FAL_KEY`. Video upload and video generation are removed.

## Run
Needs Node 22.22+ and a fal key with the AGENT preset.

    npm install
    cp .env.example .env.local   # set FAL_KEY
    npm run dev                  # http://localhost:3000

## How it works
Browser (`app/page.tsx`) calls our server (`app/api`), which holds the key and calls fal.
A request creates a response, and the browser checks it every 1.5s until it finishes or asks a question.
