# Jarvis 2.0

A voice-run control room for the browser. Say or type something, and the glowing core turns into what Jarvis is talking about:
revenue becomes a city, visitors a globe, servers become racks. It finds a failed deploy, asks you, and rolls it back.

Built with React, TypeScript, Three.js and GSAP.

## Run it

```bash
npm install
npm run dev
```

## Controls

- **Space**, or a click on the core: wake Jarvis
- **Type, or press the microphone:** `update`, `revenue`, `visitors`, `servers`, `stand down`
- **Esc:** fold everything away
- Type `break it` before a rollback to see one that stops half way

The microphone uses the browser's speech recognition (Chrome, Edge, Safari).

## Make it yours

| What | Where |
| --- | --- |
| Colours: six looks, or add your own | `look` in `src/main.tsx`, `src/jarvis/looks.ts` |
| Numbers, services, cities, agenda, rollback steps | `src/jarvis/data.ts` |
| What Jarvis says, and when | `src/jarvis/assistant.ts` |
| The voice: sound files and the time of each word | `src/jarvis/assets/`, `src/jarvis/lines.ts` |
| Shapes of the core | `src/jarvis/core/shapes.ts` |
| Position of the panels | `src/jarvis/layout.ts` |

## Add your AI: LLM, text to speech, speech to text

It runs without any key: Jarvis then knows its own commands, reads other replies with the browser's voice and listens with the
browser's speech recognition. Each service can be switched on separately:

| Service | What it does | Switch | Settings |
| --- | --- | --- | --- |
| LLM | answers any question | `VITE_LLM=on` | `LLM_URL`, `LLM_KEY`, `LLM_MODEL` |
| Text to speech | speaks those answers | `VITE_TTS=on` | `TTS_URL`, `TTS_KEY`, `TTS_MODEL`, `TTS_VOICE` |
| Speech to text | understands the microphone | `VITE_STT=on` | `STT_URL`, `STT_KEY`, `STT_MODEL` |

1. Copy the settings file and fill it in:

   ```bash
   cp .env.example .env
   ```

2. Start the server and the page, in two terminals:

   ```bash
   npm run server
   npm run dev
   ```

Any provider with an OpenAI-style API works, also a model on your own computer: put its address in `..._URL`. For a provider with a
different API, change the matching route in `server.mjs`. Restart both after changing `.env`.

- **Keys stay on the server.** Only put them in `.env`, which git ignores, and never in a name that starts with `VITE_`: those end up in the page.
- **Before you put it online,** host `server.mjs` with a login and a rate limit. As it is, it only answers on your own computer.
- Jarvis's character is the `PROMPT` in `server.mjs`.
- The words `update`, `revenue`, `visitors` and `servers` start the built-in reports; everything else goes to the LLM. Change that in `hear` in
  `src/jarvis/assistant.ts`.
- The built-in lines ("Good morning, boss") are sound files and keep their voice. Replace them in `src/jarvis/assets/` and `lines.ts`.

## Connect your own backend

All figures are sample data, and nothing is really rolled back until you connect it:

```tsx
<Jarvis
  look="emerald-grid"
  {...services}
  onRollback={async () => (await fetch('/your/rollback', { method: 'POST' })).ok}
/>
```

`onRollback` does the real work. Return `false` and Jarvis stops and offers to try again. The figures are in `src/jarvis/data.ts`.

Fonts: Geist and Martian Mono, SIL Open Font License 1.1.

---

Want a Jarvis built for your own use case? DM [
.@mr_shivam_india12 https://www.instagram.com/mr_shivam_india12?fqnt=MXYwYmZtbjBjaGI0MQ==. Leave a ⭐ if you like it!
