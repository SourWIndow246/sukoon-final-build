// Local weather from Open-Meteo, only when the person has switched it on in Settings.
// Nothing here ever throws: any trouble (no internet, a slow network, a bad answer, location turned
// off) gives `null`, and the chat simply carries on without weather.

import type { Db } from '../db/Db';
import { getSetting } from '../db/settings';
import { approximatePosition } from './location';

export type Weather = { tempC: number; feelsLikeC: number; humidity: number; at: string };

/** Feels-like at or above this is "hot". */
export const HOT_FEELS_LIKE_C = 38;
/** Temperature at or below this is "cold". */
export const COLD_C = 10;

/** The longest the whole weather lookup (finding the phone, then asking Open-Meteo) may take. */
export const WEATHER_TIMEOUT_MS = 5000;

export const isHot = (w: Weather): boolean => w.feelsLikeC >= HOT_FEELS_LIKE_C;
export const isCold = (w: Weather): boolean => w.tempC <= COLD_C;

/** Only the two-decimal position leaves the phone: about a kilometre, not a street. */
export function weatherUrl(lat: number, lon: number): string {
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m&timezone=auto'
  );
}

/** The result of `work`, or `null` once `ms` has passed. The timer never outlives the call. */
async function orNullAfter<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function readWeather(body: unknown): Weather | null {
  if (typeof body !== 'object' || body === null) return null;
  const current = (body as { current?: unknown }).current;
  if (typeof current !== 'object' || current === null) return null;
  const { temperature_2m, apparent_temperature, relative_humidity_2m } = current as Record<string, unknown>;
  if (
    typeof temperature_2m !== 'number' ||
    typeof apparent_temperature !== 'number' ||
    typeof relative_humidity_2m !== 'number' ||
    !Number.isFinite(temperature_2m) ||
    !Number.isFinite(apparent_temperature) ||
    !Number.isFinite(relative_humidity_2m)
  ) {
    return null;
  }
  return {
    tempC: Math.round(temperature_2m),
    feelsLikeC: Math.round(apparent_temperature),
    humidity: Math.round(relative_humidity_2m),
    at: new Date().toISOString(),
  };
}

/** Ask Open-Meteo for the weather at this spot. `null` on any failure or after `timeoutMs`. */
export async function fetchWeather(
  lat: number,
  lon: number,
  fetchFn: typeof fetch = fetch,
  timeoutMs: number = WEATHER_TIMEOUT_MS,
): Promise<Weather | null> {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const work = (async (): Promise<Weather | null> => {
    try {
      const response = await fetchFn(weatherUrl(lat, lon), controller ? { signal: controller.signal } : {});
      if (!response.ok) return null;
      return readWeather(await response.json());
    } catch {
      return null;
    }
  })();
  try {
    return await orNullAfter(work, timeoutMs);
  } finally {
    controller?.abort();
  }
}

type WeatherDeps = {
  position: () => Promise<{ lat: number; lon: number } | null>;
  fetchFn?: typeof fetch;
};

/**
 * The weather where the person is now, or `null` unless Settings has it switched on. The phone's
 * position is only read when the switch is on, and the whole lookup shares one time limit, so a
 * chat never waits longer than that.
 */
export async function currentWeather(
  db: Db,
  deps: WeatherDeps = { position: approximatePosition, fetchFn: fetch },
): Promise<Weather | null> {
  try {
    if ((await getSetting(db, 'weather')) !== 'on') return null;
    const startedAt = Date.now();
    const spot = await orNullAfter(deps.position(), WEATHER_TIMEOUT_MS);
    if (!spot) return null;
    const left = WEATHER_TIMEOUT_MS - (Date.now() - startedAt);
    if (left <= 0) return null;
    return await fetchWeather(spot.lat, spot.lon, deps.fetchFn ?? fetch, left);
  } catch {
    return null;
  }
}
