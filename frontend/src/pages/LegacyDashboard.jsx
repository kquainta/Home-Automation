import React, { useEffect, useMemo, useState } from 'react';
import api from '../api';
import {
  Activity,
  RefreshCw,
  Bell,
  Home,
  Loader2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

export function LegacyDashboard() {
  // Home Assistant
  const [haEntities, setHaEntities] = useState([]);
  const [haLoading, setHaLoading] = useState(false);
  const [haError, setHaError] = useState('');
  const [haDomain, setHaDomain] = useState('');
  const [haConfigured, setHaConfigured] = useState(null);
  const [expandedDomains, setExpandedDomains] = useState(() => new Set());
  const [haLogbook, setHaLogbook] = useState([]);
  const [haLogbookLoading, setHaLogbookLoading] = useState(false);
  const [haLogbookError, setHaLogbookError] = useState('');
  const [haLogbookHasMore, setHaLogbookHasMore] = useState(false);
  const [expandedLogbookIndex, setExpandedLogbookIndex] = useState(null);

  // Weather: all entities whose entity_id starts with or includes "q-station" / "q_station"
  const isQStation = (e) => {
    const id = (e?.entity_id || '').toLowerCase();
    return id.includes('q-station') || id.includes('q_station');
  };
  const weatherEntities = useMemo(() => haEntities.filter(isQStation), [haEntities]);

  // Other entities (exclude q-station) grouped by first word of their label (friendly_name)
  const otherEntities = useMemo(() => haEntities.filter((e) => !isQStation(e)), [haEntities]);

  const getLabelFirstWord = (entity) => {
    const label = (entity?.attributes?.friendly_name || entity?.entity_id || '').trim();
    const first = label.split(/\s+/)[0] || '';
    return first || 'Other';
  };

  const entitiesByLabel = useMemo(() => {
    const map = {};
    otherEntities.forEach((entity) => {
      const key = getLabelFirstWord(entity);
      if (!map[key]) map[key] = [];
      map[key].push(entity);
    });
    return map;
  }, [otherEntities]);

  const labelList = useMemo(() => Object.keys(entitiesByLabel).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })), [entitiesByLabel]);

  const toggleDomain = (domain) => {
    setExpandedDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  };


  const fetchHaStatus = async () => {
    try {
      const { data } = await api.get('/homeassistant/status');
      setHaConfigured(Boolean(data?.configured));
    } catch {
      setHaConfigured(false);
    }
  };

  const fetchHaEntities = async () => {
    setHaLoading(true);
    setHaError('');
    try {
      await fetchHaStatus();
      const params = haDomain ? { domain: haDomain } : {};
      const { data } = await api.get('/homeassistant/entities', { params });
      setHaEntities(Array.isArray(data) ? data : []);
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'Failed to load Home Assistant entities';
      setHaError(detail);
      setHaEntities([]);
    } finally {
      setHaLoading(false);
    }
  };

  const fetchHaLogbook = async () => {
    setHaLogbookLoading(true);
    setHaLogbookError('');
    try {
      const { data } = await api.get('/homeassistant/logbook', { params: { offset: 0, limit: 50 } });
      const entries = Array.isArray(data) ? data : [];
      setHaLogbook(entries);
      setHaLogbookHasMore(entries.length === 50);
      setExpandedLogbookIndex(null);
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'Failed to load logbook';
      setHaLogbookError(detail);
      setHaLogbook([]);
      setHaLogbookHasMore(false);
    } finally {
      setHaLogbookLoading(false);
    }
  };

  const loadMoreHaLogbook = async () => {
    if (haLogbookLoading || !haLogbookHasMore) return;
    setHaLogbookLoading(true);
    setHaLogbookError('');
    try {
      const { data } = await api.get('/homeassistant/logbook', {
        params: { offset: haLogbook.length, limit: 50 },
      });
      const entries = Array.isArray(data) ? data : [];
      setHaLogbook((prev) => [...prev, ...entries]);
      setHaLogbookHasMore(entries.length === 50);
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || 'Failed to load more logbook entries';
      setHaLogbookError(detail);
    } finally {
      setHaLogbookLoading(false);
    }
  };

  useEffect(() => {
    fetchHaEntities();
    fetchHaLogbook();
    const interval = setInterval(() => {
      fetchHaEntities();
      fetchHaLogbook();
    }, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [haDomain]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <section className="glass py-3 px-6 rounded-3xl border-l-4 border-emerald-500/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Bell className="w-4 h-4 text-emerald-400 flex-shrink-0" aria-hidden />
          <p className="text-sm text-slate-400">
            {haConfigured === null
              ? 'Checking Home Assistant status…'
              : haConfigured
                ? 'Home Assistant: Connected'
                : 'Home Assistant: Not configured'}
          </p>
        </div>
        <div className="text-xs font-mono text-slate-500">
          {haConfigured === true && 'Status: nominal'}
          {haConfigured === false && 'Set HOME_ASSISTANT_URL and HOME_ASSISTANT_TOKEN in .env'}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="glass p-8 rounded-3xl border-l-4 border-sky-500/40 lg:col-span-3">
          <h2 className="text-sm font-medium text-slate-400 mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4" aria-hidden />
            Home Assistant Recent Activity
          </h2>
          {haLogbookLoading ? (
            <p className="text-slate-500 text-sm flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
              Loading logbook…
            </p>
          ) : haLogbookError ? (
            <p className="text-amber-400/90 text-sm">{haLogbookError}</p>
          ) : haLogbook.length === 0 ? (
            <p className="text-slate-500 text-sm">No recent logbook entries.</p>
          ) : (
            <>
              <div className="overflow-y-auto max-h-[28rem] rounded-xl border border-white/10 bg-white/5" style={{ scrollbarGutter: 'stable' }}>
                <ul className="space-y-3 p-1" role="list">
                  {haLogbook.map((entry, index) => {
                    const when = entry.when != null ? new Date(entry.when) : null;
                    const timeStr = when ? when.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
                    const message = entry.message ?? entry.name ?? entry.entity_id ?? '—';
                    const isExpanded = expandedLogbookIndex === index;
                    const toggleExpand = () => setExpandedLogbookIndex((prev) => (prev === index ? null : index));
                    return (
                      <li key={entry.when != null ? `${entry.when}-${index}` : index} className="space-y-0">
                        <button
                          type="button"
                          onClick={toggleExpand}
                          className="tile-card flex items-center gap-4 w-full text-left hover:bg-white/5 transition-colors rounded-xl"
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? 'Collapse log entry' : 'Expand log entry for details'}
                        >
                          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-sky-500/20 flex items-center justify-center">
                            <Activity className="w-5 h-5 text-sky-400" aria-hidden />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-100 truncate">{message}</p>
                            <p className="text-sm text-slate-400">{timeStr}{entry.entity_id ? ` · ${entry.entity_id}` : ''}</p>
                          </div>
                          <span className={`flex-shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                            <ChevronDown className="w-5 h-5 text-slate-400" aria-hidden />
                          </span>
                        </button>
                        {isExpanded && (
                          <div className="mt-1 ml-14 mr-2 p-3 rounded-lg bg-slate-800/60 border border-white/10 text-xs font-mono text-slate-300 overflow-x-auto">
                            <dl className="space-y-1.5">
                              {Object.entries(entry).map(([key, value]) => (
                                <div key={key} className="flex gap-2 flex-wrap">
                                  <dt className="text-slate-500 shrink-0">{key}:</dt>
                                  <dd className="text-slate-200 break-all">
                                    {value === null || value === undefined
                                      ? '—'
                                      : typeof value === 'object'
                                        ? JSON.stringify(value, null, 2)
                                        : String(value)}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              {haLogbookHasMore && (
                <button
                  type="button"
                  onClick={loadMoreHaLogbook}
                  className="mt-3 text-sm font-medium text-sky-400 hover:text-sky-300 transition-colors disabled:opacity-50"
                  disabled={haLogbookLoading}
                >
                  {haLogbookLoading ? 'Loading more…' : 'Load more entries'}
                </button>
              )}
            </>
          )}
        </section>
      </div>

      <section className="glass p-8 rounded-3xl border-l-4 border-orange-500/50">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <h2 className="text-sm font-medium text-slate-400 flex items-center gap-2">
            <Home className="w-4 h-4" aria-hidden />
            Home Assistant Sensors
          </h2>
          <div className="flex items-center gap-3">
            <select
              value={haDomain}
              onChange={(e) => setHaDomain(e.target.value)}
              className="rounded-xl bg-slate-800 border border-slate-600 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50"
              style={{ colorScheme: 'dark' }}
              aria-label="Filter by domain"
            >
              <option value="">All domains</option>
              <option value="light">Light</option>
              <option value="sensor">Sensor</option>
              <option value="switch">Switch</option>
              <option value="binary_sensor">Binary sensor</option>
              <option value="climate">Climate</option>
              <option value="cover">Cover</option>
              <option value="automation">Automation</option>
            </select>
            <button
              type="button"
              onClick={() => fetchHaEntities()}
              disabled={haLoading}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-500/20 text-orange-300 hover:bg-orange-500/30 disabled:opacity-50 text-sm font-medium transition-colors"
              aria-label="Refresh entities"
            >
              {haLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden />
              )}
              Refresh
            </button>
          </div>
        </div>

        {haError && (
          <p className="mb-4 text-sm text-red-400 bg-red-400/10 rounded-lg px-3 py-2" role="alert">
            {haError}
          </p>
        )}

        {haLoading && haEntities.length === 0 ? (
          <p className="text-slate-500 text-sm flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
            Loading entities…
          </p>
        ) : haEntities.length === 0 ? (
          <p className="text-slate-500 text-sm">
            {haConfigured === false
              ? 'Home Assistant is not configured. Set HOME_ASSISTANT_URL and HOME_ASSISTANT_TOKEN in the project root .env (same folder as docker-compose.yml), then restart the backend (e.g. docker-compose down && docker-compose up --build).'
              : 'No entities to show for this domain. Try "All domains" or another filter.'}
          </p>
        ) : (
          <div className="space-y-2">
            {weatherEntities.length > 0 && (
              <div key="weather" className="rounded-xl border border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleDomain('weather')}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left bg-white/5 hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:ring-inset"
                  aria-expanded={expandedDomains.has('weather')}
                  aria-controls="ha-domain-weather"
                  id="ha-domain-btn-weather"
                >
                  <span className="flex items-center gap-2">
                    {expandedDomains.has('weather') ? (
                      <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden />
                    )}
                    <span className="font-medium text-slate-200">Weather</span>
                    <span className="text-sm text-slate-500 tabular-nums">({weatherEntities.length})</span>
                  </span>
                </button>
                <div
                  id="ha-domain-weather"
                  role="region"
                  aria-labelledby="ha-domain-btn-weather"
                  hidden={!expandedDomains.has('weather')}
                  className={expandedDomains.has('weather') ? '' : 'hidden'}
                >
                  <ul className="border-t border-white/10 divide-y divide-white/5 p-2" role="list">
                    {weatherEntities.map((entity) => {
                      const name = entity?.attributes?.friendly_name || entity?.entity_id || '—';
                      const state = entity?.state ?? '—';
                      const unit = entity?.attributes?.unit_of_measurement;
                      const stateDisplay = unit ? `${state} ${unit}` : state;
                      return (
                        <li key={entity.entity_id}>
                          <div className="tile-card flex items-center justify-between gap-4 px-2 py-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-100 truncate">{name}</p>
                              <p className="text-xs text-slate-500 font-mono truncate">{entity.entity_id}</p>
                            </div>
                            <span className="flex-shrink-0 text-sm font-medium text-orange-300 tabular-nums">
                              {stateDisplay}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
            {labelList.map((labelKey) => {
              const entities = entitiesByLabel[labelKey] || [];
              const count = entities.length;
              const isExpanded = expandedDomains.has(labelKey);
              const sectionId = `ha-label-${labelKey.replace(/\s+/g, '-')}`;
              return (
                <div key={labelKey} className="rounded-xl border border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleDomain(labelKey)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left bg-white/5 hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:ring-inset"
                    aria-expanded={isExpanded}
                    aria-controls={sectionId}
                    id={`${sectionId}-btn`}
                  >
                    <span className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden />
                      )}
                      <span className="font-medium text-slate-200">{labelKey}</span>
                      <span className="text-sm text-slate-500 tabular-nums">({count})</span>
                    </span>
                  </button>
                  <div
                    id={sectionId}
                    role="region"
                    aria-labelledby={`${sectionId}-btn`}
                    hidden={!isExpanded}
                    className={isExpanded ? '' : 'hidden'}
                  >
                    <ul className="border-t border-white/10 divide-y divide-white/5 p-2" role="list">
                      {entities.map((entity) => {
                        const name = entity?.attributes?.friendly_name || entity?.entity_id || '—';
                        const state = entity?.state ?? '—';
                        const unit = entity?.attributes?.unit_of_measurement;
                        const stateDisplay = unit ? `${state} ${unit}` : state;
                        return (
                          <li key={entity.entity_id}>
                            <div className="tile-card flex items-center justify-between gap-4 px-2 py-2">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-100 truncate">{name}</p>
                                <p className="text-xs text-slate-500 font-mono truncate">{entity.entity_id}</p>
                              </div>
                              <span className="flex-shrink-0 text-sm font-medium text-orange-300 tabular-nums">
                                {stateDisplay}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>


      {import.meta.env.VITE_BUILD_TIME && (
        <section className="glass py-2 px-6 rounded-3xl border-l-4 border-slate-500/40 flex justify-end">
          <div className="text-xs font-mono text-slate-500" title="Deploy build time">
            Build: {import.meta.env.VITE_BUILD_TIME}
          </div>
        </section>
      )}
    </div>
  );
}
