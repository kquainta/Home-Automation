import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import {
  Cloud,
  Sun,
  Moon,
  Zap,
  Sun as SunIcon,
  Battery,
  TrendingUp,
  TrendingDown,
  Loader2,
  BarChart3,
  DollarSign,
  Activity,
  Home,
  CloudRain,
  CloudSnow,
  CloudFog,
  CloudLightning,
  MapPin,
  Thermometer,
  Droplets,
  RefreshCw,
  Car,
  Plug,
  Gauge,
  Clock,
} from 'lucide-react';
import { PowerFlowDiagram } from '../components/PowerFlowDiagram';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

export function Dashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  
  // Home Overview data
  const [weatherData, setWeatherData] = useState(null);
  const [weatherLastRefreshed, setWeatherLastRefreshed] = useState(null);
  const [outdoorTemperature, setOutdoorTemperature] = useState(null);   // sensor.hp2564bu_pro_v2_0_7_outdoor_temperature
  const [outdoorHumidity, setOutdoorHumidity] = useState(null);         // sensor.hp2564bu_pro_v2_0_7_humidity
  const [outdoorWindSpeed, setOutdoorWindSpeed] = useState(null);       // sensor.hp2564bu_pro_v2_0_7_wind_speed
  const [windDirection, setWindDirection] = useState(null);              // sensor.hp2564bu_pro_v2_0_7_wind_direction
  const [windGust, setWindGust] = useState(null);                        // sensor.hp2564bu_pro_v2_0_7_wind_gust
  const [rain24h, setRain24h] = useState(null);                         // sensor.hp2564bu_pro_v2_0_7_24h_rain_piezo
  const [relativePressure, setRelativePressure] = useState(null);       // sensor.hp2564bu_pro_v2_0_7_relative_pressure
  const [sunData, setSunData] = useState(null);
  const [uvIndex, setUvIndex] = useState(null);           // sensor.hp2564bu_pro_v2_0_7_uv_index
  const [solarRadiation, setSolarRadiation] = useState(null); // sensor.hp2564bu_pro_v2_0_7_solar_radiation
  const [moonData, setMoonData] = useState(null);
  const [houseImageUrl, setHouseImageUrl] = useState(null);
  const [houseImageError, setHouseImageError] = useState(null);
  const [houseImageMetadata, setHouseImageMetadata] = useState(null);
  const [houseImageLoading, setHouseImageLoading] = useState(false);
  const houseImageUrlRef = useRef(null);
  const [upstairsTemperature, setUpstairsTemperature] = useState(null);
  const [upstairsHumidity, setUpstairsHumidity] = useState(null);
  const [downstairsTemperature, setDownstairsTemperature] = useState(null);
  const [downstairsHumidity, setDownstairsHumidity] = useState(null);

  // Electric Vehicle data
  const [evBatteryLevel, setEvBatteryLevel] = useState(null);
  const [evChargingStatus, setEvChargingStatus] = useState(null);
  const [evRange, setEvRange] = useState(null);
  const [evChargingRate, setEvChargingRate] = useState(null);
  const [evTimeToFull, setEvTimeToFull] = useState(null);
  const [evLocation, setEvLocation] = useState(null);
  
  // Energy data
  const [powerConsumption, setPowerConsumption] = useState(null);
  const [solarOutput, setSolarOutput] = useState(null);
  const [batteryData, setBatteryData] = useState(null);
  const [batteryPower, setBatteryPower] = useState(null); // Charge/discharge rate
  const [gridData, setGridData] = useState(null);
  
  // Usage Statistics
  const [selectedPeriod, setSelectedPeriod] = useState('day');
  const [usageStats, setUsageStats] = useState(null);
  const [electricCostCurrentMonth, setElectricCostCurrentMonth] = useState(null);
  const [projectedMonthlyCost, setProjectedMonthlyCost] = useState(null);
  const [monthlyUsageToDate, setMonthlyUsageToDate] = useState(null);
  const [projectedMonthlyUsage, setProjectedMonthlyUsage] = useState(null);
  const [solarProductionToday, setSolarProductionToday] = useState(null); // HA sensor.envoy_121544051333_energy_production_today
  const [currentSolarProduction, setCurrentSolarProduction] = useState(null); // HA sensor.solar_power
  const [energyHistory, setEnergyHistory] = useState([]);
  const [energyHistoryLoading, setEnergyHistoryLoading] = useState(false);

  // Home Assistant connection state
  const [haConfigured, setHaConfigured] = useState(null);
  const [haError, setHaError] = useState(null);

  const fetchHomeAssistantEntities = async () => {
    try {
      const statusRes = await api.get('/homeassistant/status').catch(() => ({ data: { configured: false } }));
      const configured = statusRes?.data?.configured === true;
      setHaConfigured(configured);
      setHaError(null);

      if (!configured) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const { data } = await api.get('/homeassistant/dashboard');
      const entities = Array.isArray(data) ? data : [];

      setHaError(null);

      // Weather card: condition/icon from weather.ksac; temp/humidity/wind from HP weather station
      const weatherEntity = entities.find(e => e.entity_id === 'weather.ksac') ?? null;
      setWeatherData(weatherEntity);
      setWeatherLastRefreshed(new Date());
      setOutdoorTemperature(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_outdoor_temperature') ?? null);
      setOutdoorHumidity(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_humidity') ?? null);
      setOutdoorWindSpeed(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_wind_speed') ?? null);
      setWindDirection(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_wind_direction') ?? null);
      setWindGust(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_wind_gust') ?? null);
      setRain24h(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_24h_rain_piezo') ?? null);
      setRelativePressure(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_relative_pressure') ?? null);

      // Extract sun data and HP sun sensors (UV index, solar radiation)
      const sunEntity = entities.find(e => e.entity_id?.includes('sun'));
      setSunData(sunEntity ?? null);
      setUvIndex(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_uv_index') ?? null);
      setSolarRadiation(entities.find(e => e.entity_id === 'sensor.hp2564bu_pro_v2_0_7_solar_radiation') ?? null);

      // Extract energy data
      // Home load power: prefer HA sensor.quaintance_home_load_power, fallback to generic power/consumption entities
      const powerEntity =
        entities.find(e => e.entity_id === 'sensor.quaintance_home_load_power') ??
        entities.find(e =>
          e.entity_id?.includes('power') ||
          e.entity_id?.includes('consumption') ||
          e.attributes?.unit_of_measurement === 'kW' ||
          e.attributes?.unit_of_measurement === 'W'
        );
      setPowerConsumption(powerEntity ?? null);

      // Solar: prefer HA sensor.quaintance_home_solar_power, then Envoy 121544051333 Current power production (HA API), fallback to solar/pv entities
      const ENVOY_SOLAR_FRIENDLY_NAME = 'Envoy 121544051333 Current power production';
      const solarEntity =
        entities.find(e => e.entity_id === 'sensor.quaintance_home_solar_power') ??
        entities.find(e =>
          e.attributes?.friendly_name === ENVOY_SOLAR_FRIENDLY_NAME
        ) ??
        entities.find(e =>
          e.entity_id?.includes('solar') ||
          e.entity_id?.includes('pv')
        );
      setSolarOutput(solarEntity ?? null);

      // Powerwall battery charge percentage - primary: HA sensor.quaintance_home_percentage_charged
      const batteryEntity =
        entities.find(e => e.entity_id === 'sensor.quaintance_home_percentage_charged') ??
        entities.find(e =>
          (e.entity_id?.includes('battery') || e.entity_id?.includes('powerwall')) &&
          (e.attributes?.unit_of_measurement === '%' || e.attributes?.device_class === 'battery')
        );
      setBatteryData(batteryEntity ?? null);

      const batteryPowerEntity = entities.find(e =>
        (e.entity_id?.includes('battery') || e.entity_id?.includes('powerwall')) &&
        (e.attributes?.unit_of_measurement === 'kW' || e.attributes?.unit_of_measurement === 'W') &&
        (e.entity_id?.includes('power') || e.entity_id?.includes('charge') || e.entity_id?.includes('discharge'))
      );
      setBatteryPower(batteryPowerEntity ?? null);

      const gridEntity =
        entities.find(e => e.entity_id === 'sensor.quaintance_home_grid_power') ??
        entities.find(e =>
          e.entity_id?.includes('grid') ||
          e.entity_id?.includes('import') ||
          e.entity_id?.includes('export')
        );
      setGridData(gridEntity ?? null);

      // SMUD electric billing entities (HA API)
      const byFriendlyName = (name) => entities.find(e => e.attributes?.friendly_name === name) ?? null;
      setElectricCostCurrentMonth(byFriendlyName('SMUD Electric Current bill electric cost to date'));
      setProjectedMonthlyCost(byFriendlyName('SMUD Electric Current bill electric forecasted cost'));
      setMonthlyUsageToDate(byFriendlyName('SMUD Electric Current bill electric usage to date'));
      setProjectedMonthlyUsage(byFriendlyName('SMUD Electric Current bill electric forecasted usage'));

      // Envoy: total daily solar production (kWh today)
      const envoyProductionToday = entities.find(e => e.entity_id === 'sensor.envoy_121544051333_energy_production_today') ?? null;
      setSolarProductionToday(envoyProductionToday);

      // Current solar production (instantaneous power)
      const solarPowerEntity = entities.find(e => e.entity_id === 'sensor.solar_power') ?? null;
      setCurrentSolarProduction(solarPowerEntity);

      // Upstairs / Downstairs temperature and humidity
      setUpstairsTemperature(entities.find(e => e.entity_id === 'sensor.upstairs_temperature') ?? null);
      setUpstairsHumidity(entities.find(e => e.entity_id === 'sensor.upstairs_humidity') ?? null);
      setDownstairsTemperature(entities.find(e => e.entity_id === 'sensor.downstairs_temperature') ?? null);
      setDownstairsHumidity(entities.find(e => e.entity_id === 'sensor.downstairs_humidity') ?? null);

      // Electric Vehicle entities (exclude home battery/solar: powerwall, envoy, solar, consumption)
      const isEvEntity = (eid, fn) => {
        const id = (eid || '').toLowerCase();
        const name = (fn || '').toLowerCase();
        if (id.includes('powerwall') || id.includes('envoy') || id.includes('solar') || id.includes('consumption')) return false;
        if (name.includes('powerwall') || name.includes('solar') || name.includes('home battery')) return false;
        return id.includes('tesla') || id.includes('rivian') || id.includes('vehicle') || id.includes('ev_') ||
          id.includes('car_') || id.includes('battery_level') || id.includes('state_of_charge') || id.includes('_soc') ||
          id.includes('charging') || id.includes('battery_range') || id.includes('est_battery_range') ||
          id.includes('charge_rate') || id.includes('charging_rate') || id.includes('charging_power') ||
          id.includes('time_to_full') || name.includes('vehicle') || name.includes('tesla') || name.includes('rivian') || name.includes('ev ');
      };
      const evEntities = entities.filter(e => isEvEntity(e.entity_id, e.attributes?.friendly_name));
      // Q-Tesla battery card: HA sensor.q_tesla_battery_level
      setEvBatteryLevel(entities.find(e => e.entity_id === 'sensor.q_tesla_battery_level') ?? null);
      // Charging State: HA sensor.q_tesla_charging
      setEvChargingStatus(entities.find(e => e.entity_id === 'sensor.q_tesla_charging') ?? null);
      setEvRange(evEntities.find(e =>
        (e.entity_id?.includes('range') || e.entity_id?.includes('battery_range') || e.entity_id?.includes('est_battery')) &&
        e.entity_id?.startsWith('sensor.')) ?? null);
      setEvChargingRate(evEntities.find(e =>
        (e.entity_id?.includes('charge_rate') || e.entity_id?.includes('charging_rate') || e.entity_id?.includes('charging_power')) &&
        e.entity_id?.startsWith('sensor.')) ?? null);
      setEvTimeToFull(evEntities.find(e =>
        (e.entity_id?.includes('time_to_full') || e.entity_id?.includes('time_to_complete') || e.entity_id?.includes('charge_time')) &&
        e.entity_id?.startsWith('sensor.')) ?? null);
      setEvLocation(evEntities.find(e =>
        e.entity_id?.startsWith('device_tracker.') && !e.entity_id?.includes('person')) ?? null);
    } catch (err) {
      console.error('Failed to fetch Home Assistant data:', err);
      setHaError(err.response?.data?.detail || err.message || 'Unable to reach Home Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const fetchHouseImage = async () => {
    setHouseImageLoading(true);
    try {
      setHouseImageError(null);
      // Cache-bust so we get the latest image from the server
      const timestamp = Math.floor(Date.now() / (1000 * 60)); // Changes every minute
      
      // Fetch both image and metadata in parallel
      const [imageResponse, metadataResponse] = await Promise.all([
        api.get('/homeassistant/house-image', {
          params: { t: timestamp },
          responseType: 'blob',
        }),
        api.get('/homeassistant/house-image-metadata', {
          params: { t: timestamp },
        }).catch(() => null), // Metadata is optional, don't fail if it errors
      ]);
      
      // response.data is already a Blob when responseType is 'blob'
      if (!(imageResponse.data instanceof Blob)) {
        const errorMsg = 'Invalid response type - expected blob';
        console.error(errorMsg, typeof imageResponse.data);
        setHouseImageError(errorMsg);
        throw new Error(errorMsg);
      }
      
      // Create object URL from blob
      const imageUrl = URL.createObjectURL(imageResponse.data);
      
      // Revoke previous URL to prevent memory leaks
      if (houseImageUrlRef.current && houseImageUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(houseImageUrlRef.current);
      }
      
      houseImageUrlRef.current = imageUrl;
      setHouseImageUrl(imageUrl);
      
      // Set metadata if available
      if (metadataResponse?.data) {
        setHouseImageMetadata(metadataResponse.data);
      }
      
      setHouseImageError(null);
    } catch (err) {
      console.error('Failed to fetch house image:', err);
      let errorMsg = 'Failed to load image';
      if (err.response) {
        console.error('Response status:', err.response.status);
        const detail = err.response.data?.detail ?? err.response.data;
        const detailStr = typeof detail === 'string' ? detail : JSON.stringify(detail);
        if (err.response.status === 404) {
          errorMsg = 'Image not found';
        } else if (err.response.status === 502) {
          errorMsg = detailStr ? `House image unavailable: ${detailStr}` : 'House image unavailable (check backend SMB or use local path)';
        } else if (err.response.status === 500) {
          errorMsg = detailStr || 'Server error loading image';
        } else {
          errorMsg = detailStr || `Error ${err.response.status}`;
        }
        console.error('Response data:', err.response.data);
      } else if (err.message) {
        errorMsg = err.message;
      }
      setHouseImageError(errorMsg);
      setHouseImageMetadata(null);
      if (houseImageUrlRef.current && houseImageUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(houseImageUrlRef.current);
      }
      houseImageUrlRef.current = null;
      setHouseImageUrl(null);
    } finally {
      setHouseImageLoading(false);
    }
  };

  useEffect(() => {
    fetchHomeAssistantEntities();
    const interval = setInterval(fetchHomeAssistantEntities, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchHouseImage();
    // Refresh every 10 minutes so new images from the share show up
    const interval = setInterval(fetchHouseImage, 10 * 60 * 1000);
    return () => {
      clearInterval(interval);
      // Cleanup blob URL on unmount
      if (houseImageUrlRef.current && houseImageUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(houseImageUrlRef.current);
      }
    };
  }, []);

  const fetchEnergyHistory = async () => {
    try {
      setEnergyHistoryLoading(true);
      // Calculate date range based on selected period
      const today = new Date();
      let fromDate = null;
      
      if (selectedPeriod === 'day') {
        // Last 7 days
        fromDate = new Date(today);
        fromDate.setDate(today.getDate() - 7);
      } else if (selectedPeriod === 'week') {
        // Last 4 weeks
        fromDate = new Date(today);
        fromDate.setDate(today.getDate() - 28);
      } else if (selectedPeriod === 'month') {
        // Last 3 months
        fromDate = new Date(today);
        fromDate.setMonth(today.getMonth() - 3);
      } else if (selectedPeriod === 'year') {
        // Last year
        fromDate = new Date(today);
        fromDate.setFullYear(today.getFullYear() - 1);
      }

      const params = {};
      if (fromDate) {
        params.from_date = fromDate.toISOString().split('T')[0];
      }
      params.to_date = today.toISOString().split('T')[0];

      const { data } = await api.get('/homeassistant/energy-history', { params });
      setEnergyHistory(data?.data || []);
    } catch (err) {
      console.error('Failed to fetch energy history:', err);
      setEnergyHistory([]);
    } finally {
      setEnergyHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchEnergyHistory();
  }, [selectedPeriod]);

  // Calculate moon phase (simplified calculation)
  const calculateMoonPhase = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    
    // Simple moon phase calculation (approximate)
    const daysSinceNewMoon = (year * 365.25 + month * 30.44 + day) % 29.53;
    const phase = daysSinceNewMoon / 29.53;
    
    if (phase < 0.03) return { name: 'New Moon', icon: '🌑', illumination: 0 };
    if (phase < 0.22) return { name: 'Waxing Crescent', icon: '🌒', illumination: phase * 100 };
    if (phase < 0.28) return { name: 'First Quarter', icon: '🌓', illumination: 50 };
    if (phase < 0.47) return { name: 'Waxing Gibbous', icon: '🌔', illumination: phase * 100 };
    if (phase < 0.53) return { name: 'Full Moon', icon: '🌕', illumination: 100 };
    if (phase < 0.72) return { name: 'Waning Gibbous', icon: '🌖', illumination: (1 - phase) * 100 };
    if (phase < 0.78) return { name: 'Last Quarter', icon: '🌗', illumination: 50 };
    return { name: 'Waning Crescent', icon: '🌘', illumination: (1 - phase) * 100 };
  };

  const moonPhase = calculateMoonPhase();

  // Format time helper
  const formatTime = (timeString) => {
    if (!timeString) return '—';
    try {
      const date = new Date(timeString);
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return timeString;
    }
  };

  // Format number helper
  const formatNumber = (value, decimals = 1) => {
    if (value === null || value === undefined) return '—';
    return Number(value).toFixed(decimals);
  };

  // Get weather condition icon based on condition string (HA)
  const getWeatherIcon = (condition) => {
    if (!condition) return Cloud;
    const cond = condition.toLowerCase();
    if (cond.includes('sun') || cond === 'clear' || cond === 'clear-day') return Sun;
    if (cond.includes('rain') || cond.includes('drizzle')) return CloudRain;
    if (cond.includes('snow') || cond.includes('sleet')) return CloudSnow;
    if (cond.includes('fog') || cond.includes('mist') || cond.includes('haze')) return CloudFog;
    if (cond.includes('thunder') || cond.includes('storm') || cond.includes('lightning')) return CloudLightning;
    if (cond.includes('cloud') || cond.includes('overcast')) return Cloud;
    return Cloud; // Default
  };

  // Weather from HA (condition for icon from weather.ksac; temp/humidity/wind from HP sensors)
  const weatherCondition = weatherData?.attributes?.condition || weatherData?.state || null;
  const WeatherIcon = getWeatherIcon(weatherCondition);
  const hasWeather = !!weatherData || !!outdoorTemperature || !!outdoorHumidity || !!outdoorWindSpeed || !!windDirection || !!windGust || !!rain24h || !!relativePressure;

  // Convert to kW helper (handles W to kW conversion)
  const toKW = (value, unit) => {
    if (value === null || value === undefined) return 0;
    const num = Number(value);
    if (unit === 'W' || unit === 'w') {
      return num / 1000; // Convert W to kW
    }
    return num; // Already in kW
  };

  // Extract energy values for power flow diagram (with safe null checks)
  const solarPowerKW = solarOutput?.state ? toKW(solarOutput.state, solarOutput.attributes?.unit_of_measurement) : 0;
  const batteryLevel = batteryData?.state ? (Number(batteryData.state) || 0) : 0;
  // Battery power: positive = charging, negative = discharging
  const batteryPowerKW = batteryPower?.state ? toKW(batteryPower.state, batteryPower.attributes?.unit_of_measurement) : 0;
  const gridPowerKW = gridData?.state ? toKW(gridData.state, gridData.attributes?.unit_of_measurement) : 0;
  const homeConsumptionKW = powerConsumption?.state ? toKW(powerConsumption.state, powerConsumption.attributes?.unit_of_measurement) : 0;

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      {/* Home Assistant connection status */}
      {haConfigured === false && (
        <section className="glass p-4 rounded-2xl border-l-4 border-amber-500/60 text-amber-200/90 text-sm">
          Home Assistant is not configured. Set <code className="bg-black/20 px-1 rounded">HOME_ASSISTANT_URL</code> and <code className="bg-black/20 px-1 rounded">HOME_ASSISTANT_TOKEN</code> in the backend environment to see live data.
        </section>
      )}
      {haError && (
        <section className="glass p-4 rounded-2xl border-l-4 border-red-500/60 text-red-200/90 text-sm">
          {haError}
        </section>
      )}

      {/* Section 1: HOME OVERVIEW */}
      <section className="glass p-8 rounded-3xl border-l-4 border-sky-500/50">
        <h2 className="text-lg font-bold mb-6 text-slate-100 flex items-center gap-2">
          <SunIcon className="w-5 h-5 text-sky-400" aria-hidden />
          HOME OVERVIEW
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Weather Card */}
          <div className="glass p-6 rounded-2xl border-l-4 border-sky-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Current Weather</h3>
              <Cloud className="w-5 h-5 text-sky-400" aria-hidden />
            </div>
            {hasWeather ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-4xl font-bold text-slate-100">
                      {outdoorTemperature != null
                        ? `${formatNumber(outdoorTemperature.state)} ${outdoorTemperature.attributes?.unit_of_measurement ?? '°F'}`
                        : '—'}
                    </div>
                    <div className="text-sm text-slate-400 mt-1">
                      {outdoorTemperature?.attributes?.friendly_name ?? weatherData?.attributes?.friendly_name ?? 'Weather'}
                    </div>
                  </div>
                  {weatherData && weatherCondition && (
                    <div className="flex-shrink-0 ml-4">
                      <WeatherIcon className="w-16 h-16 text-sky-400" aria-hidden />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>
                    <span className="text-slate-500">Humidity:</span>{' '}
                    {outdoorHumidity != null
                      ? `${formatNumber(outdoorHumidity.state)} ${outdoorHumidity.attributes?.unit_of_measurement ?? '%'}`
                      : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Wind:</span>{' '}
                    {outdoorWindSpeed != null
                      ? `${formatNumber(outdoorWindSpeed.state)} ${outdoorWindSpeed.attributes?.unit_of_measurement ?? 'mph'}`
                      : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Wind direction:</span>{' '}
                    {windDirection != null
                      ? `${formatNumber(windDirection.state)} ${windDirection.attributes?.unit_of_measurement ?? '°'}`.trim() || String(windDirection.state ?? '—')
                      : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Wind gust:</span>{' '}
                    {windGust != null
                      ? `${formatNumber(windGust.state)} ${windGust.attributes?.unit_of_measurement ?? 'mph'}`
                      : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">24h Rain:</span>{' '}
                    {rain24h != null
                      ? `${formatNumber(rain24h.state)} ${rain24h.attributes?.unit_of_measurement ?? 'in'}`.trim()
                      : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Relative pressure:</span>{' '}
                    {relativePressure != null
                      ? `${formatNumber(relativePressure.state)} ${relativePressure.attributes?.unit_of_measurement ?? 'inHg'}`.trim()
                      : '—'}
                  </div>
                </div>
                {weatherLastRefreshed && (
                  <div className="text-xs text-slate-500 pt-2 border-t border-white/5">
                    Updated {weatherLastRefreshed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-slate-500 text-sm">No weather data available</div>
                {weatherLastRefreshed && (
                  <div className="text-xs text-slate-500">
                    Last checked {weatherLastRefreshed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sun Data Card */}
          <div className="glass p-6 rounded-2xl border-l-4 border-amber-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Sun</h3>
              <Sun className="w-5 h-5 text-amber-400" aria-hidden />
            </div>
            {sunData || uvIndex || solarRadiation ? (
              <div className="space-y-3">
                {sunData && (
                  <>
                    <div className="text-lg font-semibold text-slate-100">
                      {sunData.state === 'above_horizon' ? 'Above Horizon' : 'Below Horizon'}
                    </div>
                    <div className="space-y-2 text-sm text-slate-400">
                      <div className="flex justify-between gap-4">
                        <span><span className="text-slate-500">Sunrise:</span> {formatTime(sunData.attributes?.next_rising)}</span>
                        <span><span className="text-slate-500">Sunset:</span> {formatTime(sunData.attributes?.next_setting)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Elevation:</span>{' '}
                        {formatNumber(sunData.attributes?.elevation)}°
                      </div>
                    </div>
                  </>
                )}
                <div className="space-y-2 text-sm text-slate-400">
                  <div>
                    <span className="text-slate-500">UV Index:</span>{' '}
                    {uvIndex != null
                      ? `${formatNumber(uvIndex.state)} ${uvIndex.attributes?.unit_of_measurement ?? ''}`.trim() || formatNumber(uvIndex.state)
                      : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Solar radiation:</span>{' '}
                    {solarRadiation != null
                      ? `${formatNumber(solarRadiation.state)} ${solarRadiation.attributes?.unit_of_measurement ?? 'W/m²'}`.trim()
                      : '—'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No sun data available</div>
            )}
          </div>

          {/* Moon Data Card */}
          <div className="glass p-6 rounded-2xl border-l-4 border-purple-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Moon</h3>
              <Moon className="w-5 h-5 text-purple-400" aria-hidden />
            </div>
            <div className="space-y-3">
              <div className="text-2xl mb-2">{moonPhase.icon}</div>
              <div className="text-lg font-semibold text-slate-100">{moonPhase.name}</div>
              <div className="text-sm text-slate-400">
                <span className="text-slate-500">Illumination:</span>{' '}
                {formatNumber(moonPhase.illumination, 0)}%
              </div>
            </div>
          </div>

          {/* House Image Card */}
          <div className="glass p-6 rounded-2xl border-l-4 border-emerald-500/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">House View</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchHouseImage()}
                  disabled={houseImageLoading}
                  className="p-1.5 rounded-lg text-emerald-400 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Refresh image"
                  aria-label="Refresh house image"
                >
                  <RefreshCw className={`w-4 h-4 ${houseImageLoading ? 'animate-spin' : ''}`} aria-hidden />
                </button>
                <Home className="w-5 h-5 text-emerald-400" aria-hidden />
              </div>
            </div>
            {houseImageUrl ? (
              <div className="space-y-2">
                <img
                  src={houseImageUrl}
                  alt="Latest house view"
                  className="w-full h-auto rounded-lg object-cover max-h-64"
                  onError={(e) => {
                    console.error('Image load error:', e);
                    setHouseImageUrl(null);
                    setHouseImageError('Image failed to load');
                  }}
                />
                <div className="text-xs text-slate-400 text-center space-y-1">
                  <div>Latest image from Home Assistant</div>
                  {houseImageMetadata && (
                    <div className="text-slate-500">
                      {houseImageMetadata.date_from_filename ? (() => {
                        // Parse date string as local date (YYYY-MM-DD format)
                        const [year, month, day] = houseImageMetadata.date_from_filename.split('-').map(Number);
                        const dateFromFilename = new Date(year, month - 1, day);
                        return (
                          <>
                            {dateFromFilename.toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                            {' • '}
                          </>
                        );
                      })() : null}
                      {(() => {
                        // Parse the ISO datetime string (backend sends UTC with 'Z' suffix)
                        // JavaScript automatically converts UTC to user's local timezone
                        const modifiedDate = new Date(houseImageMetadata.modified_datetime);
                        // Display in user's local timezone
                        return modifiedDate.toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        });
                      })()}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm flex items-center justify-center h-32">
                <div className="text-center">
                  <div>{houseImageError || 'No image available'}</div>
                  {houseImageError && (
                    <div className="text-xs mt-1 text-red-400">Check browser console for details</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Map Card - OpenStreetMap embed centered on house */}
          <div className="glass p-6 rounded-2xl border-l-4 border-blue-500/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Location</h3>
              <MapPin className="w-5 h-5 text-blue-400" aria-hidden />
            </div>
            <div className="space-y-2">
              {/* bbox = min_lon, min_lat, max_lon, max_lat - centered on 38.41729588, -121.44286712 */}
              <div className="rounded-lg overflow-hidden border border-white/10 aspect-[4/3] max-h-64">
                <iframe
                  title="Map showing 5058 Willow Vale Way, Elk Grove, CA 95758"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=-121.4462%2C38.4148%2C-121.4395%2C38.4198&layer=mapnik&marker=38.41729588%2C-121.44286712"
                  className="w-full h-full min-h-[240px] border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <div className="text-xs text-slate-400 text-center space-y-1">
                <div className="text-slate-300 font-medium">5058 Willow Vale Way</div>
                <div className="text-slate-500">Elk Grove, CA 95758</div>
                <a
                  href="https://www.google.com/maps/search/5058+Willow+Vale+Way,+Elk+Grove,+CA+95758"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 text-xs underline"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>
          </div>

          {/* Weather Radar Card - Windy.com embed centered on Elk Grove */}
          <div className="glass p-6 rounded-2xl border-l-4 border-cyan-500/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Weather Radar</h3>
              <CloudRain className="w-5 h-5 text-cyan-400" aria-hidden />
            </div>
            <div className="space-y-2">
              <div className="rounded-lg overflow-hidden border border-white/10 aspect-[4/3] max-h-64">
                <iframe
                  title="Weather radar for Elk Grove, CA area"
                  src="https://embed.windy.com/embed.html?lat=38.4173&lon=-121.4429&zoom=9&level=surface&overlay=radar&product=radar&menu=&message=&marker=&calendar=&type=map&location=coordinates&detail=&detailLat=38.4173&detailLon=-121.4429&metricWind=default&metricTemp=default&metricRain=default"
                  className="w-full h-full min-h-[240px] border-0"
                  loading="lazy"
                />
              </div>
              <div className="text-xs text-slate-400 text-center">
                <a
                  href="https://www.windy.com/?38.417,-121.443,9,radar"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-400 hover:text-cyan-300 underline"
                >
                  Open full radar on Windy.com
                </a>
              </div>
            </div>
          </div>

          {/* Upstairs - temperature & humidity */}
          <div className="glass p-6 rounded-2xl border-l-4 border-rose-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Upstairs</h3>
              <Thermometer className="w-5 h-5 text-rose-400" aria-hidden />
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Thermometer className="w-4 h-4 text-rose-400/80" aria-hidden />
                <span className="text-slate-500">Temperature:</span>{' '}
                {upstairsTemperature != null
                  ? `${formatNumber(upstairsTemperature.state)} ${upstairsTemperature.attributes?.unit_of_measurement ?? '°F'}`
                  : '—'}
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Droplets className="w-4 h-4 text-rose-400/80" aria-hidden />
                <span className="text-slate-500">Humidity:</span>{' '}
                {upstairsHumidity != null
                  ? `${formatNumber(upstairsHumidity.state)} ${upstairsHumidity.attributes?.unit_of_measurement ?? '%'}`
                  : '—'}
              </div>
              {upstairsTemperature == null && upstairsHumidity == null && (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>
          </div>

          {/* Downstairs - temperature & humidity */}
          <div className="glass p-6 rounded-2xl border-l-4 border-teal-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Downstairs</h3>
              <Thermometer className="w-5 h-5 text-teal-400" aria-hidden />
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Thermometer className="w-4 h-4 text-teal-400/80" aria-hidden />
                <span className="text-slate-500">Temperature:</span>{' '}
                {downstairsTemperature != null
                  ? `${formatNumber(downstairsTemperature.state)} ${downstairsTemperature.attributes?.unit_of_measurement ?? '°F'}`
                  : '—'}
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Droplets className="w-4 h-4 text-teal-400/80" aria-hidden />
                <span className="text-slate-500">Humidity:</span>{' '}
                {downstairsHumidity != null
                  ? `${formatNumber(downstairsHumidity.state)} ${downstairsHumidity.attributes?.unit_of_measurement ?? '%'}`
                  : '—'}
              </div>
              {downstairsTemperature == null && downstairsHumidity == null && (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: ELECTRIC VEHICLE */}
      <section className="glass p-8 rounded-3xl border-l-4 border-cyan-500/50">
        <h2 className="text-lg font-bold mb-6 text-slate-100 flex items-center gap-2">
          <Car className="w-5 h-5 text-cyan-400" aria-hidden />
          ELECTRIC VEHICLE
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Q-Tesla battery card: HA sensor.q_tesla_battery_level */}
          <div className="glass p-6 rounded-2xl border-l-4 border-cyan-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Q-Tesla Battery</h3>
              <Battery className="w-5 h-5 text-cyan-400" aria-hidden />
            </div>
            {evBatteryLevel != null ? (
              <div className="space-y-1">
                <div className="text-3xl font-bold text-slate-100">
                  {typeof evBatteryLevel.state === 'number' || typeof evBatteryLevel.state === 'string'
                    ? `${formatNumber(evBatteryLevel.state, 0)}${evBatteryLevel.attributes?.unit_of_measurement ?? '%'}`
                    : String(evBatteryLevel.state ?? '—')}
                </div>
                <div className="text-xs text-slate-400">
                  {evBatteryLevel.attributes?.friendly_name ?? 'Q-Tesla battery'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No Q-Tesla battery data</div>
            )}
          </div>

          {/* EV Charging State: HA sensor.q_tesla_charging */}
          <div className="glass p-6 rounded-2xl border-l-4 border-amber-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Charging State</h3>
              <Plug className="w-5 h-5 text-amber-400" aria-hidden />
            </div>
            {evChargingStatus != null ? (
              <div className="space-y-1">
                <div className={`text-xl font-semibold ${(evChargingStatus.state && String(evChargingStatus.state).toLowerCase() === 'charging') || evChargingStatus.state === 'on' ? 'text-amber-400' : 'text-slate-100'}`}>
                  {evChargingStatus.state != null ? String(evChargingStatus.state) : '—'}
                </div>
                <div className="text-xs text-slate-400">
                  {evChargingStatus.attributes?.friendly_name ?? 'Charging state'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No charging state</div>
            )}
          </div>

          {/* EV Range */}
          <div className="glass p-6 rounded-2xl border-l-4 border-green-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Est. Range</h3>
              <Gauge className="w-5 h-5 text-green-400" aria-hidden />
            </div>
            {evRange != null ? (
              <div className="space-y-1">
                <div className="text-3xl font-bold text-slate-100">
                  {typeof evRange.state === 'number' || typeof evRange.state === 'string'
                    ? `${formatNumber(evRange.state)} ${evRange.attributes?.unit_of_measurement ?? 'mi'}`
                    : String(evRange.state ?? '—')}
                </div>
                <div className="text-xs text-slate-400">
                  {evRange.attributes?.friendly_name ?? 'Estimated range'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No range data</div>
            )}
          </div>

          {/* EV Charging Rate */}
          <div className="glass p-6 rounded-2xl border-l-4 border-yellow-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Charging Rate</h3>
              <Zap className="w-5 h-5 text-yellow-400" aria-hidden />
            </div>
            {evChargingRate != null ? (
              <div className="space-y-1">
                <div className="text-2xl font-bold text-slate-100">
                  {typeof evChargingRate.state === 'number' || typeof evChargingRate.state === 'string'
                    ? `${formatNumber(evChargingRate.state)} ${evChargingRate.attributes?.unit_of_measurement ?? 'kW'}`
                    : String(evChargingRate.state ?? '—')}
                </div>
                <div className="text-xs text-slate-400">
                  {evChargingRate.attributes?.friendly_name ?? 'Charging power'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No charging rate</div>
            )}
          </div>

          {/* EV Time to Full */}
          <div className="glass p-6 rounded-2xl border-l-4 border-blue-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Time to Full</h3>
              <Clock className="w-5 h-5 text-blue-400" aria-hidden />
            </div>
            {evTimeToFull != null ? (
              <div className="space-y-1">
                <div className="text-2xl font-bold text-slate-100">
                  {evTimeToFull.state != null && evTimeToFull.state !== 'unknown' && evTimeToFull.state !== 'unavailable'
                    ? String(evTimeToFull.state)
                    : '—'}
                </div>
                <div className="text-xs text-slate-400">
                  {evTimeToFull.attributes?.friendly_name ?? 'Time remaining'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No time estimate</div>
            )}
          </div>

          {/* EV Location */}
          <div className="glass p-6 rounded-2xl border-l-4 border-indigo-400/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">Location</h3>
              <MapPin className="w-5 h-5 text-indigo-400" aria-hidden />
            </div>
            {evLocation != null ? (
              <div className="space-y-1">
                <div className="text-xl font-semibold text-slate-100 capitalize">
                  {evLocation.state?.replace(/_/g, ' ') ?? '—'}
                </div>
                <div className="text-xs text-slate-400">
                  {evLocation.attributes?.friendly_name ?? 'Vehicle location'}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">No location data</div>
            )}
          </div>
        </div>
      </section>

      {/* Section 3: ENERGY */}
      <section className="glass p-8 rounded-3xl border-l-4 border-emerald-500/60">
        <h2 className="text-lg font-bold mb-6 text-slate-100 flex items-center gap-2">
          <Zap className="w-5 h-5 text-emerald-400" aria-hidden />
          ENERGY
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Energy Cards - Stacked vertically */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {/* Home Load Card */}
            <div className="glass p-6 rounded-2xl border-l-4 border-orange-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Home Load</h3>
                <Activity className="w-4 h-4 text-orange-400" aria-hidden />
              </div>
              {powerConsumption ? (
                <div className="space-y-2">
                  <div className="text-3xl font-bold text-slate-100">
                    {formatNumber(powerConsumption.state)} kW
                  </div>
                  <div className="text-xs text-slate-400">
                    {powerConsumption.attributes?.friendly_name || 'Home load'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Solar Output Card */}
            <div className="glass p-6 rounded-2xl border-l-4 border-yellow-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Solar Output</h3>
                <SunIcon className="w-4 h-4 text-yellow-400" aria-hidden />
              </div>
              {solarOutput ? (
                <div className="space-y-2">
                  <div className="text-3xl font-bold text-slate-100">
                    {formatNumber(solarOutput.state)} kW
                  </div>
                  <div className="text-xs text-slate-400">
                    {solarOutput.attributes?.friendly_name || 'Solar'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Battery Card - Powerwall Charge % */}
            <div className="glass p-6 rounded-2xl border-l-4 border-cyan-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Powerwall Charge %</h3>
                <Battery className="w-4 h-4 text-cyan-400" aria-hidden />
              </div>
              {batteryData ? (
                <div className="space-y-2">
                  <div className="text-3xl font-bold text-slate-100">
                    {formatNumber(batteryData.state)}%
                  </div>
                  <div className="text-xs text-slate-400">
                    {batteryData.attributes?.friendly_name || 'Powerwall Charge %'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Grid Power Card */}
            <div className="glass p-6 rounded-2xl border-l-4 border-sky-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Grid power (kW)</h3>
                <Zap className="w-4 h-4 text-sky-400" aria-hidden />
              </div>
              {gridData ? (
                <div className="space-y-2">
                  <div className="text-3xl font-bold text-slate-100">
                    {formatNumber(gridData.state)} kW
                  </div>
                  <div className="text-xs text-slate-400">
                    {gridData.attributes?.friendly_name || 'Grid power'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>
          </div>

          {/* Power Flow Diagram - Wider */}
          <div className="lg:col-span-3 glass p-4 rounded-2xl border border-emerald-500/30">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Power Flow</h3>
            <PowerFlowDiagram
              solarPower={solarPowerKW}
              batteryPower={batteryPowerKW}
              batteryLevel={batteryLevel}
              gridPower={gridPowerKW}
              homeConsumption={homeConsumptionKW}
            />
          </div>
        </div>
      </section>

      {/* Section 4: USAGE STATISTICS */}
      <section className="glass p-8 rounded-3xl border-l-4 border-purple-500/60">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-400" aria-hidden />
            USAGE STATISTICS
          </h2>
          <div className="flex gap-2">
            {['day', 'week', 'month', 'year'].map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setSelectedPeriod(period)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  selectedPeriod === period
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/10'
                }`}
              >
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </button>
            ))}
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Graph cards - stacked vertically */}
          <div className="lg:col-span-2 space-y-6">
            {/* Consumption Graph */}
            <div className="glass p-6 rounded-2xl border border-purple-500/30">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">
                Consumption Over Time
              </h3>
              <div className="h-48">
                {energyHistoryLoading ? (
                  <div className="h-full flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                  </div>
                ) : energyHistory.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <div className="text-center text-slate-500 text-sm">
                      No historical data available
                      <br />
                      <span className="text-xs text-slate-600">Data will appear after daily snapshots are recorded</span>
                    </div>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={energyHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="date"
                        stroke="#94a3b8"
                        style={{ fontSize: '11px' }}
                        tickFormatter={(value) => {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        }}
                      />
                      <YAxis
                        stroke="#94a3b8"
                        style={{ fontSize: '11px' }}
                        label={{ value: 'kWh', angle: -90, position: 'insideLeft', style: { fill: '#94a3b8', fontSize: '11px' } }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#e2e8f0',
                        }}
                        labelFormatter={(value) => {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        }}
                        formatter={(value) => {
                          return value != null ? [`${Number(value).toFixed(1)} kWh`, 'Usage'] : ['N/A', 'Usage'];
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="usage_kwh"
                        stroke="#a855f7"
                        strokeWidth={2}
                        dot={{ fill: '#a855f7', r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Electricity Cost Over Time Graph */}
            <div className="glass p-6 rounded-2xl border border-purple-500/30">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">
                Electricity Cost Over Time
              </h3>
              <div className="h-48">
                {energyHistoryLoading ? (
                  <div className="h-full flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                  </div>
                ) : energyHistory.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <div className="text-center text-slate-500 text-sm">
                      No historical data available
                      <br />
                      <span className="text-xs text-slate-600">Data will appear after daily snapshots are recorded</span>
                    </div>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={energyHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="date"
                        stroke="#94a3b8"
                        style={{ fontSize: '11px' }}
                        tickFormatter={(value) => {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        }}
                      />
                      <YAxis
                        stroke="#94a3b8"
                        style={{ fontSize: '11px' }}
                        label={{ value: '$', angle: -90, position: 'insideLeft', style: { fill: '#94a3b8', fontSize: '11px' } }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '6px',
                          color: '#e2e8f0',
                        }}
                        labelFormatter={(value) => {
                          const date = new Date(value);
                          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        }}
                        formatter={(value) => {
                          return value != null ? [`$${Number(value).toFixed(2)}`, 'Cost'] : ['N/A', 'Cost'];
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="cost_usd"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={{ fill: '#10b981', r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {/* Cost Card */}
            <div className="glass p-6 rounded-2xl border-l-4 border-purple-400/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Energy Cost</h3>
                <DollarSign className="w-4 h-4 text-purple-400" aria-hidden />
              </div>
              <div className="space-y-4">
                <div>
                  <div className="text-2xl font-bold text-slate-100">$—</div>
                  <div className="text-xs text-slate-400">Today</div>
                </div>
                <div className="pt-4 border-t border-white/10">
                  <div className="text-lg font-semibold text-slate-100">$—</div>
                  <div className="text-xs text-slate-400">This {selectedPeriod}</div>
                </div>
              </div>
            </div>

            {/* Total Daily Solar Production - Envoy from HA */}
            <div className="glass p-6 rounded-2xl border-l-4 border-amber-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Total Daily Solar Production</h3>
                <Sun className="w-4 h-4 text-amber-400" aria-hidden />
              </div>
              {solarProductionToday != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {typeof solarProductionToday.state === 'number' || typeof solarProductionToday.state === 'string'
                      ? `${Number(solarProductionToday.state).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${solarProductionToday.attributes?.unit_of_measurement ?? 'kWh'}`
                      : String(solarProductionToday.state ?? '—')}
                  </div>
                  <div className="text-xs text-slate-400">
                    {solarProductionToday.attributes?.friendly_name ?? 'Energy production today'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Current Solar Production - HA sensor.solar_power */}
            <div className="glass p-6 rounded-2xl border-l-4 border-yellow-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Current Solar Production</h3>
                <Sun className="w-4 h-4 text-yellow-400" aria-hidden />
              </div>
              {currentSolarProduction != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {typeof currentSolarProduction.state === 'number' || typeof currentSolarProduction.state === 'string'
                      ? `${Number(currentSolarProduction.state).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${currentSolarProduction.attributes?.unit_of_measurement ?? 'W'}`
                      : String(currentSolarProduction.state ?? '—')}
                  </div>
                  <div className="text-xs text-slate-400">
                    {currentSolarProduction.attributes?.friendly_name ?? 'Solar power'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Electric Cost Current Month card - SMUD from HA */}
            <div className="glass p-6 rounded-2xl border-l-4 border-emerald-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Electric Cost Current Month</h3>
                <DollarSign className="w-4 h-4 text-emerald-400" aria-hidden />
              </div>
              {electricCostCurrentMonth != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {typeof electricCostCurrentMonth.state === 'number' || typeof electricCostCurrentMonth.state === 'string'
                      ? `$${Number(electricCostCurrentMonth.state).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : `$${String(electricCostCurrentMonth.state ?? '—')}`}
                  </div>
                  <div className="text-xs text-slate-400">
                    {electricCostCurrentMonth.attributes?.friendly_name ?? 'Bill electric cost to date'}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Projected monthly electric cost - SMUD from HA */}
            <div className="glass p-6 rounded-2xl border-l-4 border-amber-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Projected Monthly Electric Cost</h3>
                <DollarSign className="w-4 h-4 text-amber-400" aria-hidden />
              </div>
              {projectedMonthlyCost != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {typeof projectedMonthlyCost.state === 'number' || typeof projectedMonthlyCost.state === 'string'
                      ? `$${Number(projectedMonthlyCost.state).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : String(projectedMonthlyCost.state ?? '—')}
                  </div>
                  <div className="text-xs text-slate-400">Forecasted cost this month</div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Monthly electric usage to date - SMUD from HA */}
            <div className="glass p-6 rounded-2xl border-l-4 border-sky-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Monthly Electric Usage to Date</h3>
                <Activity className="w-4 h-4 text-sky-400" aria-hidden />
              </div>
              {monthlyUsageToDate != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {typeof monthlyUsageToDate.state === 'number' || typeof monthlyUsageToDate.state === 'string'
                      ? `${Number(monthlyUsageToDate.state).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${monthlyUsageToDate.attributes?.unit_of_measurement ?? 'kWh'}`
                      : String(monthlyUsageToDate.state ?? '—')}
                  </div>
                  <div className="text-xs text-slate-400">Usage so far this month</div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>

            {/* Projected monthly electric usage - SMUD from HA */}
            <div className="glass p-6 rounded-2xl border-l-4 border-indigo-500/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Projected Monthly Electric Usage</h3>
                <Activity className="w-4 h-4 text-indigo-400" aria-hidden />
              </div>
              {projectedMonthlyUsage != null ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-slate-100">
                    {typeof projectedMonthlyUsage.state === 'number' || typeof projectedMonthlyUsage.state === 'string'
                      ? `${Number(projectedMonthlyUsage.state).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${projectedMonthlyUsage.attributes?.unit_of_measurement ?? 'kWh'}`
                      : String(projectedMonthlyUsage.state ?? '—')}
                  </div>
                  <div className="text-xs text-slate-400">Forecasted usage this month</div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No data</div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
