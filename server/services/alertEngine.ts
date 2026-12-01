import type { Request, Response, NextFunction } from 'express';
import { db } from '../db.ts';

/**
 * In-memory sliding window rate limiter for sensitive API & AI endpoints.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (buckets.get(key) || []).filter((t) => t > cutoff);

    if (timestamps.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please pause briefly and try again.',
      });
      return;
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    next();
  };
}

export function recordAuditLog(
  actorUserId: number | null,
  action: string,
  resource: string,
  details = '',
  ipAddress = ''
): void {
  try {
    db.prepare(
      `INSERT INTO audit_logs (actor_user_id, action, resource, details, ip_address)
       VALUES (?, ?, ?, ?, ?)`
    ).run(actorUserId, action, resource, details.slice(0, 500), ipAddress.slice(0, 80));
  } catch {
    // Non-blocking audit write
  }
}

/**
 * Evaluates active user price alert rules and regional Mysuru/Karnataka market opportunities
 * with strict deduplication via dedup_key.
 */
export function evaluateAlertsForUser(userId: number | null, district = 'Mysuru') {
  const today = new Date().toISOString().slice(0, 10);
  const insertNotif = db.prepare(`
    INSERT OR IGNORE INTO notifications (
      user_id, category, severity, title, body, commodity_name, district, dedup_key, is_read
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
  `);

  // 1. Evaluate custom user alert rules
  if (userId) {
    const rules = db
      .prepare('SELECT * FROM alert_rules WHERE user_id = ? AND is_active = 1')
      .all(userId) as Array<{
      id: number;
      commodity_name: string;
      district: string;
      target_price_per_quintal: number;
      direction: 'above' | 'below';
    }>;

    for (const rule of rules) {
      const latest = db
        .prepare(
          `SELECT mp.modal_price, mp.observation_date, m.name AS mandi_name
           FROM market_prices mp
           JOIN commodities c ON mp.commodity_id = c.id
           JOIN mandis m ON mp.mandi_id = m.id
           WHERE lower(c.name) = lower(?)
             AND (? = 'All' OR lower(m.district) = lower(?))
           ORDER BY mp.observation_date DESC, mp.modal_price DESC
           LIMIT 1`
        )
        .get(rule.commodity_name, rule.district, rule.district) as
        | { modal_price: number; observation_date: string; mandi_name: string }
        | undefined;

      if (!latest) continue;
      const triggered =
        (rule.direction === 'above' && latest.modal_price >= rule.target_price_per_quintal) ||
        (rule.direction === 'below' && latest.modal_price <= rule.target_price_per_quintal);

      if (triggered) {
        insertNotif.run(
          userId,
          'price_alert',
          'warning',
          `${rule.commodity_name} ${rule.direction === 'above' ? 'crossed above' : 'dropped below'} ₹${rule.target_price_per_quintal}/qtl`,
          `Latest reported modal price at ${latest.mandi_name} is ₹${latest.modal_price}/qtl (${latest.observation_date}). Review net return after transport before dispatch.`,
          rule.commodity_name,
          rule.district,
          `rule_${rule.id}_${latest.observation_date}`
        );
      }
    }
  }

  // 2. Opportunity radar: detect strongest spread between local district and neighbouring Karnataka mandis
  const spreads = db
    .prepare(
      `SELECT c.name AS commodity,
              MAX(mp.modal_price) AS max_price,
              MIN(mp.modal_price) AS min_price,
              mp.observation_date
       FROM market_prices mp
       JOIN commodities c ON mp.commodity_id = c.id
       WHERE mp.observation_date = (SELECT MAX(observation_date) FROM market_prices)
       GROUP BY c.id
       HAVING (MAX(mp.modal_price) - MIN(mp.modal_price)) >= 250
       ORDER BY (MAX(mp.modal_price) - MIN(mp.modal_price)) DESC
       LIMIT 2`
    )
    .all() as Array<{
    commodity: string;
    max_price: number;
    min_price: number;
    observation_date: string;
  }>;

  for (const sp of spreads) {
    const spreadDiff = Math.round(sp.max_price - sp.min_price);
    insertNotif.run(
      userId,
      'opportunity',
      'info',
      `Inter-Mandi Spread Opportunity: ${sp.commodity} (+₹${spreadDiff}/qtl)`,
      `Reported modal prices for ${sp.commodity} range from ₹${Math.round(sp.min_price)} to ₹${Math.round(sp.max_price)}/quintal across Karnataka APMCs. Run the Smart Mandi Optimizer to check net profit after freight.`,
      sp.commodity,
      district,
      `spread_${userId ?? 'public'}_${sp.commodity}_${today}`
    );
  }

  // Fetch notifications for user (plus global/public alerts)
  if (userId) {
    return db
      .prepare(
        `SELECT * FROM notifications
         WHERE user_id = ? OR user_id IS NULL
         ORDER BY is_read ASC, created_at DESC, id DESC
         LIMIT 25`
      )
      .all(userId);
  }

  return db
    .prepare(
      `SELECT * FROM notifications
       WHERE user_id IS NULL
       ORDER BY created_at DESC, id DESC
       LIMIT 15`
    )
    .all();
}
