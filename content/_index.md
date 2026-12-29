---
title: "chilichip: tiny machines for games, beats and music"
description: "chilichip designs three open pocket devices: a game console, a beat machine for your keyring and a music player. All three run their real software on this page. Press their buttons."
ai: ["art", "text", "code"]

# Landing page copy, rendered by layouts/partials/home/custom.html.
# Games and blog posts on the landing page come from content/games and content/posts.
hero:
  title: "Stop doomscrolling. Get real hardware."
  lead: "Three tiny machines with real buttons. One for games, one for beats, one for your music. No feed, no notifications."
  play: "Play the beat"
  stop: "Stop the beat"
  secondary:
    label: "Follow the build"
    url: "https://discord.gg/xB9sPYKBZc"
  note: "Go on, press their buttons. They run their real software."

# One full screen per device. `device` is console, sequencer or player: the 3D model and the software behind it
# (assets/js/home/index.js). `word` is the big one behind the device. `width` and `height` are the case in mm.
devices:
  - device: "console"
    word: "Play"
    name: "chilichip console"
    title: "A game console the size of half a phone."
    text: "A 2-inch screen, a proper d-pad and a ring for your keys. Play our games, or make your own in the browser and copy them over."
    start: "Turn it on"
    stop: "Press its buttons"
    url: "/console/"
    linkLabel: "Meet the console"
    alt: "The chilichip console: a red handheld with a wide screen, a d-pad and four round buttons."
    width: 54
    height: 96
    size: "54 × 96 × 16 mm"
    state: "Planned for 2027"
    specs:
      - name: "Screen"
        value: "2.0″ colour, 320 × 240"
      - name: "Buttons"
        value: "D-pad, A, B, X, Y"
      - name: "Games"
        value: "Ours, yours, over USB-C"
  - device: "sequencer"
    word: "Loop"
    name: "Chili Loop"
    title: "A beat machine on your keyring."
    text: "Light a few keys and you have a beat. Record a spoon on a mug and you have an instrument. No music lessons needed."
    start: "Play the beat"
    stop: "Stop the beat"
    url: "/sequencer/"
    linkLabel: "Meet Chili Loop"
    alt: "Chili Loop: a keyring-sized box with sixteen square keys, a tiny screen and a speaker."
    width: 42
    height: 62
    size: "42 × 62 × 12.5 mm"
    state: "In design"
    specs:
      - name: "Keys"
        value: "16 steps, each with a light"
      - name: "Sounds"
        value: "8 tracks, 16 recordings"
      - name: "Out"
        value: "Speaker, headphones, MIDI"
  - device: "player"
    word: "Listen"
    name: "Chili Jam"
    title: "Your music, minus the phone."
    text: "Clip it on, plug in your headphones and go. It copies albums from your own Jellyfin server at home and plays them anywhere."
    start: "Play a song"
    stop: "Pause the song"
    url: "/music-player/"
    linkLabel: "Meet Chili Jam"
    alt: "Chili Jam: a small music player with a screen, five keys and a wheel on the side."
    width: 32
    height: 54
    size: "32 × 54 × 14.5 mm"
    state: "In design"
    specs:
      - name: "Sound"
        value: "Headphone jack, Bluetooth"
      - name: "Files"
        value: "MP3, FLAC, Opus"
      - name: "Room"
        value: "microSD, up to 1 TB"

size:
  title: "Small enough to forget. Too good to leave at home."
  text: "All three next to a bank card, drawn to the same scale."
  card: "Bank card"
  cardSize: "86 × 54 mm"
  note: "We are still building them, so you can't buy one yet. Chili Loop and Chili Jam are working names, and sizes are design targets."

games:
  title: "Play tonight"
  lead: "Our games already run in your browser. Nothing to install."
  count: 4

make:
  title: "Make a game, then hold it"
  lead: "Draw it in the browser, share it, and carry it in your pocket when the console is out."
  items:
    - name: "Make"
      text: "Draw rooms and characters in the chilichip creator. No code."
      url: "https://creator.chilichip.eu/editors/bitsy/tutorial/"
      linkLabel: "Start your first game"
    - name: "Share"
      text: "Publish on the chili platform and find players for it."
      url: "https://platform.chilichip.eu"
      linkLabel: "Open the platform"
    - name: "Code"
      text: "Write C++ with our SDKs and get menus, saves and music for free."
      url: "https://sdk.chilichip.eu/"
      linkLabel: "Read the docs"

posts:
  title: "From the workbench"
  count: 3

cta:
  title: "Want one?"
  text: "Join our Discord to see the prototypes first and hear when orders open. The console's boards and code are already on GitHub."
---
