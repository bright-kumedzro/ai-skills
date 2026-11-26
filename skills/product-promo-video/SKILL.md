---
name: product-promo-video
description: Make a TV-style product teaser ad (16:9 or 9:16) in the style of an Apple keynote, using footage of the real app, brand styling and music. Use when someone asks for a promo video, product ad, teaser, launch video, sizzle reel or demo video for a software product or web app. Collects a complete brief first. Then, where a local browser and ffmpeg are available (Claude Code), it records the real app, builds the ad as an HTML timeline, renders the frames with headless Chrome and encodes them with ffmpeg.
---

# Product promo video

The goal is a 60–90 second teaser. It shows the real product and the value each user group gets, with the polish of a keynote ad. It is not a feature tour.

## 1. Get a complete brief

Ask for whatever is missing in one grouped message. Do not script until items 1–6 are answered. If the user gives only a vague style word ("inspiring", "clean"), ask for a reference ad.

1. The product, a one-line description, and its user groups.
2. Where it will play, which sets the format and length:
   - 16:9 at 1920×1080 for TV, web or LinkedIn
   - 9:16 at 1080×1920, 30–45 s, for Stories and Reels
3. A source for the problems and value: a doc link or pasted text. Make only the claims that source supports.
4. The facts:
   - what the product does
   - what it does **not** do
   - the other systems involved, by name, so they can be labelled on screen
5. The journeys to show, one per role and in order. Also a test environment URL, with a login for each role.
6. The brand: hex colours, fonts and logo files, plus one reference ad or keynote.
7. The deliverables: which cuts carry the company logo, and a folder for the source files.
8. Music preferences.

Play the brief back as the filled template in [references/prompt-template.md](references/prompt-template.md) and get a yes.

## 2. Write the script

Use this default shape:
1. Hook: the problem, in one line.
2. 3–5 short pain-point fragments.
3. Logo reveal with a tagline.
4. One scene per role journey, using real footage.
5. Linked systems or notifications, such as real email templates.
6. Close: logo, one line and a call to action.

Rules for the copy:
- One idea per scene, and no more than about 10 words of on-screen copy.
- State what the user gains, not what the feature is.

Show the scene list with copy and timings, and get approval before building.

## 3. Check what this environment can do

Real footage needs Node.js, Google Chrome the user can sign in to, and ffmpeg, which in practice means Claude Code on the user's machine.

- **No browser or app access** (for example, a claude.ai chat):
  - Deliver the confirmed brief and script as a ready-to-paste prompt for Claude Code. Say that this same skill, in Claude Code, does the capture and render.
  - If the user uploads screen recordings or screenshots instead, and the sandbox has Chromium and ffmpeg, compose from those (step 5).
- **In Claude Code:**
  - Check `node -v`, `ffmpeg -version`, the Chrome path and puppeteer-core. Install puppeteer-core in the project folder if needed.
  - Work in the folder the user named, never a temp folder.

## 4. Capture the real app

Follow [references/pipeline.md](references/pipeline.md#capture). These rules always apply:

- Use a test or staging environment only. The user signs in; never ask for a password.
- Block every non-GET request to the app's API. Fill forms, but never submit them.
- Where real records would appear, serve fictional sample data through request interception (clients, projects, people).
- Hide feedback widgets, chat bubbles and debug banners, unless the scene is about them.
- Use one colour mode for every screen; light is the default.
- Record each journey as its own take, with a log of where each click lands.

## 5. Compose the ad

Start from [templates/ad.html](templates/ad.html): one page at the output size, with `window.render(t)` and `window.TOTAL`. Follow these style rules:

- **Keynote feel.** Use generous white space and one idea at a time. Text fades in with blur: opacity 0→1, 12 px blur→0 and a 24 px rise over 0.8 s, with ease-out cubic.
- **Footage frame.** Show footage in a browser-window frame on a brand-coloured panel, with the copy beside it: eyebrow, two-line headline, one-line subhead.
- **Forms.** Play forms at 1.2–1.5× speed. For a long form, play the top being filled, then dissolve over 0.6 s to the bottom half already filled. Never fast-forward.
- **Clicks.** Glide the cursor in over 0.6 s, show a 0.4 s ripple, land the toast, then move on. Show every action through to its outcome, for example a CV attached and the application submitted.
- **Cursor.** Draw the cursor yourself from the click log.

## 6. Probe, then render

1. **Probe.** Render 5–25 stills at key moments into a contact sheet and look at it yourself before showing the user. Check that:
   - the text is legible and nothing is cut off
   - no frame is blank
   - the cursor lands on its target
   - no real data appears
   - every screen uses the same colour mode
2. **Render and encode.** Render the full ad at 25 fps with [scripts/render.cjs](scripts/render.cjs), then encode it ([pipeline.md § Encode](references/pipeline.md#encode)).
3. **Final check.** Hold the end card for at least 2.5 s and fade the audio out over the last 2.8 s.

## 7. Deliver

- The master cut, with the logo.
- Any variant cuts, such as one without the company logo.
- A poster JPG.
- A silent 720×720 loop.
- The music credit line, if the licence requires one.
- All source files, in the agreed folder.

**Music:** choose something warm, uplifting and royalty-free with a clear licence, never dark or tense. Offer 2–3 options. Kevin MacLeod's tracks at incompetech.com are CC BY 4.0, which means a credit is required.

## 8. Feedback rounds

- Update files in place unless the user asks for a new version.
- Ask for notes that name the moment and what feels wrong.
- Re-probe the moments that changed before rendering the whole ad again.
