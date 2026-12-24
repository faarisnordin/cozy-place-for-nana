# A Cozy Place for Nana

A little digital gift: a field of roses opens onto a warm, illustrated desk. Tap things on the desk to open them:

- **DVD case / DVD player**: puts the disc in and plays "our film", a slideshow with subtitles on the player's screen (⏮ ⏸ ⏭ ⏏).
- **Purple book ("our little days")**: a photo album, "this book belongs to Nana".
- **Black notebook**: Faris's letter, plus a page where Nana can write back (kept on her phone).
- **Polaroids and photo frame**: open a photo up close.
- **Teapot**: a warm cup of tea.
- **Flowers in the vase**: the bouquet ending.
- **The little red safe**: the first tap zooms in, the second opens it (tap anywhere else to step back). The dial spins, the door swings open with golden light, and the camera flies inside into the land of flowers (`garden.js`): a spiral down from a sunset sky into a field of roses, peonies, marigolds and ferns that never wilts, then night, a rising moon, and fireflies that gather into "for you" with hearts.

Background music is "Perfect" (Ed Sheeran, piano version) played from YouTube by a hidden player (`musicYoutube` in `CONFIG`); it starts when she taps "come in".

## The room

The room is a real 3D scene (`room3d.js`, three.js from a CDN) with warm lights, soft shadows and the photos on the wall, in the frame, on the album and on the DVD case. On a phone, tilting or turning the phone moves the view (iPhones ask for motion permission when she taps "come in"). Swiping with one finger (or dragging the mouse) turns the view in the room, around the safe and in the garden; in the room, two fingers pinch closer or twist. If 3D can't start, the page falls back to the flat illustrated room.

## Personalise

Edit the `CONFIG` block near the bottom of `index.html` to change the song title, the captions (one per photo) and the letter.

## Photos (locked with a passcode)

The photos are only ever pushed encrypted. The rose screen asks for a 6-digit passcode, then the page decrypts `locked/1.enc` … `locked/N.enc` in the browser (PBKDF2-SHA256 → AES-256-CBC + HMAC-SHA256, the same as special-for-nana). A wrong passcode opens nothing.

To change the photos or the passcode:

1. Put the originals in `photos/` as `1.jpg`, `2.jpg`, … (square works best). `photos/` is git-ignored and never leaves this computer.
2. Run `powershell -ExecutionPolicy Bypass -File tools\lock-photos.ps1` and type the passcode twice (hidden).
3. Commit and push the new `locked/` folder.

Captions and the letter are in `CONFIG` in `index.html`, so anyone who reads the page source can see them. Only the photos are locked.

## Run locally

`powershell -ExecutionPolicy Bypass -File serve.ps1`, then open http://localhost:8080. Opening `index.html` straight from disk won't work, because the browser can't fetch `locked/` from a file path.
