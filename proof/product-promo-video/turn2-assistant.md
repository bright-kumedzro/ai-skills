Your Reveal teaser is done: 42 seconds, 1920x1080, with Carefree underneath. I used your corrected counts (18 image reveals, 8 scroll effects, 26 in total) in the script and in the ad.

## Files, in skills/proof/product-promo-video/
- reveal-ad-16x9.mp4: master, 1920x1080, 25 fps, 42.0 s, 5.4 MB. BK mark on the end card, held for 6 s. The music fades in over 0.3 s and out over the last 2.8 s.
- reveal-ad-web.mp4: web cut for embedding, 1280x720, H.264, faststart, 2.1 MB (under your 10 MB limit).
- reveal-ad-poster.jpg: 1920x1080, taken at 12.4 s while the fire comet burns through the sketch.
- reveal-ad-loop-720.mp4: silent 720x720 loop, 42 s, 0.4 MB. It is the 16:9 ad letterboxed on #0c0c0c.
- Sources: ad.html (the timeline), capture-reveal.cjs (footage capture), render.cjs, bk-mark.png, carefree.mp3, script.md. The 11 footage clips are in cap/ as image sequences, which ad.html needs. probe-sheet.jpg and final-sheet.jpg are the contact sheets I checked before and after the full render.

## What is in it
0-3.5 s: "A page people scroll past." / "Give it one moment they stop for."
3.5-7 s: four chips (0 dependencies, 12-14 kB an effect, Reduced-motion ready, Draws only on screen), then "Light enough to forget."
7-10.5 s: "Reveal", "26 scroll effects. One npm package."
10.5-19.3 s: the real fire, shadow clone and page curl, with a Caveat note "18 of them".
19.3-27.5 s: the real /scroll page, with words lighting up, a number counting up and "Shipped." settling in gold.
27.5-36 s: the real /use page, with `npm install @brightkumedzro/reveal` typed and the snippet shown, plus npm and GitHub badges.
36-42 s: BK mark, "Free and open source.", reveal.brightkumedzro.com and `npm i @brightkumedzro/reveal`.

## How it was captured
- The fire, clone and curl reveals were drawn frame by frame with the site's own capture mode, because headless WebGL is too slow to screen-record. The motion is the real effect, rendered smoothly.
- The scroll effects were captured by scrolling the real page. I ran the page on a virtual clock so the chrome settle is smooth.
- No one clicks in these journeys, so the ad has no cursor.
- The footage comes from the local copy (localhost:5179). The URL bar in the ad shows reveal.brightkumedzro.com.
- Nothing was submitted and no data was entered. In the /use clip, the page's own command text is typed in, to show the install.

## Things to know
1. The /scroll page's demo stats said "17 reveal effects", which is out of date. I changed that one stat to 18 in the captured footage only, by rewriting the page as it loaded. The site files are untouched. You will want to fix 17 to 18 on the site itself.
2. The demo stats on /scroll ("1,000+ scholars supported a year", "60 holes in Holeshot") are your own sample content. They are small in the frame.
3. The fire, clone and curl footage shows your portfolio-style demo page. The text on it is part of the effect demo.

## Music
"Carefree" by Kevin MacLeod (incompetech.com) exists, and I downloaded it from there. It runs 3:25, and I used the first 42 s. It is licensed CC BY 4.0, so keep this credit wherever the video is published:

Music: "Carefree" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/

Frame dumps are deleted. Nothing was committed, pushed or deployed. If you want changes, tell me the moment and what feels wrong. I will update the files in place and re-check only those moments.
