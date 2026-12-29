# Amateur Aviation: Reveal.js deck

A beginner's tour of aviation as a Reveal.js deck with live 3D models.

Live at: https://tanay.tech/amateur-aviation-presentation/

[![Reveal.js](https://img.shields.io/badge/Reveal.js-5.1.0-F2E142?style=flat&logo=revealdotjs&logoColor=black)](https://revealjs.com)
[![three.js](https://img.shields.io/badge/three.js-r128-000000?style=flat&logo=threedotjs&logoColor=white)](https://threejs.org)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-222222?style=flat&logo=githubpages&logoColor=white)](https://tanay.tech/amateur-aviation-presentation/)
[![Website](https://img.shields.io/website?style=flat&url=https%3A%2F%2Ftanay.tech%2Famateur-aviation-presentation%2F&up_message=online&down_message=offline)](https://tanay.tech/amateur-aviation-presentation/)
[![pages-build-deployment](https://github.com/tanayseven/amateur-aviation-presentation/actions/workflows/pages/pages-build-deployment/badge.svg)](https://github.com/tanayseven/amateur-aviation-presentation/actions/workflows/pages/pages-build-deployment)
[![Last commit](https://img.shields.io/github/last-commit/tanayseven/amateur-aviation-presentation?style=flat)](https://github.com/tanayseven/amateur-aviation-presentation/commits/main)

83 slides: title (3D Cessna 182 Skylane), aerospace engines (3D cutaways), parts of an airplane (3D Cessna 172P), how a plane flies, flight control surfaces, the Cessna 182 cockpit (3D), parts of an airport (3D, with live traffic, airfield signs and a night view), the PAPI and glide slope, and learning to fly: a flight start to finish, radio, weather, navigation, airspace and rules, performance, emergencies, human factors and the licence path.

## Run
Open `index.html` through any local web server, for example:

    python3 -m http.server 8000

then visit http://localhost:8000 (slide numbers show in the URL, e.g. `#/28`). Reveal.js 5.1.0 and three.js r128 are in `lib/`, so no internet is needed
(only the Barlow web font loads from Google Fonts; it falls back to a system font offline).

## Keys
Arrow keys: change slide · S: speaker notes · F: fullscreen · Esc: overview · drag: orbit the 3D model

## Files
`index.html` holds the slides, the 3D airplane and the 3D airport. `cockpit.js` builds the 3D Cessna 182 cockpit and the small flight model that animates its dials. `engines3d.js` builds the nine cutaway engine models. `aircraft.js` holds the airframe shape helpers and the Cessna 182 Skylane and ATR 72 models. `signs.js` draws the airfield signs. `traffic.js` moves the aircraft around the airport. `lessons.js` draws the animated diagrams on the learning-to-fly slides.

## Credits
Phonetic alphabet audio: “NATO Phonetic Alphabet reading” by valeatory, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:NATO_Phonetic_Alphabet_reading.ogg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Cut into one clip per word in `audio/phonetic/` (see the LICENSE file there); the clips are shared under the same licence.
