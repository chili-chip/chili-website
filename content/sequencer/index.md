---
title: "Chili Loop, a beat machine for your keyring"
description: "A keyring-sized step sequencer and sampler with 16 glowing keys. In design at chilichip: play the working 3D demo, record your own sound and share your loop."
type: "sequencer"
showZenMode: false
sharingLinks: false
ai: ["art", "sound", "text", "code"]

# Page copy, rendered by layouts/sequencer/single.html.
# "Chili Loop" is a working name: change it here and in the title above.
name: "Chili Loop"

hero:
  title: "A beat machine on your keyring."
  text: "Chili Loop is a tiny sequencer and sampler. Press the glowing keys to build a beat, record any sound you like, and carry it all with your house keys."
  scroll: "Press play, then scroll. Every step adds a sound."
  shared: "Someone sent you a loop. Press play to hear it."
  note: "We are still designing it, so you can't buy one yet. Chili Loop is a working name."
  follow:
    label: "Follow the build"
    url: "https://discord.gg/xB9sPYKBZc"

# `pose` names the view of the model in assets/js/sequencer/model.js, and the sounds the step adds (index.js).
steps:
  - pose: "steps"
    title: "Sixteen keys make one bar."
    text: "Each key is a moment in the loop. Lit means it plays. These are the kick drum's keys: press a few on the model and hear the beat change."
    controls: "steps"
  - pose: "notes"
    title: "Turn the wheel, change the tune."
    text: "Now the keys show the bass. The wheel picks the note, and every note fits with the others, so there are no wrong ones."
    controls: "notes"
  - pose: "sample"
    title: "Make a noise. Now it's an instrument."
    text: "Record your voice, a spoon on a mug or the cat, and play it as notes. The \"hey\" you hear is a stand-in until you record your own."
    controls: "sample"
  - pose: "tilt"
    title: "Tip it to bend the sound."
    text: "A motion sensor inside feels how you hold it. Hold SHIFT, tip it away from you, and the whole loop sinks under water. The slider does both."
    controls: "tilt"
  - pose: "keys"
    title: "Made to hang with your keys."
    text: "The ring goes through a steel eyelet in the corner. There is a speaker for the bus stop and a headphone jack for the bus."
  - pose: "inside"
    title: "Look inside."
    text: "One sheet of soft keys, one board, one battery. We plan to publish the board, the case and the firmware, like everything else we make."
    parts: true
  - pose: "colour"
    title: "Which one is yours?"
    text: "Four colours are on the table. Turn it around and pick a favourite."
    colours: true

# Labels in the opened view. `part` is the node name in static/models/sequencer.glb.
parts:
  - part: "shell_front"
    label: "Front shell"
  - part: "keypad"
    label: "Soft keys"
  - part: "board"
    label: "Main board"
  - part: "battery"
    label: "Battery"
  - part: "shell_back"
    label: "Back shell"

colours:
  - id: "chili"
    label: "Chili"
  - id: "leaf"
    label: "Leaf"
  - id: "ink"
    label: "Ink"
  - id: "bone"
    label: "Bone"

# The rows must be in the order of TRACKS in assets/js/sequencer/loop.js.
grid:
  title: "The whole loop at once"
  text: "The toy shows one track at a time. Here are all eight. Draw in the grid, or start from one of ours and take it apart."
  rows: ["Kick", "Snare", "Hat", "Clap", "Bass", "Lead", "Sample A", "Sample B"]
  loops:
    - id: "bus"
      label: "Bus stop"
    - id: "arcade"
      label: "Arcade"
    - id: "soup"
      label: "Slow soup"
  share: "Copy a link to my loop"

specs:
  title: "The plan on paper"
  text: "These are design targets. We have not measured any of them on a real one yet."
  items:
    - name: "Size"
      value: "About 42 × 62 × 12.5\u00a0mm, near a car key fob"
    - name: "Keys"
      value: "16 step keys and 4 function keys, each with its own light"
    - name: "Controls"
      value: "Thumb wheel, motion sensor"
    - name: "Screen"
      value: "0.42″ one-colour OLED, 72 × 40 pixels"
    - name: "Tracks"
      value: "8: four drums, bass, lead, two for samples"
    - name: "Samples"
      value: "16 slots, up to 4 seconds each"
    - name: "Sound out"
      value: "Speaker, 3.5 mm jack"
    - name: "Sound in"
      value: "Built-in microphone, or a headset on the jack"
    - name: "Port"
      value: "USB-C for charging and MIDI"
    - name: "Chip"
      value: "RP2350, the one in our console"
    - name: "Battery"
      value: "400 mAh, rechargeable"
    - name: "Play time"
      value: "To be measured on the first prototype"

status:
  title: "Where it is now"
  items:
    - state: "Done"
      name: "Concept"
      text: "Size, controls and sounds are sketched."
    - state: "Now"
      name: "Design"
      text: "We are drawing the board, modelling the case and writing the firmware."
    - state: "Next"
      name: "First prototype"
      text: "Build one, play it and hang it on real keys."
    - state: "Later"
      name: "Testing, price and date"
      text: "Drop and safety tests come first. Then we set a price and open orders."

faq:
  title: "Questions"
  items:
    - q: "Can I buy or pre-order one?"
      a: "No. There is no price, no date and no waiting list yet. Join our Discord to hear about the first prototype."
    - q: "Do I need to know music?"
      a: "No. Light some keys and it plays. The notes come from one scale, so they fit together."
    - q: "Is this page the real thing?"
      a: "Nearly. The keys, the sounds and the little screen run the toy's own firmware, built for the browser. It is still early, so details will change. The case is a 3D model, because there is no prototype yet."
    - q: "Where does my recording go?"
      a: "Nowhere. It stays in this browser tab and is gone when you close it. Shared links hold the steps and the tempo, not the recording."
    - q: "Will it work with music software?"
      a: "That is the plan: MIDI over USB-C, to play along with a computer or phone."
    - q: "Will it be open source?"
      a: "Yes, that is the plan: board files, case and firmware. Our other projects are already on [GitHub](https://github.com/chili-chip)."

cta:
  title: "Made a good one?"
  text: "Post your loop on our Discord, tell us what the toy must do, and follow the first prototype as we build it."
  label: "Join our Discord"
  url: "https://discord.gg/xB9sPYKBZc"
---
