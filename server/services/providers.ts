import { db } from '../db.ts';
import { KARNATAKA_DISTRICTS } from './mandiOptimizer.ts';
import {
  circuitBreakers,
  withRetryAndJitter,
  metricsCollector,
} from './runtimeInfra.ts';

export interface ProviderHealth {
  providerKey: string;
  displayName: string;
  category: string;
  status: string;
  mode: string;
  lastSyncAt: string | null;
  retryCount: number;
  notes: string;
}

export interface WeatherForecastDay {
  date: string;
  tempMaxC: number;
  tempMinC: number;
  rainfallMm: number;
  rainProbabilityPct: number;
  windMaxKmh: number;
  weatherCode: number;
  conditionLabel: string;
}

export interface CropWeatherRisk {
  category: 'rainfall' | 'heat' | 'harvest_timing' | 'transport' | 'supply';
  severity: 'low' | 'moderate' | 'high';
  title: string;
  advisory: string;
  basis: 'Measured Observation' | 'Short-Term Forecast' | 'AI Agronomic Interpretation';
}

export interface WeatherIntelligenceResponse {
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  current: {
    observationTime: string;
    temperatureC: number;
    humidityPct: number;
    rainfallMm: number;
    windSpeedKmh: number;
    weatherCode: number;
    conditionLabel: string;
  };
  dailyForecast: WeatherForecastDay[];
  cropRisks: CropWeatherRisk[];
  trustMetadata: {
    source: string;
    isVerifiedLive: boolean;
    retrievedAt: string;
    stale?: boolean;
    cacheAgeSeconds?: number;
    distinctionNotice: string;
  };
}

function decodeWmoWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code === 1 || code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Morning Fog / Mist';
  if (code >= 51 && code <= 57) return 'Light Drizzle';
  if (code >= 61 && code <= 65) return 'Rain Showers';
  if (code >= 66 && code <= 67) return 'Heavy Rain';
  if (code >= 80 && code <= 82) return 'Localized Showers';
  if (code >= 95) return 'Thunderstorm Risk';
  return 'Partly Cloudy';
}

export function deriveCropWeatherRisks(
  tempC: number,
  humidityPct: number,
  currentRainMm: number,
  windKmh: number,
  daily: WeatherForecastDay[],
  commodity = 'Tomato'
): CropWeatherRisk[] {
  const next3DaysRain = daily.slice(0, 3).reduce((s, d) => s + d.rainfallMm, 0);
  const maxTemp3d = Math.max(tempC, ...daily.slice(0, 3).map((d) => d.tempMaxC));
  const maxWind3d = Math.max(windKmh, ...daily.slice(0, 3).map((d) => d.windMaxKmh));

  const risks: CropWeatherRisk[] = [];

  // Rainfall / Moisture Risk
  if (next3DaysRain >= 25 || currentRainMm >= 8) {
    risks.push({
      category: 'rainfall',
      severity: 'high',
      title: 'Heavy Rainfall & Fungal Moisture Alert',
      advisory: `${next3DaysRain.toFixed(1)} mm rainfall forecast over the next 72 hours. Prioritize drainage in ${commodity} plots and avoid open sun-drying.`,
      basis: 'Short-Term Forecast',
    });
  } else if (next3DaysRain >= 8) {
    risks.push({
      category: 'rainfall',
      severity: 'moderate',
      title: 'Light-to-Moderate Showers Expected',
      advisory: `${next3DaysRain.toFixed(1)} mm cumulative rain forecast over 72 hours. Keep tarpaulins ready during ${commodity} loading.`,
      basis: 'Short-Term Forecast',
    });
  } else {
    risks.push({
      category: 'rainfall',
      severity: 'low',
      title: 'Dry Field Window Suitable for Harvesting',
      advisory: `Low precipitation (${next3DaysRain.toFixed(1)} mm / 72h). Favorable dry conditions for harvesting and grading ${commodity}.`,
      basis: 'Short-Term Forecast',
    });
  }

  // Heat / Perishability Risk
  if (maxTemp3d >= 35) {
    risks.push({
      category: 'heat',
      severity: 'high',
      title: 'Elevated Heat Stress & Post-Harvest Shrinkage',
      advisory: `Peak temperatures near ${maxTemp3d.toFixed(1)}°C. Harvest perishable lots before 08:30 AM and use ventilated crates to curb transit weight loss.`,
      basis: 'Measured Observation',
    });
  } else if (maxTemp3d >= 31) {
    risks.push({
      category: 'heat',
      severity: 'moderate',
      title: 'Warm Afternoon Canopy Conditions',
      advisory: `Daytime highs around ${maxTemp3d.toFixed(1)}°C with ${Math.round(humidityPct)}% humidity. Schedule mandi dispatch in early morning hours.`,
      basis: 'Measured Observation',
    });
  } else {
    risks.push({
      category: 'heat',
      severity: 'low',
      title: 'Temperate Mysore Plateau Conditions',
      advisory: `Comfortable ${tempC.toFixed(1)}°C ambient conditions minimize heat wilting during mandi transit.`,
      basis: 'Measured Observation',
    });
  }

  // Harvest timing & Transport
  risks.push({
    category: 'harvest_timing',
    severity: next3DaysRain >= 15 ? 'high' : 'low',
    title: 'Harvest & Dispatch Window Guidance',
    advisory:
      next3DaysRain >= 15
        ? `Consider advancing mature ${commodity} harvest by 24 hours ahead of incoming showers to protect brix/grade quality.`
        : `Standard 05:30–09:00 AM harvest window aligns cleanly with Mysuru Bandipalya APMC morning auction arrival.`,
    basis: 'AI Agronomic Interpretation',
  });

  risks.push({
    category: 'transport',
    severity: maxWind3d >= 35 || next3DaysRain >= 30 ? 'moderate' : 'low',
    title: 'Corridor Logistics & Road Exposure',
    advisory:
      next3DaysRain >= 30
        ? `Wet highway conditions likely along Mysuru–Mandya–Bengaluru routes; allow +20–30 min buffer and waterproof crate covers.`
        : `Clear corridor conditions (max gusts ${maxWind3d.toFixed(0)} km/h); normal freight timing expected across southern Karnataka APMCs.`,
    basis: 'AI Agronomic Interpretation',
  });

  risks.push({
    category: 'supply',
    severity: next3DaysRain >= 20 ? 'moderate' : 'low',
    title: 'Regional Mandi Arrival Supply Signal',
    advisory:
      next3DaysRain >= 20
        ? `Rain-interrupted harvesting across neighbouring taluks can temporarily tighten fresh vegetable arrivals 24–48 hours after rain.`
        : `Steady dry weather supports normal daily arrivals across Mysuru, Nanjangud, and Mandya mandis.`,
    basis: 'AI Agronomic Interpretation',
  });

  return risks;
}

/**
 * WeatherProvider: Fetches live weather observations & 7-day forecast from Open-Meteo
 * (no API key required, verified open meteorological service) with 30-minute SQLite caching.
 */
export async function getWeatherIntelligence(
  districtInput = 'Mysuru',
  commodity = 'Tomato',
  latOverride?: number,
  lngOverride?: number
): Promise<WeatherIntelligenceResponse> {
  const district = districtInput.trim() || 'Mysuru';
  const coords = KARNATAKA_DISTRICTS[district] || KARNATAKA_DISTRICTS.Mysuru;
  const lat = typeof latOverride === 'number' && Number.isFinite(latOverride) ? latOverride : coords.lat;
  const lng = typeof lngOverride === 'number' && Number.isFinite(lngOverride) ? lngOverride : coords.lng;

  // Check SQLite cache (< 30 minutes old)
  const cached = db
    .prepare(
      `SELECT * FROM weather_records
       WHERE lower(district) = lower(?)
         AND datetime(retrieved_at) >= datetime('now', '-30 minutes')
       ORDER BY id DESC LIMIT 1`
    )
    .get(district) as Record<string, unknown> | undefined;

  if (cached && latOverride === undefined) {
    const daily = JSON.parse(String(cached.forecast_json || '[]')) as WeatherForecastDay[];
    return {
      district: String(cached.district),
      state: String(cached.state),
      latitude: Number(cached.latitude),
      longitude: Number(cached.longitude),
      current: {
        observationTime: String(cached.observation_time),
        temperatureC: Number(cached.temperature_c),
        humidityPct: Number(cached.humidity_pct),
        rainfallMm: Number(cached.rainfall_mm),
        windSpeedKmh: Number(cached.wind_speed_kmh),
        weatherCode: Number(cached.weather_code),
        conditionLabel: decodeWmoWeatherCode(Number(cached.weather_code)),
      },
      dailyForecast: daily,
      cropRisks: deriveCropWeatherRisks(
        Number(cached.temperature_c),
        Number(cached.humidity_pct),
        Number(cached.rainfall_mm),
        Number(cached.wind_speed_kmh),
        daily,
        commodity
      ),
      trustMetadata: {
        source: String(cached.source),
        isVerifiedLive: Number(cached.is_verified_live) === 1,
        retrievedAt: String(cached.retrieved_at),
        stale: false,
        cacheAgeSeconds: Math.max(
          0,
          Math.round((Date.now() - new Date(`${String(cached.retrieved_at)}Z`).getTime()) / 1000)
        ),
        distinctionNotice:
          'Current metrics are live meteorological observations; 7-day projections are numerical weather forecasts; crop advisories are AI agronomic interpretations.',
      },
    };
  }

  const startedAt = Date.now();
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=Asia%2FKolkata&forecast_days=7`;
    const payload = await circuitBreakers.openMeteo.execute(() =>
      withRetryAndJitter(async () => {
        const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
        if (!response.ok) {
          throw new Error(`Open-Meteo returned HTTP ${response.status}`);
        }
        return (await response.json()) as {
          current?: {
            time: string;
            temperature_2m: number;
            relative_humidity_2m: number;
            precipitation: number;
            weather_code: number;
            wind_speed_10m: number;
          };
          daily?: {
            time: string[];
            weather_code: number[];
            temperature_2m_max: number[];
            temperature_2m_min: number[];
            precipitation_sum: number[];
            precipitation_probability_max: number[];
            wind_speed_10m_max: number[];
          };
        };
      })
    );

    const curr = payload.current;
    const dailyRaw = payload.daily;
    if (!curr || !dailyRaw) throw new Error('Incomplete Open-Meteo response');

    const dailyForecast: WeatherForecastDay[] = dailyRaw.time.map((dt, i) => ({
      date: dt,
      tempMaxC: Number((dailyRaw.temperature_2m_max[i] ?? 30).toFixed(1)),
      tempMinC: Number((dailyRaw.temperature_2m_min[i] ?? 19).toFixed(1)),
      rainfallMm: Number((dailyRaw.precipitation_sum[i] ?? 0).toFixed(1)),
      rainProbabilityPct: Math.round(dailyRaw.precipitation_probability_max[i] ?? 10),
      windMaxKmh: Number((dailyRaw.wind_speed_10m_max[i] ?? 12).toFixed(1)),
      weatherCode: Number(dailyRaw.weather_code[i] ?? 1),
      conditionLabel: decodeWmoWeatherCode(Number(dailyRaw.weather_code[i] ?? 1)),
    }));

    const nowIso = new Date().toISOString();
    const sourceLabel = 'Open-Meteo Meteorological Feed (Live Verified)';

    db.prepare(
      `INSERT INTO weather_records (
        district, state, latitude, longitude, observation_time,
        temperature_c, humidity_pct, rainfall_mm, wind_speed_kmh,
        weather_code, forecast_json, source, is_verified_live, retrieved_at
      ) VALUES (?, 'Karnataka', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))`
    ).run(
      district,
      lat,
      lng,
      curr.time,
      curr.temperature_2m,
      curr.relative_humidity_2m,
      curr.precipitation,
      curr.wind_speed_10m,
      curr.weather_code,
      JSON.stringify(dailyForecast),
      sourceLabel
    );

    db.prepare(
      `UPDATE data_sources
       SET status = 'healthy', mode = 'verified_live', last_sync_at = datetime('now'), retry_count = 0,
           notes = 'Live Open-Meteo API active for Karnataka coordinates'
       WHERE provider_key = 'weather_open_meteo'`
    ).run();

    db.prepare(
      `INSERT INTO sync_logs (provider_key, status, records_processed, duration_ms, message)
       VALUES ('weather_open_meteo', 'success', ?, ?, ?)`
    ).run(dailyForecast.length, Date.now() - startedAt, `Synced live weather for ${district}`);

    return {
      district,
      state: 'Karnataka',
      latitude: lat,
      longitude: lng,
      current: {
        observationTime: curr.time,
        temperatureC: Number(curr.temperature_2m.toFixed(1)),
        humidityPct: Math.round(curr.relative_humidity_2m),
        rainfallMm: Number(curr.precipitation.toFixed(1)),
        windSpeedKmh: Number(curr.wind_speed_10m.toFixed(1)),
        weatherCode: curr.weather_code,
        conditionLabel: decodeWmoWeatherCode(curr.weather_code),
      },
      dailyForecast,
      cropRisks: deriveCropWeatherRisks(
        curr.temperature_2m,
        curr.relative_humidity_2m,
        curr.precipitation,
        curr.wind_speed_10m,
        dailyForecast,
        commodity
      ),
      trustMetadata: {
        source: sourceLabel,
        isVerifiedLive: true,
        retrievedAt: nowIso,
        distinctionNotice:
          'Current metrics are live meteorological observations from Open-Meteo; 7-day projections are numerical weather forecasts; crop advisories are AI agronomic interpretations.',
      },
    };
  } catch (err) {
    metricsCollector.recordExternalFailure();
    const errMsg = err instanceof Error ? err.message : 'Weather fetch failed';
    db.prepare(
      `UPDATE data_sources
       SET status = 'degraded', retry_count = retry_count + 1, notes = ?
       WHERE provider_key = 'weather_open_meteo'`
    ).run(`Live weather temporarily unavailable (${errMsg}); serving last cached/climatological baseline`);

    db.prepare(
      `INSERT INTO sync_logs (provider_key, status, records_processed, duration_ms, message)
       VALUES ('weather_open_meteo', 'fallback', 0, ?, ?)`
    ).run(Date.now() - startedAt, errMsg);

    // Fallback to latest stored record if any, otherwise clearly labeled seasonal climatology baseline
    const latestStored = db
      .prepare('SELECT * FROM weather_records WHERE lower(district) = lower(?) ORDER BY id DESC LIMIT 1')
      .get(district) as Record<string, unknown> | undefined;

    if (latestStored) {
      const daily = JSON.parse(String(latestStored.forecast_json || '[]')) as WeatherForecastDay[];
      return {
        district: String(latestStored.district),
        state: String(latestStored.state),
        latitude: Number(latestStored.latitude),
        longitude: Number(latestStored.longitude),
        current: {
          observationTime: String(latestStored.observation_time),
          temperatureC: Number(latestStored.temperature_c),
          humidityPct: Number(latestStored.humidity_pct),
          rainfallMm: Number(latestStored.rainfall_mm),
          windSpeedKmh: Number(latestStored.wind_speed_kmh),
          weatherCode: Number(latestStored.weather_code),
          conditionLabel: decodeWmoWeatherCode(Number(latestStored.weather_code)),
        },
        dailyForecast: daily,
        cropRisks: deriveCropWeatherRisks(
          Number(latestStored.temperature_c),
          Number(latestStored.humidity_pct),
          Number(latestStored.rainfall_mm),
          Number(latestStored.wind_speed_kmh),
          daily,
          commodity
        ),
        trustMetadata: {
          source: `${String(latestStored.source)} (Cached Fallback)`,
          isVerifiedLive: false,
          retrievedAt: String(latestStored.retrieved_at),
          stale: true,
          distinctionNotice:
            'Serving most recent cached meteorological observation (stale fallback) because live upstream API was unreachable.',
        },
      };
    }

    const baseDate = new Date();
    const fallbackDaily: WeatherForecastDay[] = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(baseDate.getTime() + i * 86400 * 1000);
      return {
        date: d.toISOString().slice(0, 10),
        tempMaxC: Number((28.5 + (i % 3) * 0.8).toFixed(1)),
        tempMinC: Number((18.2 + (i % 2) * 0.6).toFixed(1)),
        rainfallMm: i === 2 ? 6.5 : i === 5 ? 11.2 : 0.4,
        rainProbabilityPct: i === 2 ? 45 : i === 5 ? 60 : 15,
        windMaxKmh: 13.5,
        weatherCode: i === 5 ? 61 : 2,
        conditionLabel: i === 5 ? 'Rain Showers' : 'Partly Cloudy',
      };
    });

    return {
      district,
      state: 'Karnataka',
      latitude: lat,
      longitude: lng,
      current: {
        observationTime: baseDate.toISOString(),
        temperatureC: 27.4,
        humidityPct: 64,
        rainfallMm: 0,
        windSpeedKmh: 11.2,
        weatherCode: 2,
        conditionLabel: 'Partly Cloudy',
      },
      dailyForecast: fallbackDaily,
      cropRisks: deriveCropWeatherRisks(27.4, 64, 0, 11.2, fallbackDaily, commodity),
      trustMetadata: {
        source: 'Karnataka Plateau Seasonal Baseline (Offline Fallback — Not Live Weather)',
        isVerifiedLive: false,
        retrievedAt: baseDate.toISOString(),
        distinctionNotice:
          'Upstream live weather API could not be reached from this environment; displaying clearly labeled seasonal baseline figures.',
      },
    };
  }
}

/**
 * MarketProvider: Syncs live daily Karnataka APMC records from data.gov.in AGMARKNET API
 * when DATA_GOV_API_KEY is configured, otherwise validates the reference baseline transparently.
 */
export async function syncAgmarknetMarketFeed(): Promise<{
  mode: 'verified_live' | 'reference_baseline';
  recordsProcessed: number;
  message: string;
}> {
  const startedAt = Date.now();
  const apiKey = process.env.DATA_GOV_API_KEY?.trim();

  if (!apiKey) {
    const count = (db.prepare('SELECT COUNT(*) AS c FROM market_prices').get() as { c: number }).c;
    const msg =
      'DATA_GOV_API_KEY is not configured. Operating transparently on validated Mysuru & Karnataka APMC Reference Baseline dataset.';
    db.prepare(
      `UPDATE data_sources
       SET status = 'healthy', mode = 'reference_baseline', last_sync_at = datetime('now'), notes = ?
       WHERE provider_key = 'agmarknet_data_gov'`
    ).run(msg);
    db.prepare(
      `INSERT INTO sync_logs (provider_key, status, records_processed, duration_ms, message)
       VALUES ('agmarknet_data_gov', 'baseline_verified', ?, ?, ?)`
    ).run(count, Date.now() - startedAt, msg);

    return { mode: 'reference_baseline', recordsProcessed: count, message: msg };
  }

  try {
    // Official data.gov.in AGMARKNET daily commodity price resource
    const url = `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=${encodeURIComponent(
      apiKey
    )}&format=json&limit=100&filters%5Bstate%5D=Karnataka`;
    const data = await circuitBreakers.agmarknet.execute(() =>
      withRetryAndJitter(async () => {
        const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
        if (!res.ok) throw new Error(`data.gov.in returned HTTP ${res.status}`);
        return (await res.json()) as {
          records?: Array<{
            state?: string;
            district?: string;
            market?: string;
            commodity?: string;
            grade?: string;
            arrival_date?: string;
            min_price?: string;
            max_price?: string;
            modal_price?: string;
          }>;
        };
      })
    );

    const records = data.records || [];
    let processed = 0;
    const upsertPrice = db.prepare(`
      INSERT INTO market_prices (
        commodity_id, mandi_id, observation_date, min_price, max_price, modal_price,
        unit, price_per_kg, grade, source, is_verified_live, validation_status, freshness_label, retrieved_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'quintal', ?, ?, 'AGMARKNET via data.gov.in (Official Daily Report)', 1, 'validated', 'verified_daily_report', datetime('now'))
      ON CONFLICT(commodity_id, mandi_id, observation_date, grade)
      DO UPDATE SET min_price = excluded.min_price,
                    max_price = excluded.max_price,
                    modal_price = excluded.modal_price,
                    price_per_kg = excluded.price_per_kg,
                    is_verified_live = 1,
                    freshness_label = 'verified_daily_report',
                    retrieved_at = datetime('now')
    `);

    for (const rec of records) {
      const modal = Number(rec.modal_price);
      const minP = Number(rec.min_price);
      const maxP = Number(rec.max_price);
      if (!Number.isFinite(modal) || modal <= 0 || !rec.commodity || !rec.market) continue;

      const commodityRow = db
        .prepare('SELECT id FROM commodities WHERE lower(name) LIKE ? LIMIT 1')
        .get(`%${rec.commodity.toLowerCase()}%`) as { id: number } | undefined;
      const mandiRow = db
        .prepare('SELECT id FROM mandis WHERE lower(district) = lower(?) OR lower(name) LIKE ? LIMIT 1')
        .get(rec.district || '', `%${rec.market.toLowerCase()}%`) as { id: number } | undefined;

      if (!commodityRow || !mandiRow) continue;

      // Convert DD/MM/YYYY to YYYY-MM-DD if needed
      let obsDate = new Date().toISOString().slice(0, 10);
      if (rec.arrival_date && /^\d{2}\/\d{2}\/\d{4}$/.test(rec.arrival_date)) {
        const [dd, mm, yyyy] = rec.arrival_date.split('/');
        obsDate = `${yyyy}-${mm}-${dd}`;
      }

      upsertPrice.run(
        commodityRow.id,
        mandiRow.id,
        obsDate,
        Number.isFinite(minP) && minP > 0 ? minP : modal * 0.9,
        Number.isFinite(maxP) && maxP > 0 ? maxP : modal * 1.1,
        modal,
        Number((modal / 100).toFixed(2)),
        rec.grade || 'FAQ'
      );
      processed += 1;
    }

    const msg = `Synced ${processed} official Karnataka daily mandi records from data.gov.in AGMARKNET.`;
    db.prepare(
      `UPDATE data_sources
       SET status = 'healthy', mode = 'verified_live', last_sync_at = datetime('now'), retry_count = 0, notes = ?
       WHERE provider_key = 'agmarknet_data_gov'`
    ).run(msg);
    db.prepare(
      `INSERT INTO sync_logs (provider_key, status, records_processed, duration_ms, message)
       VALUES ('agmarknet_data_gov', 'success', ?, ?, ?)`
    ).run(processed, Date.now() - startedAt, msg);

    return { mode: 'verified_live', recordsProcessed: processed, message: msg };
  } catch (err) {
    metricsCollector.recordExternalFailure();
    const errMsg = err instanceof Error ? err.message : 'AGMARKNET sync error';
    db.prepare(
      `UPDATE data_sources
       SET status = 'degraded', retry_count = retry_count + 1, notes = ?
       WHERE provider_key = 'agmarknet_data_gov'`
    ).run(errMsg);
    db.prepare(
      `INSERT INTO sync_logs (provider_key, status, records_processed, duration_ms, message)
       VALUES ('agmarknet_data_gov', 'error', 0, ?, ?)`
    ).run(Date.now() - startedAt, errMsg);
    return { mode: 'reference_baseline', recordsProcessed: 0, message: errMsg };
  }
}

export function getProviderStatuses(): ProviderHealth[] {
  const rows = db
    .prepare('SELECT * FROM data_sources ORDER BY id ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    providerKey: String(r.provider_key),
    displayName: String(r.display_name),
    category: String(r.category),
    status: String(r.status),
    mode: String(r.mode),
    lastSyncAt: r.last_sync_at ? String(r.last_sync_at) : null,
    retryCount: Number(r.retry_count || 0),
    notes: String(r.notes || ''),
  }));
}
