const scenery = `<path d="M5 43Q14 34 25 39T53 38L55 46Q33 55 8 48Z" fill="#a5ba69" stroke="#738855"/><path d="M12 46Q27 48 44 44" fill="none" stroke="#d7d87f" stroke-width="2.5"/>`
const sun = `<g fill="none" stroke="#d28335" stroke-width="2.4"><path d="M30 7v6m0 34v6M7 30h6m34 0h6M14 14l4 4m24 24 4 4M14 46l4-4m24-24 4-4"/></g><circle cx="30" cy="30" r="13" fill="#ffbf47" stroke="#de8832" stroke-width="1.7"/><path d="M20 27q4-9 13-7" stroke="#ffe69d" stroke-width="2.7" fill="none"/>`
const house = `<path d="M9 42V27L22 14 36 27V44Z" fill="#fff0c6"/><path d="M35 27 51 24V42L35 45Z" fill="#dcb484"/><path d="M35 10h6v13h-6Z" fill="#bd7753"/><path d="M22 13 41 14 54 27 35 29Z" fill="#ce6543"/><path d="M7 29 22 12 37 29H32L22 19 12 30Z" fill="#ad4f39"/><path d="M18 43V35a4 4 0 0 1 8 0V43Z" fill="#4c8581"/><path d="M40 32v5l6-1v-5Z" fill="#e39b45"/><path d="M19 27q3-5 6 0v3h-6Z" fill="#6190a0"/><path d="M11 44q1-7 4-5l1 5m18-1q-2-6 4-5 1-5 5 1l2 4" fill="#689451" stroke="#59814a"/>`
const motifs = {
  town: `${scenery}<path d="M9 43V16h17v27M28 43V9h17v34" fill="#e3dac3"/><path d="M31 6h9v3h-9M6 16h22M26 10h21" fill="#8aa19b" stroke-width="2.5"/><path d="M14 20h7v5h-7ZM31 14h10v5H31Zm0 8h10v5H31Z" fill="#7fa7b3"/><path d="M9 27h33l5 6H6Z" fill="#d96147"/><path d="M15 28l-2 5m12-5v5m10-5 2 5" stroke="#fff5e4" stroke-width="5"/><path d="M13 35h9v8h-9Zm15 0h11v8H28Z" fill="#4e7886"/><path d="M45 17h7v12h-7Z" fill="#f3ae4d"/><path d="M47 43V31m-4 7q1-7 4-7t6 7" fill="#8fad6a"/>`,
  sakura: `<path d="M31 48q11-6 18-17-15-1-18 17M30 48Q14 49 8 38q16-3 22 10Z" fill="#8ca15e"/><path d="M30 21Q18 4 30 5q15-3 9 17 16-8 15 3 0 12-16 8 7 13-4 14-10 0-8-12-11 12-17 3-4-10 10-11Q5 18 14 12t16 9Z" fill="#f2a7ad"/><circle cx="30" cy="28" r="5" fill="#fff0bb"/><path d="m21 25 9 3 4-10m-4 10 10 2m-10-2-3 8" stroke="#d7705c"/>`,
  land: `<circle cx="41" cy="15" r="6" fill="#ffd268" stroke="#dfa34a"/><path d="M6 44 21 17 27 26 35 11 53 43Z" fill="#6d9993"/><path d="m21 17 7 13-7 8Z" fill="#527a73" stroke="none"/><path d="m35 11 17 32-17-5Z" fill="#547875" stroke="none"/><path d="m29 23 6-12 7 13-6-3-2 4Z" fill="#fff7df" stroke="#7a9085"/><path d="M7 41q9-11 20-4t24 0l3 7Q36 49 9 46Z" fill="#a6be69" stroke="#708949"/><path d="M25 36q20 1 7 5-8 2 18 3Q39 54 14 47q3-4 11-5 10-3 0-6Z" fill="#6fc5c9" stroke="#508f98"/><path d="M21 46h11m-2-7h3" stroke="#effffa"/>`,
  forest:
    scenery +
    `<path d="M7 40 15 22 23 41Z" fill="#588965"/><path d="M25 44q4-9-3-18l6 6 4-16 2 16 10-8-9 13v7Z" fill="#986142"/><path d="M13 27q-5-9 5-10 1-10 12-7 9-7 15 6 11 0 9 12-2 8-12 6-7 6-13 0-14 4-16-7Z" fill="#f199a5" stroke="#b56467"/><path d="M14 23q-3-6 6-7 5-10 14-4 8-3 9 5-3 8-12 5-8 7-17 1Z" fill="#ffc0b9" stroke="none"/><path d="M22 19h3m11-4h2m3 11h4M13 42h2m29-1h3" stroke="#fff1cb" stroke-width="2.3"/>`,
  build: scenery + house,
  road: `<path d="M5 40 31 27 55 37 32 52Z" fill="#b8ca76" stroke="#778b4e"/><path d="M18 46q8-11 22-13l7 2Q32 40 27 50Z" fill="#edc088" stroke="#c89961"/><path d="M9 39V20h5v5h5v-6h6v5h5v-6h6v5h5v-6h6v5h5v16l-11 1v-5a10 10 0 0 0-20 1v5Z" fill="#e6bc87"/><path d="M17 40Q16 22 31 24 47 23 45 39h-5Q41 22 29 29q-8 1-7 11Z" fill="#ffedc2"/><path d="M28 25v4m9-4-1 4m6 1-4 2m-17-2 3 2M9 31h8m28-2h7" stroke="#ad805c" fill="none"/><path d="M5 41q0-8 6-5 1-5 5-1l2 7m29-1q-2-6 2-5 5-4 6 3" fill="#7fa85d" stroke="#718c51"/>`,
  time:
    sun +
    `<path d="M27 41q2-7 9-5 6-7 12 1 9-1 7 7-1 5-8 5H29q-10-1-6-7Z" fill="#fffdf1" stroke="#b19f82"/>`,
  erase: `<g transform="rotate(36 30 30)"><rect x="15" y="8" width="29" height="43" rx="5" fill="#ec9890"/><path d="M15 30h29v13q0 8-6 8H21q-6 0-6-8Z" fill="#f2daaf"/><path d="M18 13h18" stroke="#ffcdc1" stroke-width="3"/></g><path d="M34 50h14m1-6h4" stroke-width="2"/>`,
  crest: `<path d="M28 22Q13 22 11 9q16-2 17 13Z" fill="#87a55e" stroke="#61774b"/><path d="M32 20Q33 6 50 8q-3 14-18 12Z" fill="#acc164" stroke="#7d944e"/><path d="M28 22q2-5 5 0" fill="none" stroke-width="2"/><path d="M14 41Q20 38 20 30a11 11 0 0 1 22 0q1 9 5 12-16 5-33-1Z" fill="#eeb158" stroke-width="1.7"/><path d="M23 35q0-9 6-10" fill="none" stroke="#fff3bf" stroke-width="3"/><circle cx="30" cy="46" r="4" fill="#c27b40"/>`,
}
const paths = {
  walk: 'M15.8 4a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0ZM5 12l2-3 5-2 3 4 4 1m-7-5-2 7 4.7 2.8 1.5 5.2M10 14l-2 4-4 3',
  mist: 'M5 7h8q2 0 2-2t-2-2M3 11h18M7 15h11q4 0 2 4M3 19h10',
  rain: 'M6 14a4.1 4.1 0 0 1 .7-8.1A5.6 5.6 0 0 1 17.3 7 3.6 3.6 0 0 1 18 14ZM7 17l-1 2m6-2-1.6 4m6.6-4-1 2',
  undo: 'M9 5 3 11l6 6M3 11h10c5 0 7 2 7 7',
  redo: 'M15 5l6 6-6 6m6-6H11c-5 0-7 2-7 7',
  audio: 'M3 9h4l5-4v14l-5-4H3ZM15 9q3 3 0 6m3-9q6 6 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
  photo: 'M3 8a1 1 0 0 1 1-1h4l2-3h4l2 3h4q1 0 1 2v9q0 2-2 2H5q-2 0-2-2Zm13 5a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  close: 'm6 6 12 12M18 6 6 18',
  down: 'm6 9 6 6 6-6',
  left: 'm15 5-7 7 7 7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  home: 'M3 11l9-8 9 8M6 9v11h12V9M9 20v-7h6v7',
  help: 'M9 8q0-3 3-3t3 3q0 2-2 3-1 .5-1 3m0 4v.2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  play: 'M6 4v16l14-8Z',
  pause: 'M8 5v14m8-14v14',
  save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  load: 'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
  new: 'M12 5v14m-7-7h14',
  hide: 'M3 3l18 18M5 7Q0 12 3 14q5 6 12 4m3-2q4-2 4-4-3-7-11-7m-3 7q0 4 4 4',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  hand: 'M6 13V7q0-3 3-1v4-6q1-3 3 0v6-6q3-2 3 1v6-4q3-1 3 2v5q0 7-6 7-4 0-7-6l-2-3q-.5-3 3 1Z',
  diameter: 'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0Zm4 4L17 8',
  full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
}
export function icon(key) {
  return motifs[key]
    ? `<svg aria-hidden="true" viewBox="0 0 60 60" stroke="#79583e" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">${motifs[key]}</svg>`
    : `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key] || ''}"/></svg>`
}
