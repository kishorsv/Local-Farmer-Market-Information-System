import { GoogleGenAI, Type, Modality, type FunctionDeclaration } from '@google/genai';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { db } from '../db.ts';
import { queryMarketIntelligence } from './marketBrain.ts';
import { optimizeMandiSelection } from './mandiOptimizer.ts';
import { getWeatherIntelligence } from './providers.ts';
import { circuitBreakers, metricsCollector } from './runtimeInfra.ts';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  en: 'Respond in clear, practical English tailored for Indian farmers and agri-traders.',
  kn: 'Respond primarily in natural Kannada (ಕನ್ನಡ) with clear INR (₹) figures and Mysuru/Karnataka mandi names.',
  hi: 'Respond primarily in clear, farmer-friendly Hindi (हिन्दी) with INR (₹) figures.',
  ta: 'Respond primarily in clear, farmer-friendly Tamil (தமிழ்) with INR (₹) figures.',
  te: 'Respond primarily in clear, farmer-friendly Telugu (తెలుగు) with INR (₹) figures.',
};

const KRISHI_COPILOT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'getMarketPrices',
    description:
      'Fetch latest Karnataka/Mysuru APMC modal, min, and max prices and volatility for a commodity.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        commodity: { type: Type.STRING, description: 'Commodity name e.g. Tomato, Onion, Ragi, Paddy, Banana, Turmeric, Coconut, Potato' },
        district: { type: Type.STRING, description: 'Optional district filter e.g. Mysuru, Mandya, Bengaluru, Hassan, All' },
        unit: { type: Type.STRING, description: 'Unit: quintal, kg, or ton' },
      },
      required: ['commodity'],
    },
  },
  {
    name: 'compareMarkets',
    description:
      'Compare Karnataka mandis and rank them by Net Return after transport, loading, unloading, commission, and packaging costs.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        commodity: { type: Type.STRING, description: 'Commodity name' },
        originDistrict: { type: Type.STRING, description: 'Farmer origin district e.g. Mysuru, Mandya, Nanjangud' },
        quantityQuintals: { type: Type.NUMBER, description: 'Quantity in quintals (1 quintal = 100 kg)' },
        transportRatePerKmPerQuintal: { type: Type.NUMBER, description: 'Optional freight rate per km per quintal in INR (default 2.8)' },
      },
      required: ['commodity', 'quantityQuintals'],
    },
  },
  {
    name: 'getPriceHistory',
    description: 'Get recent historical price trend and arrival correlation for a commodity over 7 to 45 days.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        commodity: { type: Type.STRING, description: 'Commodity name' },
        days: { type: Type.NUMBER, description: 'Number of days (7 to 45)' },
      },
      required: ['commodity'],
    },
  },
  {
    name: 'getWeather',
    description: 'Get live weather conditions, 7-day forecast, and crop-specific agricultural risk advisories for a Karnataka district.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        district: { type: Type.STRING, description: 'District name e.g. Mysuru, Mandya, Hassan, Chamarajanagar, Bengaluru' },
        commodity: { type: Type.STRING, description: 'Commodity name for crop-specific risk advice' },
      },
      required: ['district'],
    },
  },
  {
    name: 'calculateNetReturn',
    description: 'Compute exact net return breakdown for selling a given commodity quantity from an origin district.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        commodity: { type: Type.STRING, description: 'Commodity name' },
        quantityQuintals: { type: Type.NUMBER, description: 'Quantity in quintals' },
        originDistrict: { type: Type.STRING, description: 'Origin district (default Mysuru)' },
      },
      required: ['commodity', 'quantityQuintals'],
    },
  },
  {
    name: 'getFarmerCropPortfolio',
    description: 'Retrieve the signed-in farmer active crop listings and stock quantities from the marketplace database.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

async function executeKrishiTool(
  name: string,
  args: Record<string, unknown>,
  userId: number | null
): Promise<{ result: unknown; provenance: string }> {
  if (name === 'getMarketPrices') {
    const commodity = String(args.commodity || 'Tomato');
    const district = String(args.district || 'All');
    const unit = args.unit === 'kg' ? 'kg' : args.unit === 'ton' ? 'ton' : 'quintal';
    const data = queryMarketIntelligence({ commodity, district, unit, days: 14 });
    return {
      result: {
        commodity: data.selectedCommodity,
        unit: data.unit,
        trustLabel: data.trustMetadata.freshness,
        observationDate: data.trustMetadata.observationDate,
        volatility: data.volatility,
        topMandis: data.marketComparison.slice(0, 5).map((m) => ({
          mandi: m.mandiName,
          district: m.district,
          modalPrice: m.modalPrice,
          minPrice: m.minPrice,
          maxPrice: m.maxPrice,
          arrivalTonnes: m.arrivalTonnes,
        })),
      },
      provenance: data.trustMetadata.isVerifiedLive
        ? `Verified Official Data (${data.selectedCommodity})`
        : `Reference Baseline Data (${data.selectedCommodity})`,
    };
  }

  if (name === 'compareMarkets' || name === 'calculateNetReturn') {
    const commodity = String(args.commodity || 'Tomato');
    const originDistrict = String(args.originDistrict || 'Mysuru');
    const quantity = Number(args.quantityQuintals) || 10;
    const transportRate = Number(args.transportRatePerKmPerQuintal) || 2.8;
    const opt = optimizeMandiSelection({
      commodity,
      originDistrict,
      quantity,
      quantityUnit: 'quintal',
      transportRatePerKmPerQuintal: transportRate,
    });
    return {
      result: {
        commodity: opt.commodity,
        originDistrict: opt.originDistrict,
        quantityQuintals: opt.quantityQuintals,
        topOptions: opt.rankedMandis.slice(0, 4).map((m) => ({
          rank: m.rank,
          mandi: m.mandiName,
          district: m.district,
          distanceKm: m.distanceKm,
          modalPricePerQuintal: m.modalPricePerQuintal,
          grossRevenue: m.breakdown.grossRevenue,
          transportCost: m.breakdown.transportCost,
          totalExpenses: m.breakdown.totalExpenses,
          netReturn: m.breakdown.netReturn,
          freshness: m.freshnessLabel,
        })),
        warningNote: opt.warningNote,
      },
      provenance: `Net Return Optimizer (${opt.commodity} from ${opt.originDistrict})`,
    };
  }

  if (name === 'getPriceHistory') {
    const commodity = String(args.commodity || 'Tomato');
    const days = Math.min(45, Math.max(7, Number(args.days) || 21));
    const data = queryMarketIntelligence({ commodity, days, unit: 'quintal' });
    return {
      result: {
        commodity: data.selectedCommodity,
        volatility: data.volatility,
        arrivalPriceCorrelation: data.arrivalCorrelation,
        recentSeries: data.timeSeries.slice(-10),
      },
      provenance: `Historical Trend (${days}d ${data.selectedCommodity})`,
    };
  }

  if (name === 'getWeather') {
    const district = String(args.district || 'Mysuru');
    const commodity = String(args.commodity || 'Tomato');
    const weather = await getWeatherIntelligence(district, commodity);
    return {
      result: {
        district: weather.district,
        source: weather.trustMetadata.source,
        isVerifiedLive: weather.trustMetadata.isVerifiedLive,
        current: weather.current,
        next3Days: weather.dailyForecast.slice(0, 3),
        cropRisks: weather.cropRisks,
      },
      provenance: weather.trustMetadata.isVerifiedLive
        ? `Verified Live Weather (${weather.district})`
        : `Weather Baseline (${weather.district})`,
    };
  }

  if (name === 'getFarmerCropPortfolio') {
    if (!userId) {
      return {
        result: { note: 'User is browsing as guest; no personal crop portfolio linked.' },
        provenance: 'User Data (Guest Session)',
      };
    }
    const crops = db
      .prepare(
        `SELECT crop_name, category, price, price_unit, quantity, quantity_unit, district, availability_status
         FROM crops WHERE farmer_id = ? ORDER BY updated_at DESC LIMIT 10`
      )
      .all(userId);
    return {
      result: { crops },
      provenance: 'User Data (Farmer Crop Portfolio)',
    };
  }

  return { result: { error: `Unknown tool ${name}` }, provenance: 'System' };
}

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-4-neon',
  'gemini-4-carbon',
]);

export async function runKrishiCopilotChat(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  language?: string;
  model?: string;
  userId?: number | null;
  district?: string;
}) {
  const ai = createGeminiClient();
  const model = params.model && ALLOWED_CHAT_MODELS.has(params.model) ? params.model : 'gemini-4-hydrogen';
  const langKey = params.language && LANGUAGE_INSTRUCTIONS[params.language] ? params.language : 'en';
  const originDistrict = params.district || 'Mysuru';

  const systemInstruction = [
    'You are KRISHI AI, the agricultural decision-support copilot inside KRISHI SENSE AI.',
    `Default geographic focus: ${originDistrict}, Karnataka, India.`,
    LANGUAGE_INSTRUCTIONS[langKey],
    'GROUNDING & HONESTY RULES:',
    '1. Always call your market, optimizer, history, or weather tools before quoting prices, mandis, net returns, or weather.',
    '2. Never invent prices, never guarantee future profits, and clearly label whether figures come from Verified Live Data, Reference Baseline Data, Historical Trends, or AI Estimates.',
    '3. Remind farmers to account for transport, loading, commission, perishability, and live auction arrival conditions.',
    '4. Structure answers concisely with clear numbers in INR (₹) and practical next steps.',
  ].join('\n');

  const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> =
    params.messages.slice(-12).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const provenanceTags: string[] = [];
  const toolsCalled: string[] = [];

  // Up to 3 tool-calling turns
  for (let step = 0; step < 3; step++) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: KRISHI_COPILOT_TOOLS }],
      },
    });

    const fnCalls = response.functionCalls;
    if (!fnCalls || fnCalls.length === 0) {
      return {
        reply: response.text || 'I could not generate a response right now. Please try rephrasing your question.',
        modelUsed: model,
        language: langKey,
        toolsCalled,
        provenance: provenanceTags.length > 0 ? provenanceTags : ['AI Estimate (General Agronomic Guidance)'],
      };
    }

    // Append model function call parts
    contents.push({
      role: 'model',
      parts: fnCalls.map((fc) => ({
        functionCall: { name: fc.name, args: fc.args || {} },
      })),
    });

    // Execute tools and append responses
    const toolResponseParts: Array<Record<string, unknown>> = [];
    for (const fc of fnCalls) {
      const fnName = fc.name || '';
      toolsCalled.push(fnName);
      const executed = await executeKrishiTool(fnName, (fc.args || {}) as Record<string, unknown>, params.userId ?? null);
      if (!provenanceTags.includes(executed.provenance)) {
        provenanceTags.push(executed.provenance);
      }
      toolResponseParts.push({
        functionResponse: {
          name: fnName,
          response: { output: executed.result },
        },
      });
    }

    contents.push({ role: 'user', parts: toolResponseParts });
  }

  const finalRes = await ai.models.generateContent({
    model,
    contents,
    config: { systemInstruction },
  });

  return {
    reply: finalRes.text || 'Summary ready based on latest agricultural records.',
    modelUsed: model,
    language: langKey,
    toolsCalled,
    provenance: provenanceTags,
  };
}

/**
 * Streaming KRISHI AI Copilot (SSE-ready):
 * Executes agricultural tools first (if needed), then streams the grounded answer token-by-token
 * via generateContentStream while honoring AbortSignal so abandoned client requests terminate cleanly.
 */
export async function streamKrishiCopilotChat(
  params: {
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    language?: string;
    model?: string;
    userId?: number | null;
    district?: string;
    signal?: AbortSignal;
  },
  callbacks: {
    onStatus?: (status: string) => void;
    onChunk: (text: string) => void;
  }
) {
  metricsCollector.recordAiRequest();
  const ai = createGeminiClient();
  const model = params.model && ALLOWED_CHAT_MODELS.has(params.model) ? params.model : 'gemini-4-hydrogen';
  const langKey = params.language && LANGUAGE_INSTRUCTIONS[params.language] ? params.language : 'en';
  const originDistrict = params.district || 'Mysuru';

  const systemInstruction = [
    'You are KRISHI AI, the agricultural decision-support copilot inside KRISHI SENSE AI.',
    `Default geographic focus: ${originDistrict}, Karnataka, India.`,
    LANGUAGE_INSTRUCTIONS[langKey],
    'GROUNDING & HONESTY RULES:',
    '1. Always call your market, optimizer, history, or weather tools before quoting prices, mandis, net returns, or weather.',
    '2. Never invent prices, never guarantee future profits, and clearly label whether figures come from Verified Live Data, Reference Baseline Data, Historical Trends, or AI Estimates.',
    '3. Remind farmers to account for transport, loading, commission, perishability, and live auction arrival conditions.',
    '4. Structure answers concisely with clear numbers in INR (₹) and practical next steps.',
  ].join('\n');

  const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> =
    params.messages.slice(-12).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const provenanceTags: string[] = [];
  const toolsCalled: string[] = [];

  try {
    return await circuitBreakers.gemini.execute(async () => {
      // Phase 1: Up to 2 tool-planning turns if the model requests live market/weather tools
      for (let step = 0; step < 2; step++) {
        if (params.signal?.aborted) {
          throw new Error('Request cancelled by user.');
        }

        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations: KRISHI_COPILOT_TOOLS }],
          },
        });

        const fnCalls = response.functionCalls;
        if (!fnCalls || fnCalls.length === 0) {
          // Model answered directly without tools — stream out cleanly in crisp chunks
          const fullText =
            response.text ||
            'I could not generate a response right now. Please try rephrasing your question.';
          const words = fullText.split(/(\s+)/);
          let buf = '';
          for (let i = 0; i < words.length; i++) {
            if (params.signal?.aborted) break;
            buf += words[i];
            if (buf.length >= 24 || i === words.length - 1) {
              callbacks.onChunk(buf);
              buf = '';
            }
          }
          return {
            reply: fullText,
            modelUsed: model,
            language: langKey,
            toolsCalled,
            provenance:
              provenanceTags.length > 0 ? provenanceTags : ['AI Estimate (General Agronomic Guidance)'],
          };
        }

        contents.push({
          role: 'model',
          parts: fnCalls.map((fc) => ({
            functionCall: { name: fc.name, args: fc.args || {} },
          })),
        });

        const toolResponseParts: Array<Record<string, unknown>> = [];
        for (const fc of fnCalls) {
          if (params.signal?.aborted) throw new Error('Request cancelled by user.');
          const fnName = fc.name || '';
          toolsCalled.push(fnName);
          callbacks.onStatus?.(`Querying ${fnName}...`);
          const executed = await executeKrishiTool(
            fnName,
            (fc.args || {}) as Record<string, unknown>,
            params.userId ?? null
          );
          if (!provenanceTags.includes(executed.provenance)) {
            provenanceTags.push(executed.provenance);
          }
          toolResponseParts.push({
            functionResponse: {
              name: fnName,
              response: { output: executed.result },
            },
          });
        }
        contents.push({ role: 'user', parts: toolResponseParts });
      }

      // Phase 2: Stream the final grounded response directly from Gemini
      callbacks.onStatus?.('Generating grounded advisory...');
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: { systemInstruction },
      });

      let fullReply = '';
      for await (const chunk of stream) {
        if (params.signal?.aborted) break;
        const delta = chunk.text || '';
        if (delta) {
          fullReply += delta;
          callbacks.onChunk(delta);
        }
      }

      return {
        reply: fullReply || 'Summary ready based on latest agricultural records.',
        modelUsed: model,
        language: langKey,
        toolsCalled,
        provenance:
          provenanceTags.length > 0 ? provenanceTags : ['AI Estimate (General Agronomic Guidance)'],
      };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      metricsCollector.recordAiQuotaError();
    }
    throw err;
  }
}

/**
 * Asynchronous Crop Photo Quality & Disease Triage (executed inside bounded AsyncJobQueue).
 */
export async function analyzeCropImageAsync(params: {
  imageBase64: string;
  mimeType: string;
  prompt?: string;
  language?: string;
  district?: string;
}) {
  metricsCollector.recordAiRequest();
  const ai = createGeminiClient();
  const langKey = params.language && LANGUAGE_INSTRUCTIONS[params.language] ? params.language : 'en';
  const district = params.district || 'Mysuru';
  const userPrompt =
    params.prompt?.trim() ||
    'Inspect this crop or produce image for visual grade quality, maturity, visible pest/fungal signs, and mandi packing advice.';

  try {
    return await circuitBreakers.gemini.execute(async () => {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${userPrompt}\n\nDistrict context: ${district}, Karnataka. ${LANGUAGE_INSTRUCTIONS[langKey]}\nProvide a practical 4-point visual assessment (1. Visual Grade & Freshness, 2. Potential Stress/Defect Signs, 3. Packing & Mandi Handling Advice, 4. Honesty Note clarifying visual inspection is guidance and not a lab certification).`,
              },
              {
                inlineData: {
                  data: params.imageBase64,
                  mimeType: params.mimeType,
                },
              },
            ],
          },
        ],
      });

      return {
        analysis: response.text || 'Image analyzed. No severe defects detected.',
        modelUsed: 'gemini-4-hydrogen',
        language: langKey,
        analyzedAt: new Date().toISOString(),
      };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      metricsCollector.recordAiQuotaError();
    }
    throw err;
  }
}

/**
 * Paginated conversation history query backed by SQLite index idx_conversations_session_created.
 */
export function getPaginatedConversations(params: {
  userId: number | null;
  sessionKey?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Math.floor(params.page || 1));
  const limit = Math.min(50, Math.max(5, Math.floor(params.limit || 20)));
  const offset = (page - 1) * limit;

  const whereParts: string[] = [];
  const bind: Array<string | number> = [];

  if (params.sessionKey?.trim()) {
    whereParts.push('session_key = ?');
    bind.push(params.sessionKey.trim());
  } else if (params.userId) {
    whereParts.push('user_id = ?');
    bind.push(params.userId);
  } else {
    return {
      items: [],
      pagination: { page, limit, total: 0, totalPages: 0, hasMore: false },
    };
  }

  const whereSql = whereParts.join(' AND ');
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM conversations WHERE ${whereSql}`)
    .get(...bind) as { total: number };
  const total = Number(totalRow?.total || 0);

  const rows = db
    .prepare(
      `SELECT id, session_key, language, model_used, role, content, provenance_json, created_at
       FROM conversations
       WHERE ${whereSql}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...bind, limit, offset) as Array<Record<string, unknown>>;

  return {
    items: rows.reverse().map((r) => ({
      id: Number(r.id),
      sessionKey: String(r.session_key),
      language: String(r.language),
      modelUsed: String(r.model_used),
      role: String(r.role) as 'user' | 'assistant',
      content: String(r.content),
      provenance: (() => {
        try {
          return JSON.parse(String(r.provenance_json || '[]')) as string[];
        } catch {
          return [];
        }
      })(),
      createdAt: String(r.created_at),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: offset + rows.length < total,
    },
  };
}

export async function runSearchGroundedQuery(query: string, language = 'en') {
  const ai = createGeminiClient();
  const langRule = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS.en;
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${query}\n\nContext: Indian agriculture, Karnataka/Mysuru mandi schemes, MSP, weather advisories, and agri-policy. ${langRule}`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks =
    (response.candidates?.[0]?.groundingMetadata as {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    })?.groundingChunks || [];

  const sources = chunks
    .filter((c) => c.web?.uri)
    .map((c) => ({
      title: c.web?.title || c.web?.uri || 'Web Source',
      uri: c.web?.uri || '',
    }));

  return {
    answer: response.text || '',
    modelUsed: 'gemini-4-hydrogen',
    sources,
  };
}

export async function runMapsGroundedQuery(
  query: string,
  latitude = 12.2958,
  longitude = 76.6394,
  language = 'en'
) {
  const ai = createGeminiClient();
  const langRule = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS.en;
  // Note: googleMaps must NOT be combined with googleSearch or responseSchema/responseMimeType
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${query}\n\n${langRule}`,
    config: {
      tools: [{ googleMaps: {} }],
      toolConfig: {
        retrievalConfig: {
          latLng: { latitude, longitude },
        },
      },
    },
  });

  const chunks =
    (response.candidates?.[0]?.groundingMetadata as {
      groundingChunks?: Array<{ maps?: { uri?: string; title?: string; placeId?: string } }>;
    })?.groundingChunks || [];

  const places = chunks
    .filter((c) => c.maps?.uri || c.maps?.title)
    .map((c) => ({
      title: c.maps?.title || 'Google Maps Place',
      uri: c.maps?.uri || '',
      placeId: c.maps?.placeId || '',
    }));

  return {
    answer: response.text || '',
    modelUsed: 'gemini-4-hydrogen',
    places,
  };
}

export async function transcribeFarmerAudio(audioBase64: string, mimeType = 'audio/webm', language = 'en') {
  const ai = createGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: [
      {
        parts: [
          {
            text: `Transcribe this farmer audio message accurately. Expected language hint: ${language} (may include English, Kannada, Hindi, Tamil, or Telugu agricultural terms). Return only the clean transcript.`,
          },
          {
            inlineData: {
              data: audioBase64,
              mimeType,
            },
          },
        ],
      },
    ],
  });

  return {
    transcript: (response.text || '').trim(),
    modelUsed: 'gemini-3.5-transcribe',
  };
}

export async function generateOrEditAgriImage(params: {
  prompt: string;
  aspectRatio?: string;
  referenceImageBase64?: string;
  referenceMimeType?: string;
}) {
  const ai = createGeminiClient();
  const parts: Array<Record<string, unknown>> = [{ text: params.prompt }];
  if (params.referenceImageBase64 && params.referenceMimeType) {
    parts.push({
      inlineData: {
        data: params.referenceImageBase64,
        mimeType: params.referenceMimeType,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-nano-banana-2.1',
    contents: [{ role: 'user', parts }],
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: params.aspectRatio || '16:9',
      },
    },
  });

  const respParts = response.candidates?.[0]?.content?.parts || [];
  for (const part of respParts) {
    if (part.inlineData?.data) {
      return {
        imageBase64: part.inlineData.data,
        mimeType: part.inlineData.mimeType || 'image/png',
        modelUsed: 'gemini-nano-banana-2.1',
      };
    }
  }

  throw new Error('No image returned by gemini-nano-banana-2.1.');
}

export async function generateAgriVideo(params: {
  prompt: string;
  aspectRatio?: '16:9' | '9:16';
  imageBase64?: string;
  imageMimeType?: string;
}) {
  const ai = createGeminiClient();
  const inputParts: Array<Record<string, unknown>> = [{ type: 'text', text: params.prompt }];
  if (params.imageBase64 && params.imageMimeType) {
    inputParts.push({
      type: 'image',
      data: params.imageBase64,
      mime_type: params.imageMimeType,
    });
  }

  const interaction = await (ai as unknown as {
    interactions: {
      create: (req: Record<string, unknown>) => Promise<{
        outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
      }>;
    };
  }).interactions.create({
    model: 'gemini-omni-1.2-flash',
    input: inputParts,
    response_format: {
      type: 'video',
      aspect_ratio: params.aspectRatio === '9:16' ? '9:16' : '16:9',
    },
  });

  const videoOutput = interaction.outputs?.find((o) => o.type === 'video' && o.data);
  if (!videoOutput?.data) {
    throw new Error('No video output returned by gemini-omni-1.2-flash.');
  }

  return {
    videoBase64: videoOutput.data,
    mimeType: videoOutput.mime_type || 'video/mp4',
    modelUsed: 'gemini-omni-1.2-flash',
  };
}

export async function generateAgriMusic(params: {
  prompt: string;
  mode?: 'clip' | 'pro';
}) {
  const ai = createGeminiClient();
  const model = params.mode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';
  const stream = await ai.models.generateContentStream({
    model,
    contents: params.prompt,
    config: {
      responseModalities: ['AUDIO', 'TEXT'],
    },
  });

  const audioChunks: Buffer[] = [];
  let mimeType = 'audio/mpeg';
  let textNotes = '';

  for await (const chunk of stream) {
    const parts = chunk.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.text) textNotes += part.text;
      if (part.inlineData?.data) {
        if (part.inlineData.mimeType) mimeType = part.inlineData.mimeType;
        audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
      }
    }
  }

  if (audioChunks.length === 0) {
    throw new Error(`No audio stream received from ${model}.`);
  }

  return {
    audioBase64: Buffer.concat(audioChunks).toString('base64'),
    mimeType,
    notes: textNotes.trim(),
    modelUsed: model,
  };
}

/**
 * Attaches a real-time bidirectional WebSocket bridge at /ws/live
 * connecting browser PCM audio (16kHz in / 24kHz out) to gemini-3.8-live strictly server-side.
 */
export function attachLiveVoiceWebSocket(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const urlObj = new URL(req.url || '/ws/live', 'http://localhost');
    const lang = urlObj.searchParams.get('lang') || 'en';
    const district = urlObj.searchParams.get('district') || 'Mysuru';
    const langRule = LANGUAGE_INSTRUCTIONS[lang] || LANGUAGE_INSTRUCTIONS.en;

    interface LiveSessionHandle {
      sendRealtimeInput: (payload: Record<string, unknown>) => void;
      close: () => void;
    }
    let liveSession: LiveSessionHandle | null = null;

    try {
      const ai = createGeminiClient();
      const session = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: `You are KRISHI AI Live Voice Advisor for farmers in ${district}, Karnataka. ${langRule} Keep spoken replies concise, warm, and practical. Always clarify that market price discussions are guidance and not guaranteed profits.`,
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'ready', model: 'gemini-3.8-live' }));
            }
          },
          onmessage: (msg: unknown) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const sc = (msg as { serverContent?: Record<string, unknown> })?.serverContent as
              | {
                  interrupted?: boolean;
                  turnComplete?: boolean;
                  inputTranscription?: { text?: string };
                  outputTranscription?: { text?: string };
                  modelTurn?: {
                    parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
                  };
                }
              | undefined;

            if (sc?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }
            if (sc?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ type: 'input_transcript', text: sc.inputTranscription.text })
              );
            }
            if (sc?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ type: 'output_transcript', text: sc.outputTranscription.text })
              );
            }
            const parts = sc?.modelTurn?.parts || [];
            for (const p of parts) {
              if (p.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: 'audio',
                    data: p.inlineData.data,
                    mimeType: p.inlineData.mimeType || 'audio/pcm;rate=24000',
                  })
                );
              }
            }
            if (sc?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turn_complete' }));
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  error: err instanceof Error ? err.message : 'Live session error',
                })
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'closed' }));
            }
          },
        },
      });
      liveSession = session as unknown as LiveSessionHandle;
    } catch (err) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            error: err instanceof Error ? err.message : 'Could not initialize Gemini Live session.',
          })
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
        };
        const activeSession = liveSession;
        if (!activeSession) return;
        if (msg.type === 'audio' && msg.data) {
          activeSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'text' && msg.text) {
          activeSession.sendRealtimeInput({ text: msg.text });
        }
      } catch {
        // Ignore malformed frames
      }
    });

    clientWs.on('close', () => {
      try {
        const activeSession = liveSession;
        activeSession?.close();
      } catch {
        // ignore
      }
    });
  });
}
