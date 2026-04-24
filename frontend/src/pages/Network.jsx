import React, { useEffect, useState } from 'react';
import api from '../api';
import { Wifi, Globe, TrendingDown, TrendingUp, Loader2, Printer, Bot, Battery, Activity } from 'lucide-react';

const SENSOR_EXTERNAL_IP = 'sensor.deco_mesh_external_ip_2';
const SENSOR_DOWNLOAD_SPEED = 'sensor.deco_mesh_download_speed_2';
const SENSOR_UPLOAD_SPEED = 'sensor.deco_mesh_upload_speed_2';

const SENSOR_DARTH_BATTERY = 'sensor.darth_battery';
const SENSOR_LUIGI_BATTERY = 'sensor.luigi_battery';
const SENSOR_MARIO_BATTERY = 'sensor.mario_battery';

const SENSOR_DARTH_CLEANING_AREA = 'sensor.darth_cleaning_area';
const SENSOR_DARTH_CLEANING_TIME = 'sensor.darth_cleaning_time';
const SENSOR_DARTH_LAST_CLEAN_BEGIN = 'sensor.darth_last_clean_begin';
const SENSOR_LUIGI_CLEANING_AREA = 'sensor.luigi_cleaning_area';
const SENSOR_LUIGI_CLEANING_TIME = 'sensor.luigi_cleaning_time';
const SENSOR_LUIGI_LAST_CLEAN_BEGIN = 'sensor.luigi_last_clean_begin';
const SENSOR_MARIO_CLEANING_AREA = 'sensor.mario_cleaning_area';
const SENSOR_MARIO_CLEANING_TIME = 'sensor.mario_cleaning_time';
const SENSOR_MARIO_LAST_CLEAN_BEGIN = 'sensor.mario_last_clean_begin';

const SENSOR_DARTH_LAST_CLEANING_MAP = 'sensor.darth_last_cleaning_map';
const SENSOR_LUIGI_LAST_CLEANING_MAP = 'sensor.luigi_last_cleaning_map';
const SENSOR_MARIO_LAST_CLEANING_MAP = 'sensor.mario_last_cleaning_map';

const SENSOR_HP_PRINTER = 'sensor.hp_laserjet_m203_m206';
const SENSOR_HP_TONER = 'sensor.hp_laserjet_m203_m206_black_cartridge_hp_cf230x';
const SENSOR_HP_IMAGING_DRUM = 'sensor.hp_laserjet_m203_m206_imaging_drum_hp_cf232a';

export function Network() {
  const [externalIp, setExternalIp] = useState(null);
  const [downloadSpeed, setDownloadSpeed] = useState(null);
  const [uploadSpeed, setUploadSpeed] = useState(null);
  const [darthBattery, setDarthBattery] = useState(null);
  const [luigiBattery, setLuigiBattery] = useState(null);
  const [marioBattery, setMarioBattery] = useState(null);
  const [darthCleaningArea, setDarthCleaningArea] = useState(null);
  const [darthCleaningTime, setDarthCleaningTime] = useState(null);
  const [darthLastCleanBegin, setDarthLastCleanBegin] = useState(null);
  const [luigiCleaningArea, setLuigiCleaningArea] = useState(null);
  const [luigiCleaningTime, setLuigiCleaningTime] = useState(null);
  const [luigiLastCleanBegin, setLuigiLastCleanBegin] = useState(null);
  const [marioCleaningArea, setMarioCleaningArea] = useState(null);
  const [marioCleaningTime, setMarioCleaningTime] = useState(null);
  const [marioLastCleanBegin, setMarioLastCleanBegin] = useState(null);
  const [darthLastCleaningMap, setDarthLastCleaningMap] = useState(null);
  const [luigiLastCleaningMap, setLuigiLastCleaningMap] = useState(null);
  const [marioLastCleaningMap, setMarioLastCleaningMap] = useState(null);
  const [darthCleaningMapImageUrl, setDarthCleaningMapImageUrl] = useState(null);
  const darthCleaningMapUrlRef = React.useRef(null);
  const [printerStatus, setPrinterStatus] = useState(null);
  const [tonerLevel, setTonerLevel] = useState(null);
  const [imageDrumLevel, setImageDrumLevel] = useState(null);
  const [vacuums, setVacuums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [haError, setHaError] = useState(null);
  const [haConfigured, setHaConfigured] = useState(null);

  const fetchEntities = async () => {
    try {
      const statusRes = await api.get('/homeassistant/status').catch(() => ({ data: { configured: false } }));
      const configured = statusRes?.data?.configured === true;
      setHaConfigured(configured);
      setHaError(null);

      if (!configured) {
        setDarthCleaningMapImageUrl(null);
        if (darthCleaningMapUrlRef.current && darthCleaningMapUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(darthCleaningMapUrlRef.current);
          darthCleaningMapUrlRef.current = null;
        }
        setLoading(false);
        return;
      }

      setLoading(true);
      const [dashboardRes, vacuumsRes] = await Promise.all([
        api.get('/homeassistant/dashboard'),
        api.get('/homeassistant/entities', { params: { domain: 'vacuum' } }).catch(() => ({ data: [] })),
      ]);
      const entities = Array.isArray(dashboardRes.data) ? dashboardRes.data : [];
      const vacuumList = Array.isArray(vacuumsRes.data) ? vacuumsRes.data : [];
      setHaError(null);

      const byId = (id) => entities.find((e) => e.entity_id === id) ?? null;
      setExternalIp(byId(SENSOR_EXTERNAL_IP));
      setDownloadSpeed(byId(SENSOR_DOWNLOAD_SPEED));
      setUploadSpeed(byId(SENSOR_UPLOAD_SPEED));
      setDarthBattery(byId(SENSOR_DARTH_BATTERY));
      setLuigiBattery(byId(SENSOR_LUIGI_BATTERY));
      setMarioBattery(byId(SENSOR_MARIO_BATTERY));
      setDarthCleaningArea(byId(SENSOR_DARTH_CLEANING_AREA));
      setDarthCleaningTime(byId(SENSOR_DARTH_CLEANING_TIME));
      setDarthLastCleanBegin(byId(SENSOR_DARTH_LAST_CLEAN_BEGIN));
      setLuigiCleaningArea(byId(SENSOR_LUIGI_CLEANING_AREA));
      setLuigiCleaningTime(byId(SENSOR_LUIGI_CLEANING_TIME));
      setLuigiLastCleanBegin(byId(SENSOR_LUIGI_LAST_CLEAN_BEGIN));
      setMarioCleaningArea(byId(SENSOR_MARIO_CLEANING_AREA));
      setMarioCleaningTime(byId(SENSOR_MARIO_CLEANING_TIME));
      setMarioLastCleanBegin(byId(SENSOR_MARIO_LAST_CLEAN_BEGIN));
      setDarthLastCleaningMap(byId(SENSOR_DARTH_LAST_CLEANING_MAP));
      setLuigiLastCleaningMap(byId(SENSOR_LUIGI_LAST_CLEANING_MAP));
      setMarioLastCleaningMap(byId(SENSOR_MARIO_LAST_CLEANING_MAP));
      setPrinterStatus(byId(SENSOR_HP_PRINTER));
      // Fetch Darth Last Cleaning Map image from HA Image folder (Darth Living Room.jpg)
      api.get('/homeassistant/cleaning-map-image', { params: { robot: 'darth' }, responseType: 'blob' })
        .then((res) => {
          if (res.data instanceof Blob) {
            if (darthCleaningMapUrlRef.current && darthCleaningMapUrlRef.current.startsWith('blob:')) {
              URL.revokeObjectURL(darthCleaningMapUrlRef.current);
            }
            const url = URL.createObjectURL(res.data);
            darthCleaningMapUrlRef.current = url;
            setDarthCleaningMapImageUrl(url);
          }
        })
        .catch(() => {
          if (darthCleaningMapUrlRef.current && darthCleaningMapUrlRef.current.startsWith('blob:')) {
            URL.revokeObjectURL(darthCleaningMapUrlRef.current);
            darthCleaningMapUrlRef.current = null;
          }
          setDarthCleaningMapImageUrl(null);
        });
      setTonerLevel(byId(SENSOR_HP_TONER));
      setImageDrumLevel(byId(SENSOR_HP_IMAGING_DRUM));
      setVacuums(vacuumList);
    } catch (err) {
      setHaError(err.response?.data?.detail || err.message || 'Unable to reach Home Assistant.');
      setExternalIp(null);
      setDownloadSpeed(null);
      setUploadSpeed(null);
      setDarthBattery(null);
      setLuigiBattery(null);
      setMarioBattery(null);
      setDarthCleaningArea(null);
      setDarthCleaningTime(null);
      setDarthLastCleanBegin(null);
      setLuigiCleaningArea(null);
      setLuigiCleaningTime(null);
      setLuigiLastCleanBegin(null);
      setMarioCleaningArea(null);
      setMarioCleaningTime(null);
      setMarioLastCleanBegin(null);
      setDarthLastCleaningMap(null);
      setLuigiLastCleaningMap(null);
      setMarioLastCleaningMap(null);
      setDarthCleaningMapImageUrl(null);
      if (darthCleaningMapUrlRef.current && darthCleaningMapUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(darthCleaningMapUrlRef.current);
        darthCleaningMapUrlRef.current = null;
      }
      setPrinterStatus(null);
      setTonerLevel(null);
      setImageDrumLevel(null);
      setVacuums([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEntities();
    const interval = setInterval(fetchEntities, 10000);
    return () => {
      clearInterval(interval);
      if (darthCleaningMapUrlRef.current && darthCleaningMapUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(darthCleaningMapUrlRef.current);
        darthCleaningMapUrlRef.current = null;
      }
    };
  }, []);

  const formatValue = (entity, decimalPlaces) => {
    if (!entity) return null;
    const s = entity.state;
    if (s === undefined || s === null || s === '') return null;
    const unit = entity.attributes?.unit_of_measurement;
    const num = Number(s);
    if (decimalPlaces != null && !Number.isNaN(num)) {
      const formatted = num.toFixed(decimalPlaces);
      return unit ? `${formatted} ${unit}` : formatted;
    }
    return unit ? `${String(s)} ${unit}` : String(s);
  };

  const formatTimeStartedPacific = (entity) => {
    if (!entity || entity.state == null || entity.state === '') return '—';
    const s = entity.state;
    const num = Number(s);
    const date = typeof s === 'string' && !Number.isNaN(num)
      ? new Date(num >= 1e10 ? num : num * 1000)
      : new Date(s);
    if (Number.isNaN(date.getTime())) return String(s);
    return date.toLocaleString('en-US', {
      timeZone: 'America/Los_Angeles',
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      {haConfigured === false && (
        <section className="glass p-4 rounded-2xl border-l-4 border-amber-500/60 text-amber-200/90 text-sm">
          Home Assistant is not configured. Set <code className="bg-black/20 px-1 rounded">HOME_ASSISTANT_URL</code> and{' '}
          <code className="bg-black/20 px-1 rounded">HOME_ASSISTANT_TOKEN</code> in the backend environment to see network data.
        </section>
      )}
      {haError && (
        <section className="glass p-4 rounded-2xl border-l-4 border-red-500/60 text-red-200/90 text-sm">
          {haError}
        </section>
      )}

      <section className="glass p-8 rounded-3xl border-l-4 border-sky-500/50">
        <h2 className="text-lg font-bold mb-6 text-slate-100 flex items-center gap-2">
          <Wifi className="w-5 h-5 text-sky-400" aria-hidden />
          Internet
        </h2>
        {loading && !externalIp && !downloadSpeed && !uploadSpeed ? (
          <div className="flex items-center justify-center gap-2 text-slate-400 py-12">
            <Loader2 className="w-6 h-6 animate-spin" aria-hidden />
            <span>Loading…</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass p-6 rounded-2xl border-l-4 border-sky-400/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">External IP</h3>
                <Globe className="w-5 h-5 text-sky-400" aria-hidden />
              </div>
              {externalIp != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100 font-mono">
                    {formatValue(externalIp) ?? externalIp.state ?? '—'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {externalIp.attributes?.friendly_name ?? 'Deco mesh external IP'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            <div className="glass p-6 rounded-2xl border-l-4 border-emerald-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Current Data Download Speed</h3>
                <TrendingDown className="w-5 h-5 text-emerald-400" aria-hidden />
              </div>
              {downloadSpeed != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {formatValue(downloadSpeed, 2) ?? downloadSpeed.state ?? '—'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {downloadSpeed.attributes?.friendly_name ?? 'Deco mesh download speed'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            <div className="glass p-6 rounded-2xl border-l-4 border-amber-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Current Data Upload Speed</h3>
                <TrendingUp className="w-5 h-5 text-amber-400" aria-hidden />
              </div>
              {uploadSpeed != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {formatValue(uploadSpeed, 2) ?? uploadSpeed.state ?? '—'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {uploadSpeed.attributes?.friendly_name ?? 'Deco mesh upload speed'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="glass p-8 rounded-3xl border-l-4 border-slate-500/50">
        <h2 className="text-lg font-bold mb-6 text-slate-100 flex items-center gap-2">
          <Printer className="w-5 h-5 text-slate-400" aria-hidden />
          HP LaserJet M203dw
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass p-6 rounded-2xl border-l-4 border-slate-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Printer Status</h3>
              <Printer className="w-5 h-5 text-slate-400" aria-hidden />
            </div>
            {printerStatus != null ? (
              <div className="space-y-1">
                <div className="text-2xl font-bold text-slate-100">
                  {printerStatus.state ?? '—'}
                </div>
                <div className="text-xs text-slate-400">
                  {printerStatus.attributes?.friendly_name ?? 'HP LaserJet M203/M206'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No data</div>
            )}
          </div>

          <div className="glass p-6 rounded-2xl border-l-4 border-slate-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Toner Level</h3>
              <Printer className="w-5 h-5 text-slate-400" aria-hidden />
            </div>
            {tonerLevel != null ? (
              <div className="space-y-1">
                <div className="text-2xl font-bold text-slate-100">
                  {formatValue(tonerLevel) ?? tonerLevel.state ?? '—'}
                </div>
                <div className="text-xs text-slate-400">
                  {tonerLevel.attributes?.friendly_name ?? 'Black cartridge HP CF230x'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No data</div>
            )}
          </div>

          <div className="glass p-6 rounded-2xl border-l-4 border-slate-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Image Drum Level</h3>
              <Printer className="w-5 h-5 text-slate-400" aria-hidden />
            </div>
            {imageDrumLevel != null ? (
              <div className="space-y-1">
                <div className="text-2xl font-bold text-slate-100">
                  {formatValue(imageDrumLevel) ?? imageDrumLevel.state ?? '—'}
                </div>
                <div className="text-xs text-slate-400">
                  {imageDrumLevel.attributes?.friendly_name ?? 'Imaging drum HP CF232a'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No data</div>
            )}
          </div>
        </div>
      </section>

      <section className="glass p-8 rounded-3xl border-l-4 border-violet-500/50">
        <h2 className="text-lg font-bold mb-6 text-slate-100 flex items-center gap-2">
          <Bot className="w-5 h-5 text-violet-400" aria-hidden />
          Vacuums
        </h2>

        {vacuums.length === 0 ? (
          <div className="text-slate-500 text-sm py-6">No vacuum entities found in Home Assistant.</div>
        ) : (
          <div className="space-y-8">
            {vacuums.map((vacuum) => {
              const name = vacuum.attributes?.friendly_name ?? vacuum.entity_id?.replace(/^vacuum\./, '') ?? 'Vacuum';
              const state = vacuum.state ?? '—';
              const idLower = (vacuum.entity_id ?? '').toLowerCase();
              const nameLower = (name ?? '').toLowerCase();
              const batterySensor =
                idLower.includes('darth') || nameLower.includes('darth') ? darthBattery
                : idLower.includes('luigi') || nameLower.includes('luigi') ? luigiBattery
                : idLower.includes('mario') || nameLower.includes('mario') ? marioBattery
                : null;
              const batteryFallback = vacuum.attributes?.battery_level ?? vacuum.attributes?.battery ?? null;
              const cleaningArea =
                idLower.includes('darth') || nameLower.includes('darth') ? darthCleaningArea
                : idLower.includes('luigi') || nameLower.includes('luigi') ? luigiCleaningArea
                : idLower.includes('mario') || nameLower.includes('mario') ? marioCleaningArea
                : null;
              const cleaningTime =
                idLower.includes('darth') || nameLower.includes('darth') ? darthCleaningTime
                : idLower.includes('luigi') || nameLower.includes('luigi') ? luigiCleaningTime
                : idLower.includes('mario') || nameLower.includes('mario') ? marioCleaningTime
                : null;
              const lastCleanBegin =
                idLower.includes('darth') || nameLower.includes('darth') ? darthLastCleanBegin
                : idLower.includes('luigi') || nameLower.includes('luigi') ? luigiLastCleanBegin
                : idLower.includes('mario') || nameLower.includes('mario') ? marioLastCleanBegin
                : null;
              const lastCleaningMap =
                idLower.includes('darth') || nameLower.includes('darth') ? darthLastCleaningMap
                : idLower.includes('luigi') || nameLower.includes('luigi') ? luigiLastCleaningMap
                : idLower.includes('mario') || nameLower.includes('mario') ? marioLastCleaningMap
                : null;
              return (
                <div key={vacuum.entity_id} className="space-y-4">
                  <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-2">
                    <Bot className="w-4 h-4 text-violet-400" aria-hidden />
                    {name}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="glass p-6 rounded-2xl border-l-4 border-violet-400/60">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Status</span>
                        <Activity className="w-4 h-4 text-violet-400" aria-hidden />
                      </div>
                      <div className="space-y-2">
                        <div>
                          <div className="text-2xl font-bold text-slate-100 capitalize">
                            {String(state).toLowerCase().replace(/_/g, ' ')}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">Current state</div>
                        </div>
                        <div className="pt-2 border-t border-violet-400/20">
                          <div className="text-lg font-semibold text-slate-100">
                            {batterySensor != null
                              ? (formatValue(batterySensor) ?? batterySensor.state ?? '—')
                              : batteryFallback != null
                                ? `${batteryFallback}%`
                                : '—'}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">Battery level</div>
                        </div>
                      </div>
                    </div>
                    <div className="glass p-6 rounded-2xl border-l-4 border-violet-400/60">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Last Cleaning Map</span>
                        <Bot className="w-4 h-4 text-violet-400" aria-hidden />
                      </div>
                      <div className="min-h-[4rem] flex items-center justify-center">
                        {(idLower.includes('darth') || nameLower.includes('darth')) && darthCleaningMapImageUrl ? (
                          <img
                            src={darthCleaningMapImageUrl}
                            alt="Last cleaning map (Darth Living Room)"
                            className="max-w-full max-h-48 object-contain rounded-lg"
                          />
                        ) : lastCleaningMap != null && lastCleaningMap.state != null && lastCleaningMap.state !== '' ? (
                          typeof lastCleaningMap.state === 'string' && (lastCleaningMap.state.startsWith('http://') || lastCleaningMap.state.startsWith('https://')) ? (
                            <img
                              src={lastCleaningMap.state}
                              alt="Last cleaning map"
                              className="max-w-full max-h-48 object-contain rounded-lg"
                            />
                          ) : (
                            <span className="text-slate-100 font-medium">
                              {formatValue(lastCleaningMap) ?? lastCleaningMap.state}
                            </span>
                          )
                        ) : (
                          <span className="text-slate-500 text-sm">No data</span>
                        )}
                      </div>
                    </div>
                    <div className="glass p-6 rounded-2xl border-l-4 border-violet-400/60">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Last Activity</span>
                        <Activity className="w-4 h-4 text-violet-400" aria-hidden />
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Area Covered</span>
                          <span className="font-medium text-slate-100 text-right">
                            {cleaningArea != null ? (formatValue(cleaningArea) ?? cleaningArea.state ?? '—') : '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Duration</span>
                          <span className="font-medium text-slate-100 text-right">
                            {cleaningTime != null ? (formatValue(cleaningTime, 1) ?? cleaningTime.state ?? '—') : '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Time Started</span>
                          <span className="font-medium text-slate-100 text-right">
                            {lastCleanBegin != null ? formatTimeStartedPacific(lastCleanBegin) : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
