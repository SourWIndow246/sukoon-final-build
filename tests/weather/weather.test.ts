// Weather: the Open-Meteo request, the hot / cold rules, and the setting that gates it all.

import type { OpenDb } from '../../src/db/Db';
import { setSetting } from '../../src/db/settings';
import {
  COLD_C,
  HOT_FEELS_LIKE_C,
  currentWeather,
  fetchWeather,
  isCold,
  isHot,
  weatherUrl,
  type Weather,
} from '../../src/weather/weather';
import { closeDb, freshDb } from '../screens/currentDb';

const BODY = {
  current: { temperature_2m: 31.6, apparent_temperature: 38.4, relative_humidity_2m: 62.2 },
};

function okResponse(body: unknown): Response {
  return { ok: true, json: async () => body } as unknown as Response;
}

const sample: Weather = { tempC: 32, feelsLikeC: 38, humidity: 62, at: '2026-10-31T09:00:00.000Z' };

describe('weatherUrl', () => {
  it('rounds the coordinates to 2 decimals in the URL', () => {
    expect(weatherUrl(28.61394, 77.20902)).toContain('latitude=28.61&longitude=77.21');
  });

  it('asks only for temperature, feels-like and humidity', () => {
    expect(weatherUrl(28.61394, 77.20902)).toBe(
      'https://api.open-meteo.com/v1/forecast?latitude=28.61&longitude=77.21' +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m&timezone=auto',
    );
  });
});

describe('fetchWeather', () => {
  it('reads current temperature, feels-like and humidity', async () => {
    const fetchFn = jest.fn(async () => okResponse(BODY));

    const weather = await fetchWeather(28.61, 77.21, fetchFn as unknown as typeof fetch);

    expect(fetchFn).toHaveBeenCalledWith(weatherUrl(28.61, 77.21), expect.anything());
    expect(weather).toEqual({
      tempC: 32,
      feelsLikeC: 38,
      humidity: 62,
      at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
  });

  it.each([
    ['fetch rejects'],
    ['status 500'],
    ['bad JSON'],
    ['body without current'],
    ['a number missing'],
    ['a number that is text'],
    ['never resolves'],
  ])('returns null when %s', async (reason) => {
    const fetchFn = jest.fn((): Promise<Response> => {
      switch (reason) {
        case 'fetch rejects':
          return Promise.reject(new Error('offline'));
        case 'status 500':
          return Promise.resolve({ ok: false, status: 500, json: async () => BODY } as unknown as Response);
        case 'bad JSON':
          return Promise.resolve({
            ok: true,
            json: async () => {
              throw new SyntaxError('Unexpected token');
            },
          } as unknown as Response);
        case 'body without current':
          return Promise.resolve(okResponse({ hourly: {} }));
        case 'a number missing':
          return Promise.resolve(okResponse({ current: { temperature_2m: 30 } }));
        case 'a number that is text':
          return Promise.resolve(
            okResponse({
              current: { temperature_2m: '30', apparent_temperature: 31, relative_humidity_2m: 50 },
            }),
          );
        default:
          return new Promise<Response>(() => {});
      }
    });

    if (reason === 'never resolves') {
      jest.useFakeTimers();
      try {
        const pending = fetchWeather(1, 2, fetchFn as unknown as typeof fetch, 5000);
        await jest.advanceTimersByTimeAsync(5000);
        await expect(pending).resolves.toBeNull();
        expect(jest.getTimerCount()).toBe(0);
      } finally {
        jest.useRealTimers();
      }
      return;
    }

    await expect(fetchWeather(1, 2, fetchFn as unknown as typeof fetch)).resolves.toBeNull();
  });

  it('gives up when the body never arrives either', async () => {
    jest.useFakeTimers();
    try {
      const fetchFn = jest.fn(async () => ({ ok: true, json: () => new Promise(() => {}) }) as unknown as Response);
      const pending = fetchWeather(1, 2, fetchFn as unknown as typeof fetch, 5000);
      await jest.advanceTimersByTimeAsync(5000);
      await expect(pending).resolves.toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not leave its timer running after a quick answer', async () => {
    jest.useFakeTimers();
    try {
      const fetchFn = jest.fn(async () => okResponse(BODY));
      await fetchWeather(1, 2, fetchFn as unknown as typeof fetch, 5000);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('currentWeather', () => {
  let db: OpenDb;

  beforeEach(async () => {
    db = await freshDb();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDb();
  });

  it('is null when the setting is off, without asking for a position', async () => {
    const position = jest.fn(async () => ({ lat: 1, lon: 2 }));
    const fetchFn = jest.fn(async () => okResponse(BODY));
    await setSetting(db, 'weather', 'off');

    await expect(currentWeather(db, { position, fetchFn: fetchFn as unknown as typeof fetch })).resolves.toBeNull();
    expect(position).not.toHaveBeenCalled();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('is null when the setting was never saved', async () => {
    const position = jest.fn(async () => ({ lat: 1, lon: 2 }));

    await expect(currentWeather(db, { position })).resolves.toBeNull();
    expect(position).not.toHaveBeenCalled();
  });

  it('is null when position is null', async () => {
    const fetchFn = jest.fn(async () => okResponse(BODY));
    await setSetting(db, 'weather', 'on');

    const weather = await currentWeather(db, {
      position: async () => null,
      fetchFn: fetchFn as unknown as typeof fetch,
    });

    expect(weather).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('is the fetched weather when on', async () => {
    const fetchFn = jest.fn(async () => okResponse(BODY));
    await setSetting(db, 'weather', 'on');

    const weather = await currentWeather(db, {
      position: async () => ({ lat: 28.61394, lon: 77.20902 }),
      fetchFn: fetchFn as unknown as typeof fetch,
    });

    expect(weather).toMatchObject({ tempC: 32, feelsLikeC: 38, humidity: 62 });
    expect(fetchFn).toHaveBeenCalledWith(weatherUrl(28.61394, 77.20902), expect.anything());
  });

  it('is null after the time limit when the position never arrives', async () => {
    await setSetting(db, 'weather', 'on');
    jest.useFakeTimers();
    try {
      const fetchFn = jest.fn(async () => okResponse(BODY));
      const pending = currentWeather(db, {
        position: () => new Promise(() => {}),
        fetchFn: fetchFn as unknown as typeof fetch,
      });
      await jest.advanceTimersByTimeAsync(5000);
      await expect(pending).resolves.toBeNull();
      expect(fetchFn).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('is null, not an error, when the position lookup throws', async () => {
    await setSetting(db, 'weather', 'on');

    await expect(
      currentWeather(db, {
        position: async () => {
          throw new Error('location services off');
        },
      }),
    ).resolves.toBeNull();
  });

  it('is null, not an error, when the database cannot be read', async () => {
    jest.spyOn(db, 'first').mockRejectedValue(new Error('locked'));

    await expect(currentWeather(db, { position: async () => ({ lat: 1, lon: 2 }) })).resolves.toBeNull();
  });
});

describe('isHot and isCold', () => {
  it('uses the agreed limits', () => {
    expect(HOT_FEELS_LIKE_C).toBe(38);
    expect(COLD_C).toBe(10);
  });

  it.each([
    [38, true],
    [37, false],
  ])('isHot at feels-like %d is %s', (feelsLikeC, expected) => {
    expect(isHot({ ...sample, feelsLikeC })).toBe(expected);
  });

  it.each([
    [10, true],
    [11, false],
  ])('isCold at %d is %s', (tempC, expected) => {
    expect(isCold({ ...sample, tempC })).toBe(expected);
  });
});
