/** Recorrido por carretera [longitud, latitud] entre dos ciudades, guardado en /routes. */
export type RoadPath = readonly (readonly [number, number])[];

const cache = new Map<string, Promise<RoadPath | null>>();

function slug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
}

async function fetchPath(file: string): Promise<RoadPath | null> {
  try {
    const response = await fetch(`/routes/${file}.json`);
    if (!response.ok) return null;
    const body = (await response.json()) as { coordinates?: [number, number][] };
    return Array.isArray(body.coordinates) && body.coordinates.length > 1 ? body.coordinates : null;
  } catch {
    return null;
  }
}

/** Busca el recorrido en ambos sentidos; null si la ruta no está guardada. */
export function loadRoadPath(origin: string, destination: string): Promise<RoadPath | null> {
  const from = slug(origin);
  const to = slug(destination);
  const key = `${from}|${to}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetchPath(`${from}-${to}`).then(
      async (path) => path ?? (await fetchPath(`${to}-${from}`))?.slice().reverse() ?? null,
    );
    cache.set(key, pending);
  }
  return pending;
}
