---
title: "chilichip console, a pocket game console you can try here"
description: "A small handheld game console with a 2-inch screen. In design at chilichip: play the working 3D copy, with its real home screen and games."
type: "console"
showZenMode: false
sharingLinks: false
ai: ["text", "code"]

# Page copy, rendered by layouts/console/single.html.
name: "chilichip console"

hero:
  title: "Try the console before it exists."
  text: "The chilichip console is a small handheld with a 2-inch screen. The one here runs its real software: the home screen, the menus and our games. Press its buttons."
  play: "Turn it on"
  note: "We are still building it, so you can't buy one yet. Sound comes on when you press a button."
  follow:
    label: "Follow the build"
    url: "https://discord.gg/xB9sPYKBZc"

# `pose` names the view of the model in assets/js/console/model.js.
steps:
  - pose: "play"
    title: "Every button works."
    text: "This is not a video. The console runs the same home screen and games as the real one, compiled for your browser. Pick a game with the d-pad and press A. Your high scores stay in this browser."
    buttons: true
    games: ["Space Fighters TURBO", "Snek", "Tetris", "Minesweeper", "Chili City", "Game of Life"]
  - pose: "menu"
    title: "Select is for the system."
    text: "In a game, press Select for the menu: volume, brightness and quit. Hold Select for a second to go straight home."
  - pose: "sleep"
    title: "No power switch."
    text: "Hold Start for two seconds and the console goes to sleep. Hold it for one second to wake it up. Try it here."
  - pose: "inside"
    title: "Look inside."
    text: "This is the prototype, so it can still change. One board with every chip on it, a 2.0″ screen, soft button pads, a thin battery, a speaker and two shell halves. Each of the 73 parts on the board comes from its design files. We publish the boards and the software, like everything else we make."
    parts: true
  - pose: "back"
    title: "Made to hang with your keys."
    text: "A key ring goes round the screw in the bottom corner. It is about the size of a phone cut in half."

# How to play on this page
keyboard:
  - do: "Mouse or finger"
    get: "Press the buttons on the model, several at once. Drag the case to turn it."
  - do: "Keyboard"
    get: "Click the model first. Arrows or WASD for the d-pad, Z X C V for A B X Y."
  - do: "Start, Select"
    get: "Enter, Shift."

# Labels in the opened view. `part` is the node name in static/models/console-case.glb.
parts:
  - part: "screen"
    label: "2.0″ screen"
  - part: "U1"
    label: "RP2350 chip"
  - part: "battery"
    label: "Battery"
  - part: "speaker"
    label: "Speaker"

fullHint: "Arrows or WASD, Z X C V, Enter and Shift work too."

specs:
  title: "The plan on paper"
  text: "These are design targets for the first version."
  items:
    - name: "Size"
      value: "About 54 × 96 × 16\u00a0mm"
    - name: "Screen"
      value: "2.0″ colour IPS, 320 × 240 pixels"
    - name: "Buttons"
      value: "D-pad, A, B, X, Y, Start and Select"
    - name: "Chip"
      value: "RP2350"
    - name: "Battery"
      value: "Thin rechargeable LiPo, sleeps instead of switching off"
    - name: "Port"
      value: "USB-C, for charging and for copying games"
    - name: "Games"
      value: "Copy a .blit file onto it. Make your own with the chilichip creator or the SDK."

status:
  title: "Where it is now"
  items:
    - state: "Done"
      name: "Software"
      text: "The home screen, the system menu and the first games run on our prototypes, and here."
    - state: "Now"
      name: "Hardware"
      text: "The main board, the modules and the case are in design."
    - state: "Next"
      name: "Launch"
      text: "We plan to launch it in 2027."

faq:
  title: "Questions"
  items:
    - q: "Is this the real software?"
      a: "Yes. The home screen and the games are built from the same code as on the console, with [our SDK](https://github.com/chili-chip/32blit-sdk). Only the screen and the buttons are your browser's."
    - q: "Can I make games for it?"
      a: "Yes. Use the [chilichip creator](https://creator.chilichip.eu/) in your browser, or write C++ with the SDK."
    - q: "When can I buy one?"
      a: "Not yet. Follow the build on Discord to hear first."

cta:
  title: "Want one?"
  text: "Follow the build and tell us what you would play on it."
  label: "Join our Discord"
  url: "https://discord.gg/xB9sPYKBZc"
---
