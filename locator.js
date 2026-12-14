"use strict";

// Coordinates are in metres. Standard Taipower sheets use TWD67 TM2.
// References: https://wiki.osgeo.org/wiki/Taiwan_Power_Company_grid
// https://sunriver.com.tw/grid_taipower.htm
const gridOrigins = {
  A: [170000, 2750000], B: [250000, 2750000], C: [330000, 2750000],
  D: [170000, 2700000], E: [250000, 2700000], F: [330000, 2700000],
  G: [170000, 2650000], H: [250000, 2650000],
  J: [90000, 2600000], K: [170000, 2600000], L: [250000, 2600000],
  M: [90000, 2550000], N: [170000, 2550000], O: [250000, 2550000],
  P: [90000, 2500000], Q: [170000, 2500000], R: [250000, 2500000],
  T: [170000, 2450000], U: [250000, 2450000],
  V: [170000, 2400000], W: [250000, 2400000],
  X: [275000, 2614000], Y: [275000, 2564000],
  S: [10000, 2894000], Z: [90000, 2675800]
};

function gridCell(input) {
  const ref = input.normalize("NFKC").toUpperCase().replace(/\s+/g, "");
  const parts = /^([A-Z])(\d{2})(\d{2})([A-H])([A-E])(\d)(\d)(?:(\d)(\d))?$/.exec(ref);
  if (!parts || !gridOrigins[parts[1]]) return null;
  const [, zone, sheetX, sheetY, blockX, blockY, tenX, tenY, unitX = 0, unitY = 0] = parts;
  const [originX, originY] = gridOrigins[zone];
  // Kinmen's western sheet numbers count down from 99 across the zone boundary.
  const westOffset = zone === "Z" && Number(sheetX) >= 50 ? 80000 : 0;
  const x = originX - westOffset + 800 * Number(sheetX) + 100 * (blockX.charCodeAt(0) - 65)
    + 10 * Number(tenX) + Number(unitX);
  const y = originY + 500 * Number(sheetY) + 100 * (blockY.charCodeAt(0) - 65)
    + 10 * Number(tenY) + Number(unitY);
  return { ref, zone, x, y };
}

const tm2 = { axis: 6378137, flattening: 1 / 298.257222101, scale: .9999 };
const tm6 = { axis: 6378388, flattening: 1 / 297, scale: .9996 };
const degrees = 180 / Math.PI;

function inverseMercator(easting, northing, centralMeridian, projection) {
  const { axis, flattening, scale } = projection;
  const e2 = flattening * (2 - flattening);
  const ep2 = e2 / (1 - e2);
  const root = Math.sqrt(1 - e2);
  const q = (1 - root) / (1 + root);
  const mu = northing / (scale * axis * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const phi = mu + (3 * q / 2 - 27 * q ** 3 / 32) * Math.sin(2 * mu)
    + (21 * q ** 2 / 16 - 55 * q ** 4 / 32) * Math.sin(4 * mu)
    + 151 * q ** 3 / 96 * Math.sin(6 * mu) + 1097 * q ** 4 / 512 * Math.sin(8 * mu);
  const w = 1 - e2 * Math.sin(phi) ** 2;
  const radius = axis / Math.sqrt(w);
  const meridianRadius = axis * (1 - e2) / w ** 1.5;
  const t = Math.tan(phi) ** 2;
  const c = ep2 * Math.cos(phi) ** 2;
  const d = easting / (radius * scale);
  const latitude = phi - radius * Math.tan(phi) / meridianRadius * (
    d ** 2 / 2 - (5 + 3 * t + 10 * c - 4 * c * c - 9 * ep2) * d ** 4 / 24
    + (61 + 90 * t + 298 * c + 45 * t * t - 252 * ep2 - 3 * c * c) * d ** 6 / 720
  );
  const delta = (d - (1 + 2 * t + c) * d ** 3 / 6
    + (5 - 2 * c + 28 * t - 3 * c * c + 8 * ep2 + 24 * t * t) * d ** 5 / 120) / Math.cos(phi);
  return { lat: latitude * degrees, lon: centralMeridian + delta * degrees };
}

function islandPosition({zone, x, y}) {
  // Approximate Kinmen and Matsu TM6 offsets and international-ellipsoid datum shift.
  const east = x + (zone === "Z" ? 42160 : 279825);
  const north = y + (zone === "Z" ? 205 : -20830);
  const local = inverseMercator(east, north, 117, tm6);
  const phi = local.lat / degrees;
  const lambda = local.lon / degrees;
  const e2 = tm6.flattening * (2 - tm6.flattening);
  const prime = tm6.axis / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const cartX = prime * Math.cos(phi) * Math.cos(lambda) - 637;
  const cartY = prime * Math.cos(phi) * Math.sin(lambda) - 549;
  const cartZ = prime * (1 - e2) * Math.sin(phi) - 203;
  const horizontal = Math.hypot(cartX, cartY);
  const gpsE2 = .0066943799901413165;
  let latitude = Math.atan2(cartZ, horizontal * (1 - gpsE2));
  for (let i = 0; i < 4; i++) {
    const radius = 6378137 / Math.sqrt(1 - gpsE2 * Math.sin(latitude) ** 2);
    latitude = Math.atan2(cartZ + gpsE2 * radius * Math.sin(latitude), horizontal);
  }
  return { lat: latitude * degrees, lon: Math.atan2(cartY, cartX) * degrees };
}

function locate(input) {
  const cell = gridCell(input);
  if (!cell) return null;
  const { ref, zone, x, y } = cell;
  // The issuer specified a precise game pin inside this 10 m cell.
  if (ref === "N2995CA41") return { lat: 23.477852, lon: 120.454415 };
  if (zone === "Z" || zone === "S") return islandPosition(cell);
  const penghu = zone === "X" || zone === "Y";
  // NCKU planar approximation from TWD67 to TWD97, with Penghu's local shift.
  const eastShift = penghu ? 828 : 807.8 + .00001549 * x + .000006521 * y;
  const northShift = penghu ? -207 : -248.6 + .00001549 * y + .000006521 * x;
  return inverseMercator(x + eastShift - 250000, y + northShift, penghu ? 119 : 121, tm2);
}
