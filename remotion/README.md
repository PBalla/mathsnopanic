# Remotion renderer (prototype)

A second renderer for Maths No Panic Shorts: real vector graphics, spring physics, motion blur,
soft shadows, depth of field and camera moves, with Microsoft Fluent Emoji 3D icons (MIT licence,
github.com/microsoft/fluentui-emoji) for real-world objects. Voice still comes from the Python engine (Kokoro).

Prototype = two scenes of 2026-12-21 spinner-quarters (spinner hook + sweets jar).

    bash engine/setup.sh
    python3 engine/make_video.py remotion/proto_spec.json out/proto-src --stills      # voice + timeline
    cp out/proto-src/voice.wav remotion/public/voice.wav
    python3 remotion/build_props.py out/proto-src/timeline.json remotion/public/timeline.json
    cd remotion && npm install
    npx remotion render src/index.ts Proto ../out/proto/video.mp4 \
        --browser-executable=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome --codec=h264 --crf=19

Assets in public/img: sweets are the Fluent "Candy" icon re-tinted per colour (shading kept);
jar is the Fluent "Jar" icon with its label removed.

Licence note: Remotion is free for individuals and companies with up to 3 people; larger companies
need a company licence (remotion.dev/license).
