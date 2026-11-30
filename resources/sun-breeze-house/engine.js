/* =====================================================================
   Sun & Breeze House: energy engine
   A simplified but genuinely physical model of a house:
   - the sun's real position for each month and hour (latitude-aware)
   - sunshine on every wall, window and the roof, with eaves, trees,
     pergolas and patios casting shade
   - heat moving by CONDUCTION (walls, roof, windows, floor),
     CONVECTION (air leaks, opening windows, sea breezes) and
     RADIATION (sunlight through glass, hot roofs, night sky)
   - thermal mass storing heat (a single "lumped" temperature node)
   - an hourly simulation of a typical day in every month
   ===================================================================== */
(function () {
'use strict';
const RAD = Math.PI / 180;
const LOT_C = 12, LOT_R = 10, CELL = 3, WALL_H = 2.7;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ---------- climates (Bureau of Meteorology long-term averages, rounded) ---------- */
const CLIMATES = {
  perth: {
    name: 'Perth', icon: '☀️', tag: 'Hot dry summers, mild wet winters', lat: -31.95,
    tmax: [31.2, 31.6, 29.6, 25.9, 22.4, 19.6, 18.6, 19.1, 20.5, 23.1, 26.4, 28.9],
    tmin: [17.8, 18.2, 16.5, 13.4, 10.3, 8.2, 7.3, 7.6, 8.9, 10.8, 13.9, 16.2],
    sun: [.86, .85, .8, .72, .6, .55, .56, .6, .66, .74, .8, .84],
    heatwave: {max: 42, min: 26, m: 0}, coldsnap: {max: 15, min: 3, m: 6},
    seaBreeze: true, elecCO2: .50, feedIn: .05, solarHW: .85, l7: 55,
    blurb: 'Perth\'s big problem is SUMMER heat. Block the hot sun (especially from the west), let the cool afternoon sea breeze (the "Fremantle Doctor") flow through, and use thermal mass to soak up heat during the day.'
  },
  canberra: {
    name: 'Canberra', icon: '❄️', tag: 'Cold frosty winters, warm summers', lat: -35.3,
    tmax: [28.0, 27.1, 24.5, 20.0, 15.6, 12.3, 11.4, 13.0, 16.2, 19.4, 22.7, 26.1],
    tmin: [13.2, 13.1, 10.7, 6.4, 2.2, 0.3, -1.0, 0.0, 2.7, 5.4, 8.6, 11.4],
    sun: [.7, .7, .68, .64, .58, .52, .56, .62, .62, .62, .64, .68],
    heatwave: {max: 38, min: 18, m: 0}, coldsnap: {max: 6, min: -6, m: 6},
    seaBreeze: false, elecCO2: .64, feedIn: .06, solarHW: .65, l7: 115,
    blurb: 'Canberra\'s big problem is WINTER cold, with frosty nights below zero. Catch the low winter sun through north windows, store its warmth in thermal mass, and trap it with insulation and double glazing.'
  },
  hobart: {
    name: 'Hobart', icon: '🌧️', tag: 'Cool all year, long chilly winters', lat: -42.9,
    tmax: [21.7, 21.7, 20.2, 17.3, 14.5, 12.0, 11.7, 12.9, 14.8, 16.8, 18.7, 20.3],
    tmin: [11.9, 12.1, 10.9, 9.0, 7.0, 5.0, 4.6, 5.2, 6.4, 7.8, 9.4, 10.9],
    sun: [.55, .55, .5, .46, .42, .4, .43, .46, .49, .5, .52, .53],
    heatwave: {max: 36, min: 16, m: 0}, coldsnap: {max: 8, min: 0, m: 6},
    seaBreeze: false, elecCO2: .15, feedIn: .06, solarHW: .55, l7: 125,
    blurb: 'Hobart needs heating for most of the year and almost never needs cooling. The winter sun is very low, so large north windows, great insulation and airtightness matter most.'
  }
};
CLIMATES.perth.breeze = [190, 300]; CLIMATES.perth.breezeName = 'the afternoon sea breeze (the "Fremantle Doctor") from the south-west';

/* ---------- more Australian weather stations (for real block locations) ---------- */
// [lat, lon, state, tmax x12, tmin x12, sunshine (summer, winter), sea breeze direction]
const ST = {
  geraldton: ['Geraldton', -28.8, 114.7, 'WA', [32.6, 33.3, 31.2, 28.3, 24.8, 21.7, 20.4, 20.9, 22.4, 24.6, 27.6, 30.3], [18.6, 19.4, 17.8, 15.0, 12.3, 10.2, 9.0, 8.9, 9.8, 11.4, 14.2, 16.6], [.88, .66], [180, 260]],
  busselton: ['Busselton', -33.65, 115.35, 'WA', [28.6, 28.8, 27.0, 24.0, 20.8, 18.2, 17.3, 17.7, 18.8, 20.9, 23.8, 26.5], [14.6, 15.0, 13.6, 11.4, 9.6, 8.0, 7.3, 7.4, 8.2, 9.6, 11.5, 13.4], [.84, .5], [200, 300]],
  albany: ['Albany', -35.02, 117.88, 'WA', [25.0, 25.3, 24.1, 21.9, 19.4, 17.2, 16.2, 16.6, 17.6, 19.2, 21.4, 23.4], [14.2, 14.9, 13.9, 12.0, 10.2, 8.4, 7.6, 7.6, 8.2, 9.4, 11.3, 12.9], [.7, .45], [100, 200]],
  kalgoorlie: ['Kalgoorlie', -30.75, 121.47, 'WA', [33.6, 32.1, 29.6, 25.3, 20.6, 17.5, 16.6, 18.6, 22.4, 26.1, 29.2, 32.2], [18.3, 17.9, 15.7, 11.8, 7.8, 5.3, 4.4, 5.1, 7.6, 10.6, 14.0, 16.6], [.85, .7], null],
  hedland: ['Port Hedland', -20.37, 118.62, 'WA', [36.4, 35.8, 36.6, 35.1, 30.4, 27.2, 26.9, 28.8, 31.8, 34.2, 35.6, 36.6], [25.6, 25.6, 24.8, 21.6, 17.1, 13.9, 12.2, 13.1, 15.5, 18.6, 21.4, 24.1], [.8, .85], [300, 360]],
  broome: ['Broome', -17.95, 122.24, 'WA', [33.3, 33.1, 33.8, 34.0, 31.4, 28.9, 28.8, 30.3, 31.6, 32.4, 33.3, 33.7], [26.3, 26.0, 25.5, 22.6, 18.2, 15.2, 13.7, 15.0, 18.6, 22.5, 25.0, 26.4], [.7, .88], [240, 320]],
  darwin: ['Darwin', -12.46, 130.84, 'NT', [31.8, 31.4, 31.9, 32.7, 32.0, 30.6, 30.5, 31.3, 32.5, 33.2, 33.2, 32.6], [24.8, 24.7, 24.5, 24.0, 22.1, 19.9, 19.3, 20.6, 23.0, 24.9, 25.3, 25.3], [.5, .9], [270, 350]],
  alice: ['Alice Springs', -23.7, 133.88, 'NT', [36.4, 35.1, 32.7, 28.1, 23.0, 19.8, 19.7, 22.6, 27.2, 30.9, 33.5, 35.3], [21.5, 20.7, 17.5, 12.6, 8.2, 5.0, 4.0, 6.0, 10.3, 14.8, 17.9, 20.2], [.85, .85], null],
  adelaide: ['Adelaide', -34.93, 138.6, 'SA', [29.4, 29.5, 26.4, 22.7, 19.0, 16.1, 15.3, 16.7, 19.1, 22.0, 25.3, 27.1], [17.2, 17.3, 15.3, 12.5, 10.3, 8.2, 7.5, 8.2, 9.8, 11.5, 14.0, 15.6], [.8, .5], [200, 290]],
  melbourne: ['Melbourne', -37.81, 144.96, 'VIC', [26.4, 26.6, 24.2, 20.6, 17.1, 14.4, 13.6, 15.0, 17.2, 19.7, 22.3, 24.4], [14.6, 15.2, 13.5, 10.8, 8.6, 6.6, 5.9, 6.6, 7.9, 9.6, 11.6, 13.3], [.62, .4], [170, 240]],
  sydney: ['Sydney', -33.87, 151.21, 'NSW', [26.0, 25.8, 24.8, 22.5, 19.8, 17.5, 17.0, 18.2, 20.3, 22.2, 23.7, 25.4], [19.0, 19.2, 17.8, 15.0, 12.0, 9.6, 8.4, 9.2, 11.4, 13.7, 15.9, 17.7], [.58, .6], [30, 120]],
  brisbane: ['Brisbane', -27.47, 153.03, 'QLD', [30.2, 29.9, 28.9, 27.0, 24.3, 21.9, 21.6, 22.8, 25.0, 26.6, 28.2, 29.4], [21.5, 21.4, 20.0, 17.4, 14.1, 11.4, 9.8, 10.7, 13.3, 16.1, 18.7, 20.4], [.6, .72], [30, 120]],
  cairns: ['Cairns', -16.92, 145.77, 'QLD', [31.6, 31.2, 30.5, 29.2, 27.5, 25.9, 25.7, 26.6, 28.1, 29.6, 30.9, 31.5], [23.6, 23.8, 23.1, 21.6, 19.7, 17.6, 16.6, 17.0, 18.3, 20.4, 22.1, 23.3], [.5, .65], [30, 120]],
  launceston: ['Launceston', -41.43, 147.14, 'TAS', [24.4, 24.5, 22.2, 18.6, 15.3, 12.6, 12.3, 13.4, 15.6, 18.0, 20.5, 22.4], [10.9, 10.9, 9.0, 6.5, 4.2, 2.3, 1.9, 2.9, 4.4, 6.1, 7.9, 9.6], [.6, .4], null],
  thredbo: ['Thredbo (alpine)', -36.5, 148.3, 'NSW', [21.0, 21.0, 18.0, 13.5, 9.5, 6.0, 4.5, 5.5, 8.5, 12.0, 15.5, 18.5], [7.5, 7.5, 5.5, 2.5, 0.0, -2.5, -3.5, -3.0, -1.5, 1.0, 3.5, 6.0], [.6, .45], null]
};
const STATE_CO2 = {WA: .5, NT: .54, SA: .25, VIC: .78, NSW: .64, ACT: .64, QLD: .71, TAS: .15};
const STATE_FEED = {WA: .05, NT: .09, SA: .06, VIC: .04, NSW: .06, ACT: .06, QLD: .06, TAS: .09};
function degreeDays(tmax, tmin) { let hdd = 0, cdd = 0; tmax.forEach((x, i) => { const m = (x + tmin[i]) / 2; hdd += Math.max(0, 18 - m) * DAYS[i]; cdd += Math.max(0, m - 22) * DAYS[i]; }); return {hdd, cdd}; }
const STATIONS = {perth: CLIMATES.perth, canberra: CLIMATES.canberra, hobart: CLIMATES.hobart};
CLIMATES.perth.lon = 115.86; CLIMATES.perth.state = 'WA'; CLIMATES.canberra.lon = 149.13; CLIMATES.canberra.state = 'ACT'; CLIMATES.hobart.lon = 147.33; CLIMATES.hobart.state = 'TAS';
for (const k in ST) {
  const [name, lat, lon, state, tmax, tmin, sun, breeze] = ST[k], dd = degreeDays(tmax, tmin);
  const summerS = sun[0], winterS = sun[1], sunM = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(m => { const w = (Math.cos((m - 6) * Math.PI / 6) + 1) / 2; return +(summerS * (1 - w) + winterS * w).toFixed(2); });
  const hotM = tmax.indexOf(Math.max(...tmax)), coldM = tmax.indexOf(Math.min(...tmax));
  const type = dd.cdd > 900 ? 'tropical' : dd.hdd > 1500 ? 'cold' : (Math.max(...tmax) > 32 && Math.min(...tmin) < 6) ? 'arid' : 'temperate';
  const info = {
    tropical: ['🌴', 'Hot and humid all year', 'This is a TROPICAL climate: it is hot almost all year and never really cold. Shade every wall and window, raise the house to catch breezes, and use cross-ventilation and ceiling fans. Thermal mass can hold heat overnight here, so lightweight houses often work best.'],
    cold: ['❄️', 'Cold winters, mild summers', 'This is a COLD climate. Heating is the big job: catch the low winter sun through north windows, store it in thermal mass, and trap it with thick insulation, double glazing and good draught sealing.'],
    arid: ['🏜️', 'Hot dry days, cold desert nights', 'This is a DESERT climate: very hot days but cool nights, even in summer. Heavy thermal mass soaks up daytime heat and releases it at night, when you can open up and flush it out. Shade the east and west.'],
    temperate: ['🌤️', 'Warm summers, cool winters', 'This is a TEMPERATE climate: you need to keep cool in summer AND warm in winter. North-facing windows with the right eaves, insulation, thermal mass and cross-ventilation all help.']
  }[type];
  STATIONS[k] = {name, lat, lon, state, tmax, tmin, sun: sunM, icon: info[0], tag: info[1], blurb: info[2], type,
    heatwave: {max: Math.round(Math.max(...tmax) + 8), min: Math.round(Math.max(...tmin) + 5), m: hotM}, coldsnap: {max: Math.round(Math.min(...tmax) - 5), min: Math.round(Math.min(...tmin) - 5), m: coldM},
    seaBreeze: !!breeze, breeze, breezeName: breeze ? 'the afternoon sea breeze' : null, elecCO2: STATE_CO2[state], feedIn: STATE_FEED[state],
    solarHW: type === 'cold' ? .58 : type === 'temperate' ? .72 : .88, l7: Math.round(35 + .035 * dd.hdd + .1 * dd.cdd)};
}
for (const k in STATIONS) { const c = STATIONS[k]; c.key = k; c.ground = c.tmax.reduce((a, b, i) => a + (b + c.tmin[i]) / 2, 0) / 12; }
const toRad = x => x * RAD;
function distKm(a, b, c, d) { const p = toRad(c - a), q = toRad(d - b), h = Math.sin(p / 2) ** 2 + Math.cos(toRad(a)) * Math.cos(toRad(c)) * Math.sin(q / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
function nearest(lat, lon) { let best = null; for (const k in STATIONS) { const s = STATIONS[k], d = distKm(lat, lon, s.lat, s.lon); if (!best || d < best.km) best = {key: k, km: d, name: s.name}; } return best; }
/* the climate a design uses: a preset city, or the exact block location with data from the nearest station */
const climCache = {};
function clim(D) {
  if (D.climate === 'custom' && D.loc && STATIONS[D.loc.station]) {
    const k = `${D.loc.lat},${D.loc.lon},${D.loc.station}`;
    if (!climCache[k]) { const s = STATIONS[D.loc.station]; climCache[k] = Object.assign({}, s, {lat: D.loc.lat, lon: D.loc.lon, name: 'Your block', near: s.name, nearKm: Math.round(distKm(D.loc.lat, D.loc.lon, s.lat, s.lon)), custom: true, icon: '📍'}); }
    return climCache[k];
  }
  return CLIMATES[D.climate] || CLIMATES.perth;
}
/* read a location from a Google Maps link, pasted coordinates, or degrees-minutes-seconds */
function parseLocation(text) {
  const s = String(text || '').trim(); if (!s) return {err: 'Paste a Google Maps link or coordinates first.'};
  if (/goo\.gl|maps\.app/i.test(s)) return {err: 'That\'s a short share link, which can\'t be read here. In Google Maps, right-click (or long-press) on your house and click the numbers at the top of the menu to copy the coordinates. Paste those instead.'};
  const pats = [/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/, /[?&](?:q|query|ll|center|destination|daddr)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(?:%20|\+)?(-?\d+(?:\.\d+)?)/i, /(?<![\d.])(-?\d{1,3}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)/];
  let lat = null, lon = null;
  for (const p of pats) { const m = s.match(p); if (m) { lat = +m[1]; lon = +m[2]; break; } }
  if (lat === null) { const m = s.match(/(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([NS])[\s,]+(\d+)°\s*(\d+)['′]\s*([\d.]+)["″]?\s*([EW])/i);
    if (m) { lat = (+m[1] + m[2] / 60 + m[3] / 3600) * (/s/i.test(m[4]) ? -1 : 1); lon = (+m[5] + m[6] / 60 + m[7] / 3600) * (/w/i.test(m[8]) ? -1 : 1); } }
  if (lat === null || !isFinite(lat) || !isFinite(lon)) return {err: 'Couldn\'t find coordinates in that. Try pasting numbers like -31.9523, 115.8613.'};
  if (lat > 0 && lon < 0) { /* probably swapped or northern */ }
  if (lat < -44.5 || lat > -9 || lon < 112 || lon > 154.5) {
    if (lon >= -44.5 && lon <= -9 && lat >= 112 && lat <= 154.5) { const t = lat; lat = lon; lon = t; }
    else return {err: `That location (${lat.toFixed(3)}, ${lon.toFixed(3)}) isn't in Australia. This game has Australian climate data only.`};
  }
  return {lat: +lat.toFixed(5), lon: +lon.toFixed(5)};
}

/* ---------- building options ---------- */
const O = {
  wall: {
    weatherboard: {label: 'Timber weatherboard', U: 2.2, mass: 5e3, cost: 0, desc: 'Light timber frame. Cheap, but has almost no thermal mass, so it heats up and cools down fast.'},
    brickveneer: {label: 'Brick veneer', U: 1.9, mass: 15e3, cost: 40, desc: 'Brick outside, timber frame inside. The brick is OUTSIDE the insulation, so its mass doesn\'t help much.'},
    doublebrick: {label: 'Double brick', U: 1.6, mass: 65e3, cost: 85, desc: 'The classic Perth house: two layers of brick. Lots of thermal mass inside to store warmth or coolness.'},
    rammed: {label: 'Rammed earth', U: 2.0, mass: 120e3, cost: 200, desc: 'Earth squashed into 30 cm thick walls. Huge thermal mass, but earth is a poor insulator, so add insulation in cold places.'},
    strawbale: {label: 'Straw bale', U: 0.22, mass: 25e3, cost: 70, desc: 'Bales of straw with lime render. A farm by-product that is an amazing insulator.'}
  },
  wallIns: [{v: 0, label: 'None', cost: 0}, {v: 1.5, label: 'R1.5', cost: 15}, {v: 2.5, label: 'R2.5', cost: 25}, {v: 3.5, label: 'R3.5', cost: 40}],
  roofIns: [{v: 0, label: 'None', cost: 0}, {v: 2, label: 'R2', cost: 10}, {v: 3.5, label: 'R3.5', cost: 15}, {v: 5, label: 'R5', cost: 21}, {v: 6, label: 'R6', cost: 26}],
  colour: {
    light: {label: 'Light', a: .3, wall: '#efe6d2', roof: '#e9e7e1'},
    medium: {label: 'Medium', a: .6, wall: '#c9a27e', roof: '#8d8f94'},
    dark: {label: 'Dark', a: .88, wall: '#6b5444', roof: '#33363c'}
  },
  floor: {
    raised: {label: 'Raised timber', U: 1.5, mass: 0, ach: .25, ground: false, cost: 0, desc: 'Timber floor on stumps. Cold air blows underneath and leaks up through the gaps.'},
    raisedIns: {label: 'Raised timber + insulation', U: .45, mass: 0, ach: .12, ground: false, cost: 25, desc: 'Insulation under the floorboards stops the cold air underneath stealing your heat.'},
    slab: {label: 'Concrete slab', U: .55, mass: 65e3, ach: 0, ground: true, cost: 10, desc: 'Concrete poured on the ground. Lots of thermal mass, and the earth below stays a steady temperature all year.'},
    slabIns: {label: 'Slab + edge insulation', U: .25, mass: 65e3, ach: 0, ground: true, cost: 30, desc: 'A slab with insulation around its edges and underneath. Keeps the mass but loses far less heat.'}
  },
  glazing: {
    single: {label: 'Single glazing', U: 5.8, shgc: .75, cost: 0, desc: 'One sheet of glass. Heat conducts straight through it.'},
    double: {label: 'Double glazing', U: 2.9, shgc: .65, cost: 300, desc: 'Two sheets of glass with a gap of still air. Air is a poor conductor, so less heat escapes.'},
    lowe: {label: 'Double + low-e coating', U: 1.9, shgc: .5, cost: 420, desc: 'A thin metal coating reflects heat radiation back to where it came from.'},
    triple: {label: 'Triple glazing', U: 1.0, shgc: .45, cost: 700, desc: 'Three sheets of glass. Used in very cold places like Europe and Canada.'}
  },
  frame: {
    alu: {label: 'Aluminium', m: 1.25, cost: 0, desc: 'Metal conducts heat very well, so aluminium frames leak heat.'},
    tbalu: {label: 'Thermally broken aluminium', m: 1.1, cost: 80, desc: 'A plastic strip inside the frame breaks the conduction path.'},
    timber: {label: 'Timber or uPVC', m: 1.0, cost: 130, desc: 'Timber and plastic are poor conductors, so the frames lose less heat.'}
  },
  cover: {
    none: {label: 'Nothing', night: 0, day: 1, cost: 0},
    blinds: {label: 'Blinds', night: .15, day: .6, cost: 90},
    curtains: {label: 'Heavy curtains + pelmets', night: .4, day: .5, cost: 180}
  },
  eaves: [0, .3, .45, .6, .9, 1.2],
  seal: {
    leaky: {label: 'Leaky', ach: 1.3, cost: 0, desc: 'Gaps around doors, windows and vents let air pour in and out.'},
    average: {label: 'Average', ach: .75, cost: 600, desc: 'Some weather strips on doors and windows.'},
    sealed: {label: 'Well sealed', ach: .35, cost: 2500, desc: 'Every gap sealed and an airtight membrane. Fresh air comes in when YOU choose.'}
  },
  heat: {
    none: {label: 'None', eff: 0, fuel: null, cost: 0},
    wood: {label: 'Wood fire', eff: .7, fuel: 'wood', cost: 4000},
    gas: {label: 'Gas heater', eff: .85, fuel: 'gas', cost: 2500},
    bar: {label: 'Electric bar heater', eff: 1, fuel: 'elec', cost: 150},
    split: {label: 'Reverse-cycle split', eff: 3.8, fuel: 'elec', cost: 3200},
    ducted: {label: 'Ducted reverse-cycle', eff: 2.8, fuel: 'elec', cost: 12000}
  },
  cool: {
    none: {label: 'None', eff: 0, cost: 0},
    evap: {label: 'Evaporative cooler', eff: 10, cost: 5000},
    split: {label: 'Split air-con', eff: 4.2, cost: 3200},
    ducted: {label: 'Ducted air-con', eff: 3.0, cost: 12000}
  },
  hw: {
    elec: {label: 'Electric storage', cost: 1200}, gas: {label: 'Gas', cost: 1600},
    solar: {label: 'Solar hot water', cost: 5000}, heatpump: {label: 'Heat pump', cost: 3800}
  },
  lights: {halogen: {label: 'Halogen', kwh: 1100, cost: 0}, led: {label: 'LED', kwh: 300, cost: 400}},
  appl: {standard: {label: 'Standard', kwh: 2700, cost: 0}, efficient: {label: '5-star efficient', kwh: 1800, cost: 1500}},
  dry: {dryer: {label: 'Electric dryer', kwh: 550, cost: 900}, line: {label: 'Clothesline', kwh: 0, cost: 300}},
  battery: [0, 5, 10, 13.5],
  win: {
    small: {label: 'Small window', w: 1.2, h: 1.0},
    medium: {label: 'Medium window', w: 1.8, h: 1.2},
    large: {label: 'Large window', w: 2.4, h: 1.5},
    door: {label: 'Glass sliding door', w: 2.4, h: 2.1}
  },
  rooms: {
    living: {label: 'Living', col: '#f2c46d', icon: '🛋️'},
    kitchen: {label: 'Kitchen', col: '#f29e6d', icon: '🍳'},
    bedroom: {label: 'Bedroom', col: '#9ec5f2', icon: '🛏️'},
    bathroom: {label: 'Bathroom', col: '#a8e0d6', icon: '🛁'},
    garage: {label: 'Garage', col: '#c7c2ba', icon: '🚗'}
  },
  yard: {
    lawn: {label: 'Lawn', icon: '', cost: 0},
    garden: {label: 'Garden bed', icon: '🌼', cost: 120},
    tree_d: {label: 'Deciduous tree', icon: '🌳', cost: 150},
    tree_e: {label: 'Evergreen tree', icon: '🌲', cost: 150},
    paving: {label: 'Paving', icon: '', cost: 60},
    pergola: {label: 'Pergola + vine', icon: '🍇', cost: 2500},
    patio: {label: 'Covered patio', icon: '⛱️', cost: 6000},
    pool: {label: 'Pool', icon: '🏊', cost: 30000},
    tank: {label: 'Water tank', icon: '🛢️', cost: 1800},
    line: {label: 'Clothesline', icon: '👕', cost: 300}
  }
};
const PRICE = {elec: .31, elecDay: 1.10, gas: .12, gasDay: .75, wood: .08, gasCO2: .19, woodCO2: .03};

const DEFAULT = () => ({
  name: '', climate: 'perth', rot: 0, cells: {}, yard: {}, win: {},
  wall: 'brickveneer', wallIns: 1, wallCol: 'medium', roofIns: 1, roofCol: 'dark', foil: false, roofVent: false,
  floor: 'slab', glazing: 'single', frame: 'alu', cover: 'blinds', extShade: false, eaves: .3, seal: 'average',
  heat: 'split', cool: 'split', fans: false, hw: 'elec', lights: 'halogen', appl: 'standard', dry: 'dryer',
  pv: 0, pvDir: 'N', battery: 0, heatSet: 20, coolSet: 25, openWin: true, curtains: true, blinds: true
});

/* ---------- the sun ---------- */
function sunVec(lat, doy, hour) {
  const d = 23.45 * Math.sin(2 * Math.PI * (284 + doy) / 365) * RAD, h = (hour - 12) * 15 * RAD, p = lat * RAD;
  return {E: -Math.cos(d) * Math.sin(h), N: Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(h), U: Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h)};
}
const MID_DOY = m => Math.round(15 + 30.42 * m);
function irradiance(s, sunshine) {
  if (s.U <= .03) return {beam: 0, diff: 0};
  const am = Math.min(30, 1 / s.U), dni = 1353 * Math.pow(.7, Math.pow(am, .678));
  return {beam: dni * sunshine, diff: dni * s.U * (.1 * sunshine + .3 * (1 - sunshine)) + 15 * s.U};
}
function tempAt(tmax, tmin, t) {
  t = ((t % 24) + 24) % 24;
  if (t >= 6 && t <= 15) return tmin + (tmax - tmin) * (1 - Math.cos(Math.PI * (t - 6) / 9)) / 2;
  const u = t > 15 ? t - 15 : t + 9;
  return tmax - (tmax - tmin) * (1 - Math.cos(Math.PI * u / 15)) / 2;
}
const foliage = (m, kind) => kind === 'tree_e' ? .85 : [10, 11, 0, 1, 2].includes(m) ? .8 : [3, 9].includes(m) ? .5 : .18;

/* ---------- geometry from the design ---------- */
const key = (r, c) => r + ',' + c;
const SIDES = {N: [-1, 0, 0], E: [0, 1, 90], S: [1, 0, 180], W: [0, -1, 270]};
function toENU(D, dx, up) { const r = D.rot * RAD; return [dx * Math.cos(r) + up * Math.sin(r), -dx * Math.sin(r) + up * Math.cos(r)]; }
function geometry(D) {
  const cells = Object.entries(D.cells), cond = cells.filter(([, t]) => t !== 'garage');
  const isHouse = (r, c) => !!D.cells[key(r, c)];
  const segs = [];
  for (const [k, t] of cond) {
    const [r, c] = k.split(',').map(Number);
    for (const s in SIDES) {
      const [dr, dc, a] = SIDES[s], nr = r + dr, nc = c + dc, nt = D.cells[key(nr, nc)];
      if (nt && nt !== 'garage') continue;
      const wk = `${r},${c},${s}`, wt = !nt ? D.win[wk] : null, win = wt ? Object.assign({type: wt}, O.win[wt]) : null;
      if (win) win.area = win.w * win.h;
      const mx = (c + .5 + dc * .5) * CELL, my = (r + .5 + dr * .5) * CELL;
      segs.push({r, c, s, key: wk, room: t, az: (D.rot + a) % 360, buffer: nt === 'garage', win, nr, nc, mx, my,
        nb: nt ? null : (D.yard[key(nr, nc)] || 'lawn'), area: CELL * WALL_H});
    }
  }
  const area = cond.length * CELL * CELL;
  // cross-ventilation: openable windows on opposite sides of the house
  const sides = new Set(segs.filter(g => g.win).map(g => g.s));
  const cross = (sides.has('N') && sides.has('S')) || (sides.has('E') && sides.has('W'));
  // micro-climate around the house (8 neighbours of every house cell)
  const around = new Set();
  for (const [k] of cells) { const [r, c] = k.split(',').map(Number);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= LOT_R || nc >= LOT_C || isHouse(nr, nc)) continue; around.add(key(nr, nc)); } }
  let green = 0, pave = 0;
  around.forEach(k => { const y = D.yard[k] || 'lawn'; if (y === 'paving') pave++; else if (['garden', 'tree_d', 'tree_e', 'pergola', 'pool'].includes(y)) green++; else if (y === 'lawn') green += .35; });
  const n = Math.max(1, around.size);
  const micro = -2.0 * green / n + 1.8 * pave / n;
  // trees and windbreaks
  const trees = Object.entries(D.yard).filter(([, y]) => y === 'tree_d' || y === 'tree_e').map(([k, y]) => { const [r, c] = k.split(',').map(Number); return {r, c, kind: y, x: (c + .5) * CELL, y: (r + .5) * CELL}; });
  let cx = 0, cy = 0; cells.forEach(([k]) => { const [r, c] = k.split(',').map(Number); cx += (c + .5) * CELL; cy += (r + .5) * CELL; });
  if (cells.length) { cx /= cells.length; cy /= cells.length; }
  let windbreak = 0;
  trees.filter(t => t.kind === 'tree_e').forEach(t => { const [E, N] = toENU(D, t.x - cx, cy - t.y), d = Math.hypot(E, N), az = (Math.atan2(E, N) / RAD + 360) % 360;
    if (d < 18 && az >= 200 && az <= 330) windbreak++; });
  return {segs, area, vol: area * WALL_H, cross, micro, green, pave, trees, windbreak: Math.min(2, windbreak), cx, cy, nCells: cond.length, garage: cells.length - cond.length};
}

/* how much of a window the eave shades (0..1) */
function eaveShade(depth, winH, s, az) {
  if (!depth) return 0;
  const cosH = s.E * Math.sin(az * RAD) + s.N * Math.cos(az * RAD);
  if (cosH <= .001) return 0;
  const drop = depth * s.U / cosH, gap = .6;
  return Math.max(0, Math.min(1, (drop - gap) / winH));
}
/* fraction of direct sun reaching a point on a wall after trees */
function treeShade(D, G, seg, s, m) {
  let f = 1;
  const hl = Math.hypot(s.E, s.N); if (hl < 1e-6) return 1;
  const sE = s.E / hl, sN = s.N / hl, tanAlt = s.U / hl;
  for (const t of G.trees) {
    const [E, N] = toENU(D, t.x - seg.mx, seg.my - t.y), d = Math.hypot(E, N);
    if (d < .5 || d > 16) continue;
    const along = E * sE + N * sN; if (along <= 0) continue;
    const across = Math.abs(E * sN - N * sE), R = t.kind === 'tree_e' ? 2.5 : 3;
    if (across > R) continue;
    const z = 1.5 + along * tanAlt, bot = t.kind === 'tree_e' ? 1 : 2.2, top = t.kind === 'tree_e' ? 9 : 7.5;
    if (z < bot || z > top) continue;
    f *= 1 - foliage(m, t.kind);
  }
  return f;
}

/* precompute sunshine on every surface for every month and hour */
function solarTables(D, G, C) {
  const T = [];
  const wallA = O.colour[D.wallCol].a;
  for (let m = 0; m < 12; m++) {
    const rows = [];
    for (let h = 0; h < 24; h++) {
      const s = sunVec(C.lat, MID_DOY(m), h + .5), I = irradiance(s, C.sun[m]);
      const row = {up: s.U > .03, hor: I.beam * Math.max(0, s.U) + I.diff, segs: []};
      for (const g of G.segs) {
        const cosI = Math.max(0, s.E * Math.sin(g.az * RAD) + s.N * Math.cos(g.az * RAD)) * (s.U > .03 ? 1 : 0);
        const beamWall = I.beam * cosI, diffWall = I.diff * .5 + .2 * row.hor * .5;
        let tree = beamWall > 0 ? treeShade(D, G, g, s, m) : 1;
        let cover = 1, coverDiff = 1;
        if (g.nb === 'pergola') { const dn = foliage(m, 'vine'); cover = 1 - Math.min(.9, dn * 1.05); coverDiff = 1 - dn * .5; }
        if (g.nb === 'patio') { cover = .05; coverDiff = .45; }
        const wallI = (beamWall * tree * cover + diffWall * coverDiff);
        let wb = 0, wd = 0;
        if (g.win) {
          const es = eaveShade(D.eaves, g.win.h, s, g.az);
          wb = beamWall * (1 - es) * tree * cover;
          wd = diffWall * (1 - .35 * Math.min(1, D.eaves / 1.2)) * coverDiff * (tree < 1 ? .85 : 1);
        }
        row.segs.push({wallI: wallI * wallA * .04, wb, wd});
      }
      // solar panels: 20 degree tilt toward chosen direction
      const pAz = {N: 0, E: 90, S: 180, W: 270}[D.pvDir] * RAD, b = 20 * RAD;
      const cosP = Math.max(0, s.E * Math.sin(b) * Math.sin(pAz) + s.N * Math.sin(b) * Math.cos(pAz) + s.U * Math.cos(b));
      row.pv = s.U > .03 ? I.beam * cosP + I.diff * (1 + Math.cos(b)) / 2 : 0;
      rows.push(row);
    }
    T.push(rows);
  }
  return T;
}

/* ---------- the hourly heat balance ---------- */
const INTERNAL = [250, 250, 250, 250, 250, 250, 350, 600, 600, 300, 300, 300, 350, 300, 300, 300, 450, 750, 800, 800, 700, 600, 450, 300];
function props(D, G) {
  const W = O.wall[D.wall], Uw = 1 / (1 / W.U + O.wallIns[D.wallIns].v), Ur = 1 / (.45 + O.roofIns[D.roofIns].v);
  const F = O.floor[D.floor], Gz = O.glazing[D.glazing], Fr = O.frame[D.frame];
  const Ug = Gz.U * Fr.m, shgc = Gz.shgc * (Fr.m > 1.15 ? .97 : 1);
  let opaque = 0, glass = 0; G.segs.forEach(g => { const a = g.area - (g.win ? g.win.area : 0); opaque += a; if (g.win) glass += g.win.area; });
  const C = G.area * (20e3 + F.mass) + opaque * W.mass;
  let ach = O.seal[D.seal].ach + F.ach; ach *= 1 - .12 * G.windbreak;
  const roofA = O.colour[D.roofCol].a * (D.foil ? .45 : 1) * (D.roofVent ? .85 : 1);
  return {Uw, Ur, Ug, shgc, Uf: F.U, ground: F.ground, C, ach, roofA, opaque, glass};
}
/*
  opts: {hvac:true|false, heatSet, coolSet, fans, profile: null|'heatwave'|'coldsnap', months:[...], record:true}
*/
function simulate(D, G, T, Cl, opts) {
  const P = props(D, G), V = G.vol, cover = O.cover[D.cover];
  const heatSet = opts.heatSet, coolSet = opts.coolSet + (opts.fans ? 2 : 0);
  const hasWin = G.segs.some(g => g.win);
  const bz = Cl.breeze, inB = az => bz[0] <= bz[1] ? az >= bz[0] && az <= bz[1] : az >= bz[0] || az <= bz[1];
  const breezeSegs = !!bz && G.segs.some(g => g.win && inB(g.az));
  const months = opts.months || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const out = {months: [], heat: 0, cool: 0, fanH: 0, comfy: 0, occ: 0};
  const dt = 600, SUB = 6;
  let Tin = null;
  for (const m of months) {
    let tmax = Cl.tmax[m], tmin = Cl.tmin[m];
    if (opts.profile === 'heatwave') { tmax = Cl.heatwave.max; tmin = Cl.heatwave.min; }
    if (opts.profile === 'coldsnap') { tmax = Cl.coldsnap.max; tmin = Cl.coldsnap.min; }
    const warm = Cl.tmax[m] >= 24;
    if (Tin === null || opts.profile) Tin = opts.profile ? (opts.profile === 'heatwave' ? (Cl.tmax[m] + Cl.tmin[m]) / 2 + 2 : (Cl.tmax[m] + Cl.tmin[m]) / 2) : (tmax + tmin) / 2 + 2;
    const rec = {m, heat: 0, cool: 0, hours: [], flows: {roof: 0, walls: 0, windows: 0, floor: 0, leaks: 0, vent: 0, sun: 0, people: 0, heater: 0, aircon: 0}, comfy: 0, occ: 0, fanH: 0};
    // the heatwave / cold snap days are preceded by typical days so the house starts from a realistic state
    const ndays = opts.profile ? 4 : 3;
    for (let day = 0; day < ndays; day++) {
      const last = day === ndays - 1;
      const dmax = opts.profile && day < ndays - 2 ? Cl.tmax[m] : tmax, dmin = opts.profile && day < ndays - 2 ? Cl.tmin[m] : tmin;
      for (let h = 0; h < 24; h++) {
        const row = T[m][h], occupied = h >= 7 && h <= 22;
        let hourT = 0, hourOut = 0, hourVent = false;
        for (let k = 0; k < SUB; k++) {
          const t = h + k / SUB;
          let Tout = tempAt(dmax, dmin, t);
          const ToutMicro = Tout + (row.up && Tout > 20 ? G.micro : 0);
          const sky = row.up ? 0 : -2.5 * Cl.sun[m];
          // behaviour
          const vent = opts.openWin && hasWin && Tin > (warm ? 22.5 : 25) && ToutMicro < Tin - 1 && Tout > 13;
          const blindsShut = opts.blinds && Tin > 23 && row.up;
          const curtainsShut = opts.curtains && !row.up && Tout < 18;
          const extShut = D.extShade && (Tin > 23 || Tout > 25);
          // CONDUCTION
          let qWalls = 0, qWin = 0, qSun = 0;
          for (let i = 0; i < G.segs.length; i++) {
            const g = G.segs[i], sr = row.segs[i];
            const opA = g.area - (g.win ? g.win.area : 0);
            if (g.buffer) { qWalls += P.Uw * opA * ((ToutMicro + Tin) / 2 - Tin); continue; }
            qWalls += P.Uw * opA * (ToutMicro + sr.wallI + sky * .3 - Tin);
            if (g.win) {
              qWin += P.Ug * g.win.area * (ToutMicro - Tin) * (curtainsShut ? 1 - cover.night : 1);
              let beam = sr.wb; const ew = (g.az > 45 && g.az < 135) || (g.az > 225 && g.az < 315);
              if (extShut && ew) beam *= .15;
              qSun += g.win.area * P.shgc * (beam + sr.wd) * (blindsShut ? cover.day : 1);
            }
          }
          const qRoof = P.Ur * G.area * (ToutMicro + P.roofA * row.hor * .04 + sky - Tin);
          const qFloor = P.Uf * G.area * ((P.ground ? Cl.ground : Tout) - Tin);
          const qLeak = .33 * P.ach * V * (ToutMicro - Tin);
          let achV = 0;
          if (vent) { achV = G.cross ? 8 : 3; if (breezeSegs && warm && h >= 12 && h <= 19) achV += 4; }
          const qVent = .33 * achV * V * (ToutMicro - Tin);
          const qPeople = INTERNAL[h] + G.area * .8;
          let net = qWalls + qWin + qSun + qRoof + qFloor + qLeak + qVent + qPeople;
          let Tn = Tin + net * dt / P.C, qH = 0, qC = 0;
          if (opts.hvac && occupied) {
            if (opts.heatOK && Tn < heatSet) { qH = (heatSet - Tn) * P.C / dt; Tn = heatSet; }
            else if (opts.coolOK && Tn > coolSet && !vent) { qC = (Tn - coolSet) * P.C / dt; Tn = coolSet; }
          }
          if (last) {
            const f = rec.flows, w = dt / 3600 / 1000; // kWh
            f.roof += qRoof * w; f.walls += qWalls * w; f.windows += qWin * w; f.floor += qFloor * w; f.leaks += qLeak * w; f.vent += qVent * w; f.sun += qSun * w; f.people += qPeople * w; f.heater += qH * w; f.aircon -= qC * w;
            rec.heat += qH * w; rec.cool += qC * w;
          }
          Tin = Tn; hourT += Tin / SUB; hourOut += Tout / SUB; hourVent = hourVent || vent;
        }
        if (last) {
          rec.hours.push({t: hourT, out: hourOut, vent: hourVent});
          if (occupied) { rec.occ++; const hi = 26 + (opts.fans ? 2 : 0); if (hourT >= 18 && hourT <= hi) rec.comfy++; if (opts.fans && hourT > 25) rec.fanH++; }
        }
      }
    }
    out.months.push(rec);
    const n = opts.profile ? 1 : DAYS[m];
    out.heat += rec.heat * n; out.cool += rec.cool * n; out.comfy += rec.comfy * n; out.occ += rec.occ * n; out.fanH += rec.fanH * n;
  }
  return out;
}

/* ---------- full assessment ---------- */
function assess(D) {
  const Cl = clim(D), G = geometry(D);
  if (!G.nCells) return null;
  const T = solarTables(D, G, Cl);
  const H = O.heat[D.heat], Co = O.cool[D.cool];
  const base = {openWin: D.openWin, curtains: D.curtains, blinds: D.blinds};
  const run = simulate(D, G, T, Cl, Object.assign({hvac: true, heatOK: D.heat !== 'none', coolOK: D.cool !== 'none', heatSet: D.heatSet, coolSet: D.coolSet, fans: D.fans}, base));
  const std = simulate(D, G, T, Cl, Object.assign({hvac: true, heatOK: true, coolOK: true, heatSet: 20, coolSet: 25, fans: false}, base));
  const free = simulate(D, G, T, Cl, Object.assign({hvac: false, heatSet: 20, coolSet: 25, fans: D.fans}, base));
  // energy use
  const e = {elec: 0, gas: 0, wood: 0}, use = {};
  use.heating = H.eff ? run.heat / H.eff : 0; if (H.fuel) e[H.fuel] += use.heating;
  use.cooling = Co.eff ? run.cool / Co.eff : 0; e.elec += use.cooling;
  use.fans = D.fans ? run.fanH * .15 : 0; e.elec += use.fans;
  const hwNeed = 3600;
  use.hotwater = D.hw === 'elec' ? hwNeed : D.hw === 'gas' ? hwNeed / .8 : D.hw === 'heatpump' ? hwNeed / 3.4 : hwNeed * (1 - Cl.solarHW);
  if (D.hw === 'gas') e.gas += use.hotwater; else e.elec += use.hotwater;
  use.lights = O.lights[D.lights].kwh; use.appliances = O.appl[D.appl].kwh + O.dry[D.dry].kwh;
  const hasPool = Object.values(D.yard).includes('pool'); use.pool = hasPool ? 1400 : 0;
  e.elec += use.lights + use.appliances + use.pool;
  // solar
  let pvDaily = 0; const pvM = [];
  for (let m = 0; m < 12; m++) { let s = 0; for (let h = 0; h < 24; h++) s += T[m][h].pv; const kwh = s / 1000 * D.pv * .4 * .8; pvM.push(kwh * DAYS[m]); pvDaily += kwh * DAYS[m]; }
  const gen = pvDaily;
  const selfFrac = Math.min(.92, .32 + D.battery / 22);
  const selfUse = Math.min(gen * selfFrac, e.elec), imp = e.elec - selfUse, exp = gen - selfUse;
  const bill = imp * PRICE.elec + 365 * PRICE.elecDay + e.gas * PRICE.gas + (e.gas > 0 ? 365 * PRICE.gasDay : 0) + e.wood * PRICE.wood - exp * Cl.feedIn;
  const co2 = imp * Cl.elecCO2 + e.gas * PRICE.gasCO2 + e.wood * PRICE.woodCO2 - exp * Cl.elecCO2;
  const total = e.elec + e.gas + e.wood;
  // star rating from the standard thermal load
  const load = (std.heat + std.cool) * 3.6 / G.area;
  const stars = Math.max(.5, Math.min(10, Math.round((7 + 1.25 * Math.log2(Cl.l7 / Math.max(1, load))) * 2) / 2));
  const coldM = Cl.tmax.indexOf(Math.min(...Cl.tmax)), hotM = Cl.tmax.indexOf(Math.max(...Cl.tmax));
  return {D, G, Cl, T, run, std, free, use, e, gen, pvM, selfUse, imp, exp, bill, co2, total, net: total - gen, load, stars,
    comfortFree: free.comfy / free.occ, comfortHVAC: run.comfy / run.occ, coldM, hotM, P: props(D, G), cost: costs(D, G)};
}
function day(D, a, m, profile, hvac) {
  const opts = {hvac: !!hvac, heatOK: D.heat !== 'none', coolOK: D.cool !== 'none', heatSet: D.heatSet, coolSet: D.coolSet, fans: D.fans, openWin: D.openWin, curtains: D.curtains, blinds: D.blinds, months: [m], profile};
  return simulate(D, a.G, a.T, a.Cl, opts).months[0];
}

/* ---------- build cost of the upgrades ---------- */
function costs(D, G) {
  const glass = G.segs.reduce((s, g) => s + (g.win ? g.win.area : 0), 0), nWin = G.segs.filter(g => g.win).length;
  const opaque = G.segs.reduce((s, g) => s + g.area - (g.win ? g.win.area : 0), 0), perim = G.segs.filter(g => !g.buffer).length * CELL;
  const ew = G.segs.filter(g => g.win && ((g.az > 45 && g.az < 135) || (g.az > 225 && g.az < 315))).length;
  const items = {
    walls: opaque * (O.wall[D.wall].cost + O.wallIns[D.wallIns].cost),
    roof: G.area * (O.roofIns[D.roofIns].cost + (D.foil ? 8 : 0)) + (D.roofVent ? 600 : 0),
    floor: G.area * O.floor[D.floor].cost,
    windows: glass * (O.glazing[D.glazing].cost + O.frame[D.frame].cost) + nWin * O.cover[D.cover].cost + (D.extShade ? ew * 600 : 0),
    eaves: perim * D.eaves * 150,
    sealing: O.seal[D.seal].cost,
    heating: O.heat[D.heat].cost + (D.cool === 'ducted' && D.heat === 'ducted' ? 0 : 0),
    cooling: (D.cool === 'ducted' && D.heat === 'ducted') ? 2000 : O.cool[D.cool].cost,
    fans: D.fans ? 900 : 0,
    hotwater: O.hw[D.hw].cost, lights: O.lights[D.lights].cost, appliances: O.appl[D.appl].cost + O.dry[D.dry].cost,
    solar: D.pv * 400, battery: D.battery * 900,
    garden: Object.values(D.yard).reduce((s, y) => s + (O.yard[y] ? O.yard[y].cost : 0), 0)
  };
  items.total = Object.values(items).reduce((a, b) => a + b, 0);
  return items;
}
/* the same house built as cheaply as possible (for payback) */
function basic(D) {
  return Object.assign({}, D, {wall: 'weatherboard', wallIns: 0, roofIns: 0, foil: false, roofVent: false, floor: 'raised', glazing: 'single', frame: 'alu', cover: 'none', extShade: false, eaves: 0, seal: 'leaky',
    fans: false, hw: 'elec', lights: 'halogen', appl: 'standard', dry: 'dryer', pv: 0, battery: 0, wallCol: D.wallCol, roofCol: 'dark'});
}

/* ---------- ideal eaves for a 1.5 m high north window ---------- */
function eaveCheck(Cl, depth) {
  const sumS = sunVec(Cl.lat, 355, 12), winS = sunVec(Cl.lat, 172, 12);
  return {summer: eaveShade(depth, 1.5, sumS, 0), winter: eaveShade(depth, 1.5, winS, 0)};
}
function bestEave(Cl) { if (Cl.type === 'tropical') return .9; let best = 0, score = -9; O.eaves.forEach(d => { const c = eaveCheck(Cl, d), s = c.summer - c.winter * 1.3; if (s > score + .02) { score = s; best = d; } }); return best; }

/* ---------- nature coach: tips about the design ---------- */
function tips(a) {
  const D = a.D, G = a.G, Cl = a.Cl, out = [], place = Cl.custom ? 'your block' : Cl.name;
  const add = (good, icon, text, weight) => out.push({good, icon, text, w: weight || 1});
  const facing = g => { const z = (g.az + 360) % 360; return z >= 315 || z < 45 ? 'N' : z < 135 ? 'E' : z < 225 ? 'S' : 'W'; };
  const glassBy = {N: 0, E: 0, S: 0, W: 0}; G.segs.forEach(g => { if (g.win) glassBy[facing(g)] += g.win.area; });
  const glass = Object.values(glassBy).reduce((x, y) => x + y, 0);
  const hot = Cl.tmax.some(t => t >= 26), cold = Math.min(...Cl.tmin) < 6;
  const tropical = Cl.type === 'tropical';
  if (tropical) {
    add(D.eaves >= .9, '🌴', D.eaves >= .9 ? `Wide ${D.eaves * 1000} mm eaves shade your walls all year. In the tropics there's no cold season to catch sun for!` : 'In the tropics you want shade ALL year, because there\'s no cold winter. Use wide eaves (900 mm or more) on every side.', 4);
    if (['doublebrick', 'rammed'].includes(D.wall)) add(false, '🪨', 'Heavy walls store the day\'s heat and release it at night, and tropical nights stay warm. Lightweight, well-shaded, breezy houses often work better here.', 2);
  }
  // north glass
  if (tropical) { /* winter sun is not wanted in the tropics */ }
  else if (glass > 0 && glassBy.N / glass >= .4) add(true, '☀️', `${Math.round(glassBy.N / glass * 100)}% of your glass faces north. In winter the low sun shines deep inside to warm the house for free.`, 3);
  else if (cold) add(false, '☀️', 'Not much glass faces north. In the southern hemisphere the winter sun is in the NORTH sky. North windows are free heaters!', 3);
  // west glass
  const westUnshaded = G.segs.filter(g => g.win && facing(g) === 'W' && !D.extShade && g.nb !== 'pergola' && g.nb !== 'patio' && !G.trees.some(t => t.kind === 'tree_d' || t.kind === 'tree_e')).reduce((s, g) => s + g.win.area, 0);
  if (hot && glassBy.W > 3 && westUnshaded > 2) add(false, '🌇', `You have ${glassBy.W.toFixed(1)} m² of west-facing glass. Hot afternoon sun blasts in low under the eaves. Shade it with a deciduous tree, a pergola with a vine, or external blinds.`, 4);
  else if (hot && glassBy.W > 0) add(true, '🌇', 'Your west windows have some shade from the harsh afternoon sun. Nice!', 1);
  // eaves
  const ideal = bestEave(Cl), ec = eaveCheck(Cl, D.eaves);
  if (glassBy.N > 0 && !tropical) {
    if (ec.summer > .7 && ec.winter < .25) add(true, '🏠', `Your ${D.eaves * 1000} mm eaves block ${Math.round(ec.summer * 100)}% of the high summer sun but let in ${Math.round((1 - ec.winter) * 100)}% of the low winter sun on north windows. That's using the sun's path!`, 3);
    else if (ec.summer <= .7) add(false, '🏠', `Your eaves are too short to block the high summer sun on north windows. Try about ${ideal * 1000} mm for ${place}.`, 3);
    else add(false, '🏠', `Your eaves are so deep they block the winter sun too. Try about ${ideal * 1000} mm for ${place}.`, 2);
  }
  // trees
  G.trees.forEach(t => {
    const [E, N] = toENU(D, t.x - G.cx, G.cy - t.y), az = (Math.atan2(E, N) / RAD + 360) % 360, d = Math.hypot(E, N);
    if (d > 16) return;
    const dir = az >= 315 || az < 45 ? 'N' : az < 135 ? 'E' : az < 225 ? 'S' : 'W';
    if (t.kind === 'tree_d' && (dir === 'W' || dir === 'N' || dir === 'E')) add(true, '🌳', `A deciduous tree on the ${({N: 'north', E: 'east', W: 'west'})[dir]} side shades you in summer, then drops its leaves to let the winter sun through. Nature's automatic shade!`, 2);
    if (t.kind === 'tree_e' && dir === 'N' && cold) add(false, '🌲', 'An evergreen tree on the north side blocks your winter sun all year. Use a deciduous tree there instead.', 3);
    if (t.kind === 'tree_e' && (az >= 200 && az <= 330)) add(true, '🌲', 'Evergreen trees to the west and south-west act as a windbreak, slowing cold winter winds that leak into the house.', 1);
  });
  if (!G.trees.length) add(false, '🌱', 'No trees yet! Trees shade walls and windows, and cool the air around the house as they "sweat" water (transpiration).', 2);
  // cross ventilation
  if (hot) { if (G.cross) add(true, '🌬️', `Windows on opposite sides let breezes flow right through (cross-ventilation)${Cl.breezeName ? ', perfect for catching ' + Cl.breezeName : ''}. Convection carries the heat out.`, 3);
    else add(false, '🌬️', 'Put windows on OPPOSITE sides of the house so breezes can flow through (cross-ventilation).', 3); }
  // roof
  if (hot && O.colour[D.roofCol].a > .7) add(false, '🏚️', 'A dark roof absorbs sunlight and gets scorching hot. That heat radiates down into the house. A light roof reflects it away.', 3);
  if (hot && O.colour[D.roofCol].a < .4) add(true, '🏚️', 'Your light-coloured roof reflects summer sunlight instead of absorbing it.', 2);
  if (O.roofIns[D.roofIns].v < 3.5) add(false, '🧶', 'Your ceiling needs more insulation. Insulation traps still air, which stops heat CONDUCTING through. Most heat is lost and gained through the roof!', 3);
  else add(true, '🧶', `${O.roofIns[D.roofIns].label} ceiling insulation acts like a thick doona for your house.`, 1);
  if (O.wallIns[D.wallIns].v === 0 && D.wall !== 'strawbale') add(false, '🧱', 'Your walls have no insulation, so heat conducts straight through them.', 2);
  // glazing
  if (cold && D.glazing === 'single') add(false, '🪟', 'Single glazing lets heat conduct straight out of windows on cold nights. Double glazing traps a layer of still air.', 3);
  // thermal mass
  const massive = ['doublebrick', 'rammed'].includes(D.wall) || O.floor[D.floor].ground;
  if (massive && !tropical && (glassBy.N > 4 || (hot && D.openWin))) add(true, '🪨', `Your thermal mass (${O.floor[D.floor].ground ? 'concrete slab' : ''}${O.floor[D.floor].ground && ['doublebrick', 'rammed'].includes(D.wall) ? ' + ' : ''}${['doublebrick', 'rammed'].includes(D.wall) ? O.wall[D.wall].label.toLowerCase() : ''}) soaks up heat during the day and releases it slowly at night.`, 2);
  if (!massive && !tropical) add(false, '🪨', 'Your house has very little thermal mass, so its temperature swings quickly. A concrete slab or brick or earth walls act like a heat "battery".', 2);
  // air leaks
  if (D.seal === 'leaky') add(false, '💨', 'Your house is leaky! Air pouring through gaps carries heat with it (convection). Sealing gaps is one of the cheapest upgrades.', 2);
  // micro-climate
  if (G.pave > 3) add(false, '🔥', 'Lots of paving around the house soaks up sun and radiates heat at the walls. Swap some for gardens or lawn.', 1);
  if (G.green > 4) add(true, '🌿', 'Gardens around the house keep the air next to your walls cooler.', 1);
  // living rooms facing north
  const livingN = G.segs.some(g => (g.room === 'living' || g.room === 'kitchen') && g.win && facing(g) === 'N');
  if (livingN) add(true, '🛋️', 'Your living area has north windows. Put the rooms you use most where the winter sun is.', 1);
  // garage buffer
  const garW = G.segs.some(g => g.buffer && (facing(g) === 'E' || facing(g) === 'W'));
  if (garW && hot) add(true, '🚗', 'The garage acts as a buffer zone, shielding the house from hot sun on that side.', 1);
  // services
  if (D.dry === 'line') add(true, '👕', 'Drying clothes on the line uses free solar and wind energy!', 1);
  if (D.pv === 0) add(false, '🔆', `Solar panels would turn ${place}'s sunshine into electricity.`, 2);
  else if (D.pvDir === 'S') add(false, '🔆', 'Your solar panels face south, away from the sun! In Australia panels should face north.', 3);
  if (D.hw === 'elec') add(false, '🚿', 'An electric storage hot water system is one of the biggest energy users. Try solar or heat-pump hot water.', 2);
  if (D.heat === 'bar') add(false, '🔌', 'Electric bar heaters turn 1 unit of electricity into 1 unit of heat. A reverse-cycle heat pump moves 3 to 4 units of heat for the same electricity!', 2);
  if (a.comfortFree > .8) add(true, '🏆', `Your house stays comfortable ${Math.round(a.comfortFree * 100)}% of the time with NO heater or air-con. That's a true natural house!`, 4);
  return out.sort((x, y) => (x.good - y.good) || (y.w - x.w));
}

window.ENGINE = {STATIONS, clim, nearest, parseLocation, distKm, LOT_C, LOT_R, CELL, WALL_H, DAYS, MONTHS, CLIMATES, O, PRICE, DEFAULT, sunVec, irradiance, geometry, assess, day, costs, basic, tips, eaveCheck, bestEave, toENU, foliage, key};
})();
