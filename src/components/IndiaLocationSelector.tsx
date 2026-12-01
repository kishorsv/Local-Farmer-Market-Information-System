import { useEffect, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface StateOption {
  lgd_code: string;
  name: string;
  entity_type: 'State' | 'Union Territory';
  district_count: number;
}

interface DistrictOption {
  id: number;
  name: string;
  state_name: string;
  taluks: string[];
}

interface IndiaLocationSelectorProps {
  state: string;
  district: string;
  taluk?: string;
  onStateChange: (state: string) => void;
  onDistrictChange: (district: string) => void;
  onTalukChange?: (taluk: string) => void;
  showAllOption?: boolean;
  showTaluk?: boolean;
  compact?: boolean;
  required?: boolean;
}

let cachedStatesPromise: Promise<StateOption[]> | null = null;
const districtCache = new Map<string, DistrictOption[]>();

function loadAllStates(): Promise<StateOption[]> {
  if (!cachedStatesPromise) {
    cachedStatesPromise = apiRequest<{ states: StateOption[] }>('/api/directory/states')
      .then((res) => res.states || [])
      .catch(() => {
        cachedStatesPromise = null;
        return [];
      });
  }
  return cachedStatesPromise;
}

export default function IndiaLocationSelector({
  state,
  district,
  taluk = '',
  onStateChange,
  onDistrictChange,
  onTalukChange,
  showAllOption = false,
  showTaluk = false,
  compact = false,
  required = false,
}: IndiaLocationSelectorProps) {
  const [states, setStates] = useState<StateOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);

  useEffect(() => {
    let active = true;
    loadAllStates().then((rows) => {
      if (active) setStates(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cleanState = state?.trim();
    if (!cleanState || cleanState.toLowerCase() === 'all') {
      setDistricts([]);
      return;
    }

    const cached = districtCache.get(cleanState.toLowerCase());
    if (cached) {
      setDistricts(cached);
      return;
    }

    let active = true;
    setLoadingDistricts(true);
    apiRequest<{ districts: DistrictOption[] }>(
      `/api/directory/districts?state=${encodeURIComponent(cleanState)}`
    )
      .then((res) => {
        const list = res.districts || [];
        districtCache.set(cleanState.toLowerCase(), list);
        if (active) setDistricts(list);
      })
      .catch(() => {
        if (active) setDistricts([]);
      })
      .finally(() => {
        if (active) setLoadingDistricts(false);
      });

    return () => {
      active = false;
    };
  }, [state]);

  const activeDistrict = districts.find((d) => d.name.toLowerCase() === district.toLowerCase());
  const taluks = activeDistrict?.taluks || [];

  const selectClass = compact
    ? 'w-full px-3 py-2 rounded-xl bg-[#0B1D16] border border-[#254434] text-xs text-[#F3F8F4] focus:outline-none focus:border-[#19C37D] transition-colors'
    : 'w-full px-3.5 py-2.5 rounded-xl bg-[#0B1D16] border border-[#254434] text-sm text-[#F3F8F4] focus:outline-none focus:border-[#19C37D] transition-colors';

  const labelClass = 'block text-[11px] font-semibold uppercase tracking-wider text-[#A6B8AC] mb-1.5';

  return (
    <div className={`grid grid-cols-1 ${showTaluk ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
      <div>
        <label className={labelClass}>Country</label>
        <div
          className={`flex items-center gap-2 ${
            compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm'
          } rounded-xl bg-[#0B1D16]/70 border border-[#254434] text-[#A6B8AC]`}
        >
          <MapPin className="w-3.5 h-3.5 text-[#19C37D] shrink-0" />
          <span className="truncate">India (28 States · 8 UTs)</span>
        </div>
      </div>

      <div>
        <label className={labelClass}>State / Union Territory</label>
        <select
          value={state}
          required={required}
          onChange={(e) => {
            onStateChange(e.target.value);
            onDistrictChange(showAllOption ? '' : '');
            if (onTalukChange) onTalukChange('');
          }}
          className={selectClass}
        >
          <option value="">{showAllOption ? 'All States & UTs' : 'Select State / UT'}</option>
          <optgroup label="States (28)">
            {states
              .filter((s) => s.entity_type === 'State')
              .map((s) => (
                <option key={s.lgd_code} value={s.name}>
                  {s.name} ({s.district_count})
                </option>
              ))}
          </optgroup>
          <optgroup label="Union Territories (8)">
            {states
              .filter((s) => s.entity_type === 'Union Territory')
              .map((s) => (
                <option key={s.lgd_code} value={s.name}>
                  {s.name} ({s.district_count})
                </option>
              ))}
          </optgroup>
        </select>
      </div>

      <div>
        <label className={labelClass}>
          <span className="inline-flex items-center gap-1.5">
            District
            {loadingDistricts && <Loader2 className="w-3 h-3 animate-spin text-[#19C37D]" />}
          </span>
        </label>
        <select
          value={district}
          required={required}
          disabled={!state}
          onChange={(e) => {
            onDistrictChange(e.target.value);
            if (onTalukChange) onTalukChange('');
          }}
          className={`${selectClass} disabled:opacity-50`}
        >
          <option value="">
            {!state
              ? 'Select State first'
              : showAllOption
              ? `All Districts (${districts.length})`
              : `Select District (${districts.length})`}
          </option>
          {districts.map((d) => (
            <option key={d.id} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {showTaluk && onTalukChange && (
        <div>
          <label className={labelClass}>Taluk / Tehsil</label>
          {taluks.length > 0 ? (
            <select
              value={taluk}
              onChange={(e) => onTalukChange(e.target.value)}
              className={selectClass}
            >
              <option value="">Select Taluk / Block</option>
              {taluks.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={taluk}
              onChange={(e) => onTalukChange(e.target.value)}
              placeholder="Taluk / Village / PIN"
              className={selectClass}
            />
          )}
        </div>
      )}
    </div>
  );
}
