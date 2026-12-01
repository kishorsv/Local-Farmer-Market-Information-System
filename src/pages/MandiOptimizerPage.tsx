import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  MapPin,
  Sliders,
  Truck,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  listSavedScenariosFromFirestore,
  saveScenarioToFirestore,
} from '../lib/firebase';

interface NetReturnBreakdown {
  grossRevenue: number;
  transportCost: number;
  loadingCost: number;
  unloadingCost: number;
  commissionCost: number;
  packagingCost: number;
  otherCost: number;
  totalExpenses: number;
  netReturn: number;
  netPricePerQuintal: number;
  netPricePerKg: number;
  profitMarginPct: number;
}

interface RankedMandiOption {
  rank: number;
  mandiId: number;
  mandiName: string;
  district: string;
  state: string;
  distanceKm: number;
  estimatedDriveMinutes: number;
  modalPricePerQuintal: number;
  observationDate: string;
  enamEnabled: boolean;
  hasColdStorage: boolean;
  volatilityCoV: number;
  freshnessLabel: string;
  dataQualityScore: number;
  compositeScore: number;
  breakdown: NetReturnBreakdown;
  explanation: string;
}

interface OptimizerResponse {
  commodity: string;
  originDistrict: string;
  quantityQuintals: number;
  grade: string;
  bestOption: RankedMandiOption | null;
  rankedMandis: RankedMandiOption[];
  warningNote: string;
}

interface ScenarioItem {
  id: string;
  title: string;
  subtitle: string;
  estimatedNetReturn: number;
  grossRevenue: number;
  totalExpenses: number;
  downsideNetReturn?: number;
  upsideNetReturn?: number;
  storageCost?: number;
  spoilagePct?: number;
  riskLevel: string;
  dataTag: string;
  notes: string;
}

interface SavedScenario {
  id: string;
  commodity: string;
  originDistrict: string;
  recommendedMandi: string;
  quantityQuintals: number;
  estimatedNetReturn: number;
  transportCost: number;
  notes: string;
  createdAt: string;
}

export default function MandiOptimizerPage() {
  const { firebaseUid } = useAuth();
  const { showToast } = useToast();

  const [commodity, setCommodity] = useState('Tomato');
  const [originDistrict, setOriginDistrict] = useState('Mysuru');
  const [quantity, setQuantity] = useState(15);
  const [quantityUnit, setQuantityUnit] = useState<'quintal' | 'kg' | 'ton'>('quintal');
  const [grade, setGrade] = useState('Grade A');
  const [transportRate, setTransportRate] = useState(2.8);
  const [packagingPerQ, setPackagingPerQ] = useState(45);
  const [otherCost, setOtherCost] = useState(150);
  const [waitDays, setWaitDays] = useState(7);

  const [optData, setOptData] = useState<OptimizerResponse | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [selectedMandiId, setSelectedMandiId] = useState<number | null>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [savingCloud, setSavingCloud] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const payload = {
        commodity,
        originDistrict,
        quantity,
        quantityUnit,
        grade,
        transportRatePerKmPerQuintal: transportRate,
        packagingPerQuintal: packagingPerQ,
        otherCostTotal: otherCost,
        waitDays,
      };

      Promise.all([
        api.post<OptimizerResponse>('/intelligence/optimize-mandi', payload),
        api.post<{ scenarios: ScenarioItem[] }>('/intelligence/profit-scenarios', payload),
      ])
        .then(([optRes, scenRes]) => {
          setOptData(optRes.data);
          setScenarios(scenRes.data.scenarios || []);
          if (optRes.data.bestOption) {
            setSelectedMandiId((prev) => prev ?? optRes.data.bestOption!.mandiId);
          }
        })
        .catch(() => {
          // Keep previous valid calculation
        });
    }, 120);

    return () => clearTimeout(timer);
  }, [commodity, originDistrict, quantity, quantityUnit, grade, transportRate, packagingPerQ, otherCost, waitDays]);

  useEffect(() => {
    if (!firebaseUid) return;
    listSavedScenariosFromFirestore()
      .then(setSavedScenarios)
      .catch(() => {
        // Non-blocking
      });
  }, [firebaseUid]);

  const activeMandi =
    optData?.rankedMandis.find((m) => m.mandiId === selectedMandiId) || optData?.bestOption || null;

  const handleSaveCloud = async () => {
    if (!optData?.bestOption) return;
    if (!firebaseUid) {
      showToast('Sign in with Google on the Login page to save scenarios to Firebase Cloud.', 'info');
      return;
    }
    setSavingCloud(true);
    try {
      await saveScenarioToFirestore({
        commodity: optData.commodity,
        originDistrict: optData.originDistrict,
        recommendedMandi: optData.bestOption.mandiName,
        quantityQuintals: optData.quantityQuintals,
        estimatedNetReturn: optData.bestOption.breakdown.netReturn,
        transportCost: optData.bestOption.breakdown.transportCost,
        notes: optData.bestOption.explanation,
      });
      const refreshed = await listSavedScenariosFromFirestore();
      setSavedScenarios(refreshed);
      showToast('Profit scenario synced to Firebase Firestore.', 'success');
    } catch {
      showToast('Could not save scenario to Firestore right now.', 'error');
    } finally {
      setSavingCloud(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-emerald-500/20">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              PILLAR C · FLAGSHIP SMART MANDI OPTIMIZATION ENGINE
            </p>
            <h1 className="font-display text-3xl font-bold text-white tracking-tight mt-1">
              Net-Return Mandi Ranker & 3-Scenario Profit Calculator
            </h1>
            <p className="text-sm text-emerald-100/75 mt-1">
              Adjust transport rate, lot quantity, and holding days to watch Karnataka APMCs re-rank instantly by real Net Return.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveCloud}
            disabled={savingCloud || !optData?.bestOption}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-bold hover:bg-emerald-400 transition-colors shrink-0 disabled:opacity-60"
          >
            <BookmarkCheck className="w-4 h-4" />
            <span>{savingCloud ? 'Saving to Cloud...' : 'Save Scenario to Cloud'}</span>
          </button>
        </div>

        {/* Controls + Best Recommendation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Interactive Parameter Panel */}
          <div className="lg:col-span-4 rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 space-y-5">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-mono uppercase tracking-wider">
              <Sliders className="w-4 h-4" />
              <span>Harvest & Cost Assumptions</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-emerald-100/70 mb-1">Commodity</label>
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {['Tomato', 'Onion', 'Potato', 'Ragi', 'Paddy', 'Banana', 'Turmeric', 'Coconut'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-emerald-100/70 mb-1">Origin District</label>
                <select
                  value={originDistrict}
                  onChange={(e) => setOriginDistrict(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white"
                >
                  {['Mysuru', 'Mandya', 'Nanjangud', 'Chamarajanagar', 'Hassan', 'Kodagu', 'Tumakuru'].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-xs text-emerald-100/70 mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-sm text-white tabular-nums"
                />
              </div>
              <div className="col-span-1">
                <label className="block text-xs text-emerald-100/70 mb-1">Unit</label>
                <select
                  value={quantityUnit}
                  onChange={(e) => setQuantityUnit(e.target.value as 'quintal' | 'kg' | 'ton')}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-2.5 py-2 text-sm text-white"
                >
                  <option value="quintal">Quintal</option>
                  <option value="kg">Kg</option>
                  <option value="ton">Ton</option>
                </select>
              </div>
              <div className="col-span-1">
                <label className="block text-xs text-emerald-100/70 mb-1">Grade</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-2.5 py-2 text-sm text-white"
                >
                  <option value="Grade A+">Grade A+</option>
                  <option value="Grade A">Grade A</option>
                  <option value="FAQ">FAQ Std</option>
                  <option value="Grade B">Grade B</option>
                </select>
              </div>
            </div>

            {/* Interactive Sliders */}
            <div className="space-y-4 pt-2 border-t border-emerald-500/15">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-emerald-100/80">Transport Rate (₹/km/quintal)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">₹{transportRate.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={8.0}
                  step={0.2}
                  value={transportRate}
                  onChange={(e) => setTransportRate(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
                <div className="flex justify-between text-[10px] text-emerald-100/45">
                  <span>Shared tempo (₹0.8)</span>
                  <span>Dedicated truck (₹8.0)</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-emerald-100/80">Packaging & Crates (₹/quintal)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">₹{packagingPerQ}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={5}
                  value={packagingPerQ}
                  onChange={(e) => setPackagingPerQ(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-emerald-100/80">Tolls / Weighbridge / Other (₹ total)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">₹{otherCost}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1500}
                  step={50}
                  value={otherCost}
                  onChange={(e) => setOtherCost(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-emerald-100/80">Wait-Scenario Hold Window</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{waitDays} Days</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={14}
                  step={1}
                  value={waitDays}
                  onChange={(e) => setWaitDays(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          </div>

          {/* Right Ranked Mandi Leaderboard & Breakdown */}
          <div className="lg:col-span-8 space-y-5">
            {optData?.bestOption && (
              <div className="rounded-2xl bg-gradient-to-br from-[#0E3124] to-[#081D15] border border-emerald-400/40 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono uppercase tracking-wider text-emerald-300 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Top Net-Return Opportunity · {optData.quantityQuintals} Quintals {optData.commodity}</span>
                    </p>
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      {optData.bestOption.mandiName}
                    </h2>
                    <p className="text-xs text-emerald-100/75">
                      {optData.bestOption.district}, Karnataka · {optData.bestOption.distanceKm} km (~
                      {optData.bestOption.estimatedDriveMinutes} min drive) · {optData.bestOption.freshnessLabel}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-xs text-emerald-100/65">Estimated Net Return</p>
                    <p className="font-display text-3xl font-extrabold text-emerald-400 tabular-nums">
                      ₹{Math.round(optData.bestOption.breakdown.netReturn).toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-cyan-300 tabular-nums">
                      Net ₹{optData.bestOption.breakdown.netPricePerKg}/kg · Margin{' '}
                      {optData.bestOption.breakdown.profitMarginPct}%
                    </p>
                  </div>
                </div>
                <p className="text-sm text-emerald-50/90 leading-relaxed">{optData.bestOption.explanation}</p>
              </div>
            )}

            {/* Ranked Table */}
            <div className="rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 overflow-x-auto space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-white">
                  All Karnataka APMC Markets Ranked by Net Return
                </h3>
                <span className="text-xs text-emerald-100/55">Click any row to inspect cost breakdown</span>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="text-xs font-mono uppercase text-emerald-100/55 border-b border-emerald-500/20">
                  <tr>
                    <th className="py-2 pr-2">Rank</th>
                    <th className="py-2 px-2">APMC Mandi</th>
                    <th className="py-2 px-2 text-right">Distance</th>
                    <th className="py-2 px-2 text-right">Modal ₹/qtl</th>
                    <th className="py-2 px-2 text-right">Freight</th>
                    <th className="py-2 px-2 text-right">Total Costs</th>
                    <th className="py-2 pl-2 text-right">Net Return</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-500/10">
                  {(optData?.rankedMandis || []).map((m) => (
                    <tr
                      key={m.mandiId}
                      onClick={() => setSelectedMandiId(m.mandiId)}
                      className={`cursor-pointer transition-colors hover:bg-emerald-500/10 ${
                        activeMandi?.mandiId === m.mandiId ? 'bg-emerald-500/15' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-2 font-mono text-xs text-cyan-300">#{m.rank}</td>
                      <td className="py-2.5 px-2">
                        <p className="font-semibold text-white">{m.mandiName}</p>
                        <p className="text-[11px] text-emerald-100/55">
                          {m.district} · {m.enamEnabled ? 'e-NAM' : 'Local'} · Quality {m.dataQualityScore}/100
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-emerald-100/80">
                        {m.distanceKm} km
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-white">
                        ₹{Math.round(m.modalPricePerQuintal).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-amber-200">
                        ₹{Math.round(m.breakdown.transportCost).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-emerald-100/70">
                        ₹{Math.round(m.breakdown.totalExpenses).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums font-bold text-emerald-300">
                        ₹{Math.round(m.breakdown.netReturn).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Itemized Cost Breakdown for Selected Mandi */}
            {activeMandi && (
              <div className="rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-emerald-400" />
                    <span>Itemized Profit Ledger: {activeMandi.mandiName}</span>
                  </h3>
                  <span className="text-xs font-mono text-emerald-100/65">
                    Composite Score: {activeMandi.compositeScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {[
                    { label: 'Gross Revenue', value: activeMandi.breakdown.grossRevenue, accent: 'text-white' },
                    { label: 'Transport Freight', value: -activeMandi.breakdown.transportCost, accent: 'text-amber-300' },
                    { label: 'Loading + Unloading', value: -(activeMandi.breakdown.loadingCost + activeMandi.breakdown.unloadingCost), accent: 'text-amber-200' },
                    { label: 'Mandi Commission', value: -activeMandi.breakdown.commissionCost, accent: 'text-amber-200' },
                    { label: 'Packaging & Crates', value: -activeMandi.breakdown.packagingCost, accent: 'text-amber-200' },
                    { label: 'Tolls & Other Costs', value: -activeMandi.breakdown.otherCost, accent: 'text-amber-200' },
                    { label: 'Total Selling Expenses', value: -activeMandi.breakdown.totalExpenses, accent: 'text-red-300' },
                    { label: 'Estimated Net Return', value: activeMandi.breakdown.netReturn, accent: 'text-emerald-400 font-bold' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl bg-[#071A13] border border-emerald-500/15 p-3">
                      <p className="text-emerald-100/60">{item.label}</p>
                      <p className={`font-display text-base tabular-nums mt-1 ${item.accent}`}>
                        {item.value < 0 ? '-' : ''}₹{Math.round(Math.abs(item.value)).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3-SCENARIO DECISION COMPARISON */}
        <section className="space-y-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              DECISION SCENARIO ENGINE
            </p>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Sell Now vs Alternative Mandi vs Wait ({waitDays} Days)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {scenarios.map((sc) => (
              <div
                key={sc.id}
                className="rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-cyan-300">{sc.dataTag}</span>
                    <span className="text-amber-300">{sc.riskLevel}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-white">{sc.title}</h3>
                  <p className="text-xs text-emerald-100/65">{sc.subtitle}</p>
                  <p className="font-display text-3xl font-extrabold text-emerald-400 tabular-nums pt-1">
                    ₹{Math.round(sc.estimatedNetReturn).toLocaleString('en-IN')}
                  </p>
                  <div className="text-xs text-emerald-100/70 space-y-1">
                    <p className="tabular-nums">
                      Gross: ₹{Math.round(sc.grossRevenue).toLocaleString('en-IN')} · Expenses: ₹
                      {Math.round(sc.totalExpenses).toLocaleString('en-IN')}
                    </p>
                    {sc.downsideNetReturn !== undefined && sc.upsideNetReturn !== undefined && (
                      <p className="text-cyan-300 tabular-nums">
                        80% Band: ₹{Math.round(sc.downsideNetReturn).toLocaleString('en-IN')} – ₹
                        {Math.round(sc.upsideNetReturn).toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                </div>
                <p className="text-xs text-emerald-100/75 leading-relaxed pt-3 border-t border-emerald-500/15">
                  {sc.notes}
                </p>
              </div>
            ))}
          </div>

          {optData && (
            <div className="rounded-xl bg-[#0B241B] border border-amber-400/25 p-4 flex items-start gap-3 text-xs text-amber-100/85">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p>{optData.warningNote}</p>
            </div>
          )}
        </section>

        {/* Cloud-Saved Scenarios (Firestore) */}
        {savedScenarios.length > 0 && (
          <section className="rounded-2xl bg-[#0B241B] border border-emerald-500/20 p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
              <Truck className="w-4 h-4 text-cyan-300" />
              <span>Your Cloud-Synced Profit Scenarios (Firebase Firestore)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedScenarios.map((s) => (
                <div key={s.id} className="rounded-xl bg-[#071A13] border border-emerald-500/15 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      {s.commodity} ({s.quantityQuintals} qtl)
                    </span>
                    <span className="font-bold text-emerald-400 tabular-nums">
                      ₹{Math.round(s.estimatedNetReturn).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-cyan-300 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {s.recommendedMandi}
                  </p>
                  <p className="text-emerald-100/60 line-clamp-2">{s.notes}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
