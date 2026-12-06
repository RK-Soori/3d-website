/* ==========================================================================
   ALL EDITABLE COPY LIVES HERE.
   Figures below were read from the sources listed in `sources` at the dates
   given. Text is shown in uppercase by CSS — write it in normal case.
   Change a number only together with its source/date.
   ========================================================================== */

export default {
  site: {
    name: 'Skylitter',
    wordmark: 'SKYLITTER',
    tagline: 'Orbital debris, explained',
    missionLabel: 'ORBITAL-DEBRIS-BRIEFING',
    missionCode: 'SL-01',
    dataLabel: 'DATA',
    dataValue: 'ESA 17.11.2026',
    donateLabel: 'Sources',
    joinLabel: 'Learn-more',
    donateHref: '#sources',
    joinHref: '#closing',
    statusIdle: 'Orbit model: active',
    loadingLabel: 'Loading orbital model',
    readyLabel: 'Scroll progress',
  },

  hero: {
    kicker: 'Orbital debris / Space pollution',
    title: 'The sky is getting crowded',
    text:
      'Since Sputnik 1 in 1957, about 28,840 satellites have been launched. ESA now tracks about 47,520 objects in Earth orbit — ' +
      'and millions of fragments too small to follow. Scroll to see how it happened, and what can be done.',
    dataNote: 'Data: ESA Space Debris Office, 17 Nov 2026',
    scrollHint: 'Scroll to descend',
  },

  what: {
    kicker: '01 / What is space debris',
    title: 'Junk that never stops moving',
    text:
      'Space debris is every non-functional, human-made object in orbit or re-entering the atmosphere: dead satellites, spent rocket stages, ' +
      'and fragments from explosions and collisions. In low Earth orbit it travels at several kilometres per second, so even a ' +
      'millimetre-sized piece carries serious energy.',
    stats: [
      { value: 47520,   prefix: '~', label: 'Objects regularly tracked and catalogued', source: 'ESA · 17 Nov 2026' },
      { value: 1.5,     prefix: '',  suffix: ' M', decimals: 1, label: 'Estimated debris objects 1–10 cm (model)', source: 'ESA MASTER-8 · Feb 2026' },
      { text: '7–8 km/s',                                       label: 'Typical debris speed in low Earth orbit',  source: 'NASA ODPO' },
    ],
    note: 'Tracked = in the catalogues of space-surveillance networks. Smaller sizes are statistical model estimates, not counts. ESA also estimates 230 million objects of 1 mm–1 cm.',
  },

  how: {
    kicker: '02 / How it got there',
    title: 'Kessler syndrome',
    text:
      'In 1978 Donald Kessler and Burton Cour-Palais described a chain reaction: collisions create fragments, and fragments cause more collisions. ' +
      'ESA says that even with no new launches, debris would keep growing because break-ups add objects faster than they re-enter.',
    yearLabel: 'Year',
    countLabel: 'Tracked objects in orbit',
    note: 'Curve read from ESA\'s "count evolution" chart (rounded). End point: ESA, 17 Nov 2026.',
    // [year, tracked objects]. 1957 = Sputnik 1. 2025 ≈ ESA chart / report 2025 (39,246 end of 2024).
    // 2026.0 = 44,964 (ESA Space Environment Report 2026, end of 2025). 2026.88 = 47,520 (ESA, 17 Nov 2026).
    yearStart: 1957,
    yearEnd: 2026.88,
    countCurve: [
      [1957, 1], [1965, 700], [1970, 1900], [1980, 4100], [1990, 6500], [2000, 8000], [2007, 9300],
      [2010, 14400], [2020, 24400], [2025, 39246], [2026, 44964], [2026.88, 47520],
    ],
    events: [
      { year: 1957, title: 'Sputnik 1',                text: 'Launched on 4 October 1957, it starts the space age. ESA counts about 7,420 successful launches since.' },
      { year: 1978, title: 'A chain-reaction warning', text: 'Kessler and Cour-Palais publish "Collision frequency of artificial satellites: the creation of a debris belt".' },
      { year: 2007, title: 'Fengyun-1C',               text: 'On 11 January 2007 a ~958 kg weather satellite is deliberately destroyed at 843–863 km. NASA lists it among the events that significantly increased large debris in orbit.' },
      { year: 2009, title: 'Iridium 33 – Cosmos 2251', text: 'On 10 February 2009 two intact satellites (661 kg and 892 kg) collide near 780 km — one of four confirmed collisions between catalogued objects.' },
      { year: 2021, title: 'Kosmos 1408',              text: 'A Russian anti-satellite missile test in November 2021 shatters a satellite; ESA links the 2022 spike in re-entering debris to it.' },
      { year: 2024, title: 'Break-ups continue',       text: 'ESA reports over 3,000 newly catalogued fragments in 2024, mostly from propulsion-related break-ups.' },
      { year: 2025, title: 'Launch boom',              text: 'More than 300 launches and over 4,000 new payloads in 2025, as large constellations are deployed (ESA).' },
      { year: 2026, title: 'Today',                    text: 'ESA: about 47,520 tracked objects, more than 660 fragmentation events on record, over 17,600 tonnes in orbit (17 Nov 2026).' },
    ],
  },

  risks: {
    kicker: '03 / The risks',
    title: 'Why it matters on the ground',
    items: [
      { n: '01', title: 'Crewed missions',   text: 'The International Space Station normally manoeuvres away from tracked objects if collision chance exceeds 1 in 10,000.', stat: { value: 41, label: 'ISS avoidance manoeuvres since 1999', source: 'NASA ODPO' } },
      { n: '02', title: 'Everyday services', text: 'Navigation, weather and communications depend on working satellites sharing crowded orbits with debris.', stat: { value: 15700, prefix: '~', label: 'Satellites still functioning', source: 'ESA · 17 Nov 2026' } },
      { n: '03', title: 'Launch traffic',    text: 'Large constellations and rideshare missions mean more satellites per launch — and more objects to track and avoid.', stat: { value: 4000, prefix: '>', label: 'New payloads launched in 2025', source: 'ESA report 2026' } },
      { n: '04', title: 'Re-entries',        text: 'Intact satellites and rocket bodies now come back down every day; ESA added on-ground casualty risk to its 2026 report.', stat: { value: 3, prefix: '>', suffix: ' / day', label: 'Intact objects re-entering', source: 'ESA report 2026' } },
    ],
  },

  solutions: [
    {
      id: 'prevention', color: '#35D6FF', n: '04.1', kicker: '04 / Solution one', title: 'Prevention',
      text: 'The cheapest debris is the debris never created. ESA\'s Zero Debris approach aims to limit debris from all its future missions by 2030.',
      bullets: ['Vacate busy low orbits within 5 years of end of mission', 'Passivate batteries and tanks so stages cannot explode', 'Avoid destructive anti-satellite tests'],
      metric: { value: 90, prefix: '~', suffix: '%', label: 'LEO rocket bodies leaving orbit within the 25-year rule', source: 'ESA report 2025' },
    },
    {
      id: 'removal', color: '#19C3B1', n: '04.2', kicker: '04 / Solution two', title: 'Removal',
      text: 'Prevention alone is no longer enough, says ESA: active debris removal must become part of the solution. Missions like ClearSpace-1 test it.',
      bullets: ['Robotic capture of large, dangerous objects', 'Standard removal interfaces (ESA CAT demo)', 'Controlled de-orbit of old missions such as Aeolus and Cluster'],
      metric: { value: 50, suffix: '×', label: 'ESA Space Environment Health Index, 2025 (4 the year before)', source: 'ESA report 2026' },
    },
    {
      id: 'reuse', color: '#6BE04A', n: '04.3', kicker: '04 / Solution three', title: 'Reuse',
      text: 'ESA\'s long-term ambition is a circular economy in space: refuel, repair and recycle satellites instead of discarding them.',
      bullets: ['Refuel and repair in orbit', 'Recycle and reuse resources in space', 'Design satellites to be serviced — or to burn up completely'],
      metric: { value: 17600, prefix: '>', suffix: ' t', label: 'Mass of hardware already in Earth orbit', source: 'ESA · 17 Nov 2026' },
    },
  ],

  closing: {
    title: 'Become the part of a solution',
    text:
      'The fixes are known: stop creating debris, remove what is already there, and reuse what we launch. ' +
      'These are the places where the people doing the work publish their data.',
    joinLabel: '— Where to learn more —',
    status: 'Open',
    progress: '100%',
    linkLabel: 'Follow the link',
    rows: [
      { label: 'ESA Space Debris Office',            href: 'https://www.esa.int/Space_Safety/Space_Debris' },
      { label: 'ESA Space Environment Report 2026',  href: 'https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2026' },
      { label: 'ESA debris statistics (DISCOSweb)',  href: 'https://sdup.esoc.esa.int/discosweb/statistics/' },
      { label: 'ESA Zero Debris approach',           href: 'https://www.esa.int/Space_Safety/Clean_Space/ESA_s_Zero_Debris_approach' },
      { label: 'ESA Clean Space',                    href: 'https://www.esa.int/Space_Safety/Clean_Space' },
      { label: 'NASA Orbital Debris Program Office', href: 'https://orbitaldebris.jsc.nasa.gov/' },
      { label: 'NASA orbital debris FAQ',            href: 'https://orbitaldebris.jsc.nasa.gov/faq/' },
      { label: 'UN COPUOS (space sustainability)',   href: 'https://www.unoosa.org/oosa/en/ourwork/copuos/index.html' },
    ],
    updated: 'Page last updated: Dec 6, 2026',
    legal: 'Independent educational project. Not affiliated with ESA or NASA.',
    sourcesTitle: 'Sources',
    sources: [
      { label: 'ESA Space Debris Office — Space debris by the numbers (DISCOSweb), last update 17 Nov 2026', href: 'https://sdup.esoc.esa.int/discosweb/statistics/' },
      { label: 'ESA — Space debris by the numbers (esa.int)', href: 'https://www.esa.int/Space_Safety/Space_Debris/Space_debris_by_the_numbers' },
      { label: 'ESA — Space Environment Report 2026 (data to end of 2025; Issue 10, 1 May 2026)', href: 'https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2026' },
      { label: 'ESA — Space Environment Report 2025 (data to end of 2024)', href: 'https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2025' },
      { label: 'NASA Orbital Debris Program Office — FAQ (accessed Dec 2026)', href: 'https://orbitaldebris.jsc.nasa.gov/faq/' },
      { label: 'Kessler & Cour-Palais (1978), J. Geophys. Res. 83, 2637–2646', href: 'https://doi.org/10.1029/JA083iA06p02637' },
    ],
    credits: 'Earth textures: NASA Visible Earth / Blue Marble imagery (via the three.js examples); NASA is credited as a source and does not endorse this project. Visual direction inspired by a Zajno concept on Dribbble.',
  },
};
