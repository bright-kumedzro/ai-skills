# Pipeline

Everything lives in one project folder that the user named. The flow is: capture → `rec-data.js` → compose `ad.html` → probe → render → encode.

Setup: `npm i puppeteer-core` in the folder, or point `PUPPETEER` at an existing copy. Chrome must be installed; set `CHROME` if it isn't at the default path.

## Capture

1. **Sign in once.** Run `node capture.cjs login <app URL>`. The user signs in to a visible Chrome window that uses a saved profile (`.chrome-profile`), then closes it. Run it again for each role if roles need separate accounts, using a different `PROFILE`.
2. **Write one take script per journey,** for example `take-request.cjs`:

   ```js
   module.exports = {
     name: "request",
     options: { hide: ["[class*='chat' i]"] },
     prepare: async (take, page) => { /* navigate or scroll to the start state */ },
     run: async (take, page) => {
       await take.press("New request");
       await take.press("Project name"); await take.type("Fintech platform rebuild");
       await take.press("Role title"); await take.type("Senior Frontend Engineer");
       await take.wait(600);
       await take.press("Review"); // stop before the final Submit; the ad draws that click itself
     },
   };
   ```

   - `press(text)` finds the smallest visible element whose text, placeholder or aria-label contains the given text, including inside shadow DOM. It glides to the element, clicks it, and logs the point.
   - `type()` types at about 16 characters per second.
3. **Record:** `REC=1 API="api\.example\.com" node capture.cjs take-request.cjs <start URL>`. Every non-GET request to `API` is blocked. Check the output for `BLOCKED` lines to confirm.
4. **Use fictional data** where the real screen would show real clients or people. Add request interception in `prepare` that answers the matching GETs with sample JSON. Use `page.on("request")` with `req.respond(...)`, and answer CORS preflights with status 204 and an `access-control-allow-origin` header.
5. **Bundle the takes:** `node rec-data.cjs`, which writes `rec-data.js` for the page.

Check the frames of each take with a contact sheet before composing:
`ffmpeg -i rec-request/%05d.jpg -vf "select='not(mod(n,15))',scale=360:-2,tile=6x4" -frames:v 1 sheet-request.jpg`

## Compose

Copy `templates/ad.html` into the folder and edit it:

- **`S`** sets the scene timings, and **`window.TOTAL`** the overall length.
- **`CLIPS`** has one entry per take. Each needs `scene`, `copy`, `win`, `img` and `toast` ids, plus the following:
  - `segs`: a list of `[from, to, speed]` in recording seconds. Each pair of adjacent segments dissolves over 0.6 s, which is how a long form shows the top being filled and then the filled bottom. Keep speed between 1.2 and 1.5.
  - `end`: `[x, y]` in app CSS pixels for a final click that the ad draws itself, followed by the toast. Use `null` to end on the last frame.
- For each extra role, duplicate the scene-4 HTML block (copy, window and toast) with new ids.
- Find `segs` times by reading the take's click log in `rec-<name>.json`, where each entry is `[t, x, y, click]`.
- Open `ad.html` in Chrome to preview it. It plays in a loop.

## Probe

`PROBE="2,5,9.5,13,16,20,26" node render.cjs . probe`, then:
`ffmpeg -y -i probe/%04d.jpg -vf "scale=640:-2,tile=1x7" -frames:v 1 probe-sheet.jpg`

Look at the sheet. Fix what it shows, and only then do a full render.

## Render

`node render.cjs .` writes `frames/0001.jpg` and onward at 25 fps. For 9:16, set `W=1080 H=1920` and lay the page out at that size.

## Encode

The master cut (`T` is `window.TOTAL`; the audio fades in over 0.3 s and out over the last 2.8 s):

```sh
ffmpeg -y -framerate 25 -i frames/%04d.jpg -i music.mp3 \
  -filter_complex "[1:a]atrim=0:T,afade=t=in:st=0:d=0.3,afade=t=out:st=T-2.8:d=2.8[a]" \
  -map 0:v -map "[a]" -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 160k -shortest ad-16x9.mp4
```

Replace `T` and `T-2.8` with numbers.

The square silent loop, for cards:
`ffmpeg -y -framerate 25 -i frames/%04d.jpg -vf "scale=720:405:flags=lanczos,pad=720:720:0:157:color=0xFDFDFD" -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -movflags +faststart -an ad-card.mp4`

The poster, taken at a strong product moment:
`ffmpeg -y -ss 18 -i ad-16x9.mp4 -frames:v 1 -q:v 2 ad-poster.jpg`

For a cut without the logo, keep a second page (`PAGE=ad-nologo.html`) that differs only in the close scene. Render and encode it the same way.
