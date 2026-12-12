# "How to shop" reel

A 9:16 social video (TikTok, Reels, Shorts, WhatsApp Status) of the shopping flow on the storefront.

- `how-to-shop-reel.mp4`: with the jingle
- `how-to-shop-reel-no-music.mp4`: silent, for adding a trending sound in the app
- `cover.png`: a still for the thumbnail

The products shown are sample listings (see `source/mock.js`). They use the photos in `client/public/products`.

## Re-making it

1. Start the client with `cd client && npx vite --port 5173`.
2. Render the frames: `node reel/source/film.js` (Playwright, 30 fps).
3. Make the jingle: `python3 reel/source/jingle.py reel/source/timing.json reel/jingle.wav` (needs numpy).
4. Encode:

```bash
ffmpeg -framerate 30 -i reel/source/frames/%05d.png -i reel/jingle.wav -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k -shortest reel/how-to-shop-reel.mp4
```
