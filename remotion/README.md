# Remotion renderer (the house style for every Short)

Soft-3D look: shaded objects with soft shadows, motion blur, spring motion, camera push-ins, whip transitions, kinetic
captions. Real-world objects use Microsoft Fluent Emoji 3D (MIT licence, github.com/microsoft/fluentui-emoji) in
`public/icons/` and `public/img/` (sweets are the Candy icon re-tinted; the jar is the Jar icon with its label removed).
Voice and timings still come from the Python engine (Kokoro).

    bash engine/setup.sh && (cd remotion && npm install)
    python3 engine/make_video.py specs/<id>.json out/<id> --export   # voice.wav + props.json (all anchors resolved)
    node remotion/render.mjs out/<id> --stills                       # out/<id>/contact.jpg (layout check, ~1 min)
    nohup node remotion/render.mjs out/<id> > out/<id>/render.log 2>&1 &   # out/<id>/video.mp4 (~20 s per video second)

- `src/kit.tsx`: house style tokens, background, captions, timer, sound, shared bits
- `src/elements.tsx`: every spec element type (see AGENT.md section 4) + its sound design
- `src/Short.tsx`: scene layout (auto-fit: scales the stack to fill the frame), camera, transitions
- `specs/examples/gallery.json`: one scene per element; render its stills after any change to check them all
- `src/Proto.tsx`: the original two-scene prototype (kept for reference)

Licence: Remotion is free for individuals and companies with up to 3 people; larger companies need a company licence
(remotion.dev/license).
