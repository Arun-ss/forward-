# Forward
Mobile web app in TypeScript. Friends move one shared trail: 1 rep = 1 step.

Run: open `dist/index.html`. Build: `npm install && npm run build`.
Host: drag the `dist` folder to Netlify Drop, or use GitHub Pages. No login, keys or server.

Code: `src/app.ts` (state, workout, squad, coach, screens), `src/index.html` (theme).
Limits: data stays in the browser; friend steps update only when they send a new link; the coach is rule-based.
Credits: Manrope (Google Fonts), esbuild, TypeScript.

More tab (`src/extras.ts`): 14-day chart, weekly challenge, badges, calendar reminder, camera mirror, food notes by text or voice, data reset.

Gym tab (`src/gym.ts`): location-checked check-in, gym promise, beginner plan, lift log, MediaPipe squat counter (needs https and internet).

Also: relay challenge links, 3-minute plan after a missed day, home or gym start, meal photos.

AI coach (optional): deploy from GitHub on Netlify and set ANTHROPIC_API_KEY there. Set a spend limit, since the endpoint is public. Without it the built-in tips are used.

Installable (Add to Home Screen) and works offline after the first visit over https. Backup and restore under More. The squat model and AI coach need internet.

Quest tab (`src/game.ts`): weekly squad boss (100 health per member), map and treasure chests with dares.

Also credited: MediaPipe Tasks Vision and Pose Landmarker (Google, Apache 2.0).

With the AI key set, meal photos are sent to Claude to name the foods. The form counter supports squats and push-ups.
