# NQS Portfolio / Iris

The bilingual web prototype and the editable Iris v02 artwork are maintained separately. The web prototype uses the original Iris web asset, not the v02 scene.

## Web

Requires Node.js 24 and npm. Run in the repository root:

    npm ci
    npm run dev

Open the local URL shown by Vite and visit /vi or /en.

    npm run lint
    npm test
    npm run build

## Blender: Iris v02

Open the self-contained scene in Blender 4.5 LTS. It opens on frame 62; render with Cycles.

- Editable scene: [NQS-Iris-v02.blend](art/iris-v02/edition/NQS-Iris-v02.blend)
- Key art: [3840 x 2160 PNG](art/iris-v02/keyart/NQS-Iris-4K.png)
- Opening: [4-second 1080p MP4](art/iris-v02/opening/NQS-Iris-Opening.mp4)
- Scene source: [master.py](art/iris-v02/master.py). The generator uses local Windows fonts; those fonts are not needed to open the scene.
