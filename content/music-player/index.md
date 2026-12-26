---
title: "Chili Jam, a pocket music player"
description: "A small clip-on music player with a headphone jack, Bluetooth and real buttons that syncs with your own Jellyfin server. In design at chilichip: try a virtual one that runs the real firmware."
type: "music-player"
showZenMode: false
sharingLinks: false
ai: ["art", "sound", "text", "code"]

# Page copy, rendered by layouts/music-player/single.html.
# "Chili Jam" is a working name: change it here and in the title above.
name: "Chili Jam"

hero:
  title: "Your music, minus the phone."
  text: "Chili Jam is a small clip-on player with a headphone jack, Bluetooth and real buttons. It copies your own library from your Jellyfin server and plays it offline."
  note: "We are still designing it, so you can't buy one yet. Chili Jam is a working name."
  follow:
    label: "Follow the build"
    url: "https://discord.gg/xB9sPYKBZc"

steps:
  - pose: "use"
    title: "Go on, use it."
    text: "This is not a video. The player on this page runs the real firmware, the same code we write for the device. Press and hold the keys, turn the wheel, get lost in the settings. The tunes are ours."
    controls: true
  - pose: "jack"
    title: "A headphone jack, on purpose."
    text: "Plug in and the sound moves from Bluetooth to the wire. The slider on the side locks the keys, so your pocket can't skip a song."
    switches: true
  - pose: "clip"
    title: "Clip it on and forget it."
    text: "A sleeve, a strap, a waistband. The steel clip holds on, and it slides off when you want the player flat."
  - pose: "sync"
    title: "Syncs at home. Plays anywhere."
    text: "While it charges, it fetches your playlists and favourite albums from your Jellyfin server over Wi-Fi. Outside, Wi-Fi stays off. Your plays and favourites go back to the server next time you are home. The virtual player syncs with a pretend server on this page."
    sync: true
  - pose: "usb"
    title: "Try it with your own songs."
    text: "Plug it into a computer and it is a USB drive. Pick some MP3, FLAC or Opus files and the virtual player copies them, reads the tags and plays them. They stay in this browser and are not uploaded."
    music: true
  - pose: "inside"
    title: "Two screws and you're in."
    text: "The battery is on a plug, so you can replace it when it wears out. We plan to publish the board, the case and the firmware, like everything else we make."
    parts: true
  - pose: "colour"
    title: "Which one is yours?"
    text: "Four colours are on the table. Turn the player around and pick a favourite."
    colours: true

# Labels in the opened view. `part` is the node name in static/models/music-player.glb.
parts:
  - part: "shell_front"
    label: "Front shell"
  - part: "display"
    label: "0.85″ screen"
  - part: "board"
    label: "Main board"
  - part: "battery"
    label: "Battery"
  - part: "shell_back"
    label: "Back shell"
  - part: "clip"
    label: "Steel clip"

colours:
  - id: "chili"
    label: "Chili"
  - id: "leaf"
    label: "Leaf"
  - id: "ink"
    label: "Ink"
  - id: "bone"
    label: "Bone"

# Millimetres. The drawing is made from these numbers.
size:
  title: "Next to things in your pocket"
  text: "Stand it beside a bank card and the two are the same height."
  width: 32
  height: 54

card:
  title: "How much fits on a card?"
  text: "Your music lives on a microSD card that you can swap. Jellyfin can shrink songs on the way to the player, or you can keep the originals."
  sizes: [32, 128, 512, 1000]
  qualities:
    - label: "Shrunk"
      detail: "Opus 160"
      kbps: 160
    - label: "MP3"
      detail: "320 kbit/s"
      kbps: 320
    - label: "Original"
      detail: "FLAC, about 900"
      kbps: 900

specs:
  title: "The plan on paper"
  text: "These are design targets. We have not measured any of them on a real player yet."
  items:
    - name: "Size"
      value: "32 × 54 × 14.5\u00a0mm, without the clip"
    - name: "Screen"
      value: "0.85″ colour, 128 × 128 pixels"
    - name: "Battery"
      value: "500 mAh, rechargeable and replaceable"
    - name: "Play time"
      value: "To be measured on the first prototype"
    - name: "Sound out"
      value: "3.5 mm jack, Bluetooth (SBC)"
    - name: "Files"
      value: "MP3, FLAC, Opus"
    - name: "Storage"
      value: "microSD, up to 1 TB"
    - name: "Wireless"
      value: "Wi-Fi 4 for sync"
    - name: "Chip"
      value: "RP2350, the one in our console"
    - name: "Port"
      value: "USB-C for charging and copying files"

status:
  title: "Where it is now"
  items:
    - state: "Done"
      name: "Concept"
      text: "Size, screen, controls and parts are chosen."
    - state: "Now"
      name: "Design"
      text: "We are drawing the board and modelling the case. The first firmware runs in a simulator."
    - state: "Next"
      name: "First prototype"
      text: "Build one, listen to it and measure the battery."
    - state: "Later"
      name: "Testing, price and date"
      text: "Radio and safety tests come first. Then we set a price and open orders."

faq:
  title: "Questions"
  items:
    - q: "Can I buy or pre-order one?"
      a: "No. There is no price, no date and no waiting list yet. Join our Discord to hear about the first prototype."
    - q: "Do I need a Jellyfin server?"
      a: "No. You can copy files to the card from a computer. Jellyfin adds the automatic sync."
    - q: "Does it play AAC or M4A files?"
      a: "Not from the card in the first version. Songs that come from Jellyfin are converted to Opus on the way, so those work."
    - q: "What is Jellyfin?"
      a: "Free, open source software that runs on your own computer or home server and keeps your music and films in one library. We are not part of the Jellyfin project. See [jellyfin.org](https://jellyfin.org)."
    - q: "Does it play Spotify or other streaming services?"
      a: "No. It plays music files that you own."
    - q: "Which Bluetooth headphones will work?"
      a: "We are designing for any headphones that support normal Bluetooth audio (A2DP with the SBC codec), which almost all do. AAC, aptX and LDAC are not planned for the first version."
    - q: "Is there a speaker?"
      a: "No. Leaving it out saves space for the battery."
    - q: "Will it be open source?"
      a: "Yes, that is the plan: board files, case and firmware. Our other projects are already on [GitHub](https://github.com/chili-chip)."

cta:
  title: "Help us get it right."
  text: "Tell us what your music player must do, and follow the first prototype as we build it."
  label: "Join our Discord"
  url: "https://discord.gg/xB9sPYKBZc"
---
