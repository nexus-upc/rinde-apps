/** Coordenadas aproximadas [longitud, latitud] de ciudades del Perú para trazar la ruta del viaje. */
export const CITY_COORDINATES: Readonly<Record<string, readonly [number, number]>> = {
  lima: [-77.0428, -12.0464],
  callao: [-77.1181, -12.0566],
  trujillo: [-79.0288, -8.112],
  chimbote: [-78.5783, -9.0745],
  chiclayo: [-79.8409, -6.7714],
  piura: [-80.6328, -5.1945],
  tumbes: [-80.4528, -3.5669],
  huaraz: [-77.5278, -9.5278],
  huancayo: [-75.2049, -12.0651],
  ica: [-75.7286, -14.0678],
  pisco: [-76.2034, -13.71],
  nasca: [-74.9387, -14.8309],
  arequipa: [-71.5375, -16.409],
  moquegua: [-70.9356, -17.1956],
  tacna: [-70.2536, -18.0066],
  cusco: [-71.9675, -13.5319],
  puno: [-70.0199, -15.8402],
  juliaca: [-70.1333, -15.5],
  ayacucho: [-74.2236, -13.1588],
  cajamarca: [-78.5003, -7.1638],
  huanuco: [-76.2422, -9.9306],
  pucallpa: [-74.5539, -8.3791],
  tarapoto: [-76.3567, -6.4825],
  iquitos: [-73.2538, -3.7437],
};

/** Busca la ciudad sin distinguir tildes ni mayúsculas. */
export function cityCoordinates(name: string): readonly [number, number] | null {
  const key = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  return CITY_COORDINATES[key] ?? null;
}

/** Distancia aproximada en km entre dos puntos [longitud, latitud]. */
function distanceKm(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/**
 * Avance del recorrido entre 0 y 1 según la última posición del camión; null si falta algún
 * dato, para no inventar un porcentaje.
 */
export function routeProgress(
  origin: string,
  destination: string,
  position: readonly [number, number] | null,
): number | null {
  const from = cityCoordinates(origin);
  const to = cityCoordinates(destination);
  if (!from || !to || !position) return null;
  const total = distanceKm(from, to);
  if (total === 0) return null;
  const left = distanceKm(position, to);
  return Math.min(1, Math.max(0, 1 - left / total));
}
