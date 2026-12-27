---
title: "Credits"
description: "The people and projects behind the open source software, fonts, music and art that chilichip uses."
showDate: false
showAuthor: false
showReadingTime: false
showWordCount: false
sharingLinks: false
---

chilichip is built on other people's work. This page thanks them and says what we use and under which licence.

Did we miss you, or get something wrong? [Email us](mailto:chilichipelectronics@gmail.com) or [open an issue](https://github.com/chili-chip/chili-website/issues) and we will fix it.

## Console software

| What we use | By | Licence | Where |
| --- | --- | --- | --- |
| [32blit SDK](https://github.com/32blit/32blit-sdk) and [32blit tools](https://github.com/32blit/32blit-tools) | Pimoroni and the 32blit contributors | MIT | Our [console SDK](https://github.com/chili-chip/32blit-sdk), the [chilichip CLI](https://github.com/chili-chip/chilichip-cli) and every C++ game are built on them |
| [32blit boilerplate](https://github.com/32blit/32blit-boilerplate) | The 32blit contributors | MIT | The start of our [game template](https://github.com/chili-chip/game-template) |
| [Pico SDK](https://github.com/raspberrypi/pico-sdk), [Pico extras](https://github.com/raspberrypi/pico-extras) and [picotool](https://github.com/raspberrypi/picotool) | Raspberry Pi | BSD 3-Clause | Console firmware and games |
| [TinyUSB](https://github.com/hathach/tinyusb) | Ha Thach and contributors | MIT | USB on the console |
| [FatFs](http://elm-chan.org/fsw/ff/) | ChaN | BSD-style | Files on the console |
| [minimp3](https://github.com/lieff/minimp3) | Martin Fiedler and lieff | CC0 | Music in MP3 |
| [SDL](https://www.libsdl.org/) | Sam Lantinga and contributors | zlib | Games on a computer and in the browser |
| [Emscripten](https://emscripten.org/) | The Emscripten authors | MIT and NCSA | Games in the browser |

## Bitsy

[Bitsy](https://bitsy.org) is a little editor for little games, made by **Adam Le Doux** and [many contributors](https://github.com/chili-chip/chili-creator/blob/main/docs/bitsy/CREDITS.md). It is MIT licensed.

- The Bitsy editor in the [Chili Creator](https://creator.chilichip.eu/) has parts ported from the original.
- [citsy](https://github.com/chili-chip/citsy), our player, is a rewrite in C++ that uses Bitsy's fonts.
- [Mossland](https://ledoux.itch.io/mossland), which comes with the citsy player, is a game by Adam Le Doux.

chilichip is not affiliated with Bitsy.

## Music and art in our games

**Space Fighter.** The music is arranged from public domain songs on [The Mod Archive](https://modarchive.org):

| Song | Author |
| --- | --- |
| [XLR8](https://modarchive.org/module.php?205968) | Jam |
| [Highway Encounter](https://modarchive.org/module.php?211660) | Jam |
| [8-bit Castle](https://modarchive.org/module.php?195782) | Jam |
| [heatwave cruise](https://modarchive.org/module.php?208535) | Jam |
| [late night coffee](https://modarchive.org/module.php?208532) | Jam |
| [May is 4 Her](https://modarchive.org/module.php?197296) | Drozerix |

The ships, characters and other sprites are from the [8x8 Space Shooter Asset Pack](https://gvituri.itch.io/space-shooter) by **Gustavo Vituri**. They are not open source: please get them from the author's page, not from our game.

**Chili Beat and Chili RPG.** The colours are the [Sweetie 16](https://lospec.com/palette-list/sweetie-16) palette by **GrafxKid**. The Pepper Village example redraws [Micro Roguelike](https://kenney.nl/assets/micro-roguelike) by **Kenney** (CC0).

**chili-doom.** [Our port](https://github.com/chili-chip/chili-doom) only adds a thin layer. The game and its earlier ports are by [id Software](https://github.com/id-Software/DOOM), Simon Howard and the [Chocolate Doom](https://www.chocolate-doom.org/) contributors, Graham Sanderson ([rp2040-doom](https://github.com/kilograham/rp2040-doom)) and austinio7116 ([ThumbyDOOM](https://github.com/austinio7116/ThumbyDOOM)). GPL v2. DOOM is a trademark of id Software, and we are not affiliated with them.

## Hardware

- **Raspberry Pi** published the [RP2350A minimal design](https://datasheets.raspberrypi.com/rp2350/hardware-design-with-rp2350.pdf) that our [console board](https://github.com/chili-chip/chilichip-console-hardware) starts from. The symbol and footprint of the Radio Module 2 in our [VGC Zero board](https://github.com/chili-chip/vgc-zero-hardware) are theirs too.
- **The Pigweed authors** made the button footprints, from [Pigweed Kudzu](https://pigweed.googlesource.com/pigweed/kudzu/) (CC BY 4.0).
- **Waveshare** made the [RP2350-Plus](https://www.waveshare.com/wiki/RP2350-Plus) and display modules in our VGC Zero boards, and the 3D model of the RP2350-Plus.
- We draw our boards in [KiCad](https://www.kicad.org/).

## Websites and platform

| What we use | By | Licence |
| --- | --- | --- |
| [Hugo](https://gohugo.io/) | The Hugo authors | Apache 2.0 |
| [Blowfish](https://blowfish.page/), the theme of this site | Nuno Coração and contributors | MIT |
| [three.js](https://threejs.org/), for the 3D models | The three.js authors | MIT |
| [Font Awesome Free](https://fontawesome.com/) icons | Fonticons, Inc. | CC BY 4.0 |
| [Inter](https://github.com/rsms/inter) | The Inter Project Authors | SIL OFL 1.1 |
| [Syne](https://gitlab.com/bonjour-monde/fonderie/syne-typeface) | The Syne Project Authors | SIL OFL 1.1 |
| [IBM Plex Mono](https://github.com/IBM/plex) | IBM | SIL OFL 1.1 |
| [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/), for our docs sites | Martin Donath and contributors | MIT |
| [Angular](https://angular.dev/), for the chili platform | Google and contributors | MIT |
| [Django](https://www.djangoproject.com/) and [Django REST framework](https://www.django-rest-framework.org/), for the chili platform | Their authors and contributors | BSD 3-Clause |

These are the main ones. Each project also uses smaller packages, listed in its repository on [GitHub](https://github.com/chili-chip).

## Licence notices

This site serves three.js, the Blowfish theme, and our console software and games built with the 32blit SDK. They are under the MIT licence:

- three.js: Copyright © 2010-2026 three.js authors
- Blowfish: Copyright © 2022 Nuno Coração
- 32blit SDK: Copyright © 2019 Pimoroni Ltd

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

The font licences are next to the fonts: [Inter](/fonts/inter-OFL.txt), [Syne](/fonts/syne-OFL.txt), [IBM Plex Mono](/fonts/ibm-plex-mono-OFL.txt).
