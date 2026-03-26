/* ============================================
   HEAT INDEX DASHBOARD — APPLICATION LOGIC
   โรงแยกก๊าซ ปตท. ระยอง
   ============================================ */

// ===== CONFIGURATION =====
const CONFIG = {
  // พิกัดจังหวัดระยอง (Map Ta Phut Industrial Area)
  LAT: 12.7100,
  LON: 101.1478,
  // Open-Meteo API base
  API_BASE: 'https://api.open-meteo.com/v1/forecast',
  // Auto-refresh interval (ms) — 15 minutes
  REFRESH_INTERVAL: 15 * 60 * 1000,
  // Timezone
  TIMEZONE: 'Asia/Bangkok',
};

// ===== THAI DAY NAMES =====
const THAI_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์'];
const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const THAI_MONTHS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];

// ===== WEATHER CODE → DESCRIPTION (THAI) =====
const WEATHER_DESCRIPTIONS = {
  0: { text: 'ท้องฟ้าแจ่มใส', icon: '☀️' },
  1: { text: 'ส่วนใหญ่แจ่มใส', icon: '🌤️' },
  2: { text: 'มีเมฆบางส่วน', icon: '⛅' },
  3: { text: 'มีเมฆมาก', icon: '☁️' },
  45: { text: 'หมอก', icon: '🌫️' },
  48: { text: 'หมอกแข็ง', icon: '🌫️' },
  51: { text: 'ฝนละอองเบา', icon: '🌦️' },
  53: { text: 'ฝนละอองปานกลาง', icon: '🌦️' },
  55: { text: 'ฝนละอองหนัก', icon: '🌧️' },
  61: { text: 'ฝนเบา', icon: '🌧️' },
  63: { text: 'ฝนปานกลาง', icon: '🌧️' },
  65: { text: 'ฝนหนัก', icon: '🌧️' },
  71: { text: 'หิมะตกเบา', icon: '🌨️' },
  73: { text: 'หิมะตกปานกลาง', icon: '🌨️' },
  75: { text: 'หิมะตกหนัก', icon: '🌨️' },
  80: { text: 'ฝนตกเป็นช่วงเบา', icon: '🌦️' },
  81: { text: 'ฝนตกเป็นช่วงปานกลาง', icon: '🌧️' },
  82: { text: 'ฝนตกเป็นช่วงหนัก', icon: '⛈️' },
  95: { text: 'พายุฝนฟ้าคะนอง', icon: '⛈️' },
  96: { text: 'พายุฝนฟ้าคะนองร่วมลูกเห็บเบา', icon: '⛈️' },
  99: { text: 'พายุฝนฟ้าคะนองร่วมลูกเห็บหนัก', icon: '⛈️' },
};

// ===== WIND DIRECTION → THAI =====
function getWindDirectionThai(degrees) {
  if (degrees == null) return '--';
  const dirs = ['เหนือ', 'ตอ.เหนือ', 'ตะวันออก', 'ตอ.ใต้', 'ใต้', 'ตก.ใต้', 'ตะวันตก', 'ตก.เหนือ'];
  const idx = Math.round(degrees / 45) % 8;
  return dirs[idx];
}

// ===== HEAT INDEX CALCULATION (Rothfusz Regression — NOAA Standard) =====
function calculateHeatIndex(tempC, humidity) {
  // Heat Index is only meaningful when temp >= 27°C (80°F)
  if (tempC < 27) return tempC;

  // Convert to Fahrenheit for the formula
  const T = (tempC * 9 / 5) + 32;
  const R = humidity;

  // Simple approximation first
  let HI = 0.5 * (T + 61.0 + (T - 68.0) * 1.2 + R * 0.094);

  if (HI >= 80) {
    // Full Rothfusz regression
    HI = -42.379
      + 2.04901523 * T
      + 10.14333127 * R
      - 0.22475541 * T * R
      - 0.00683783 * T * T
      - 0.05481717 * R * R
      + 0.00122874 * T * T * R
      + 0.00085282 * T * R * R
      - 0.00000199 * T * T * R * R;

    // Adjustments
    if (R < 13 && T >= 80 && T <= 112) {
      HI -= ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    }
    if (R > 85 && T >= 80 && T <= 87) {
      HI += ((R - 85) / 10) * ((87 - T) / 5);
    }
  }

  // Convert back to Celsius
  return (HI - 32) * 5 / 9;
}

// ===== HEAT LEVEL CLASSIFICATION =====
function getHeatLevel(heatIndexC) {
  if (heatIndexC < 27) return {
    key: 'normal',
    label: 'ปกติ',
    icon: '✅',
    color: 'var(--level-normal)',
    cssClass: 'level-normal',
  };
  if (heatIndexC < 32) return {
    key: 'caution',
    label: 'ระวัง',
    icon: '⚠️',
    color: 'var(--level-caution)',
    cssClass: 'level-caution',
  };
  if (heatIndexC < 41) return {
    key: 'warning',
    label: 'เฝ้าระวัง',
    icon: '🔶',
    color: 'var(--level-warning)',
    cssClass: 'level-warning',
  };
  if (heatIndexC < 54) return {
    key: 'danger',
    label: 'อันตราย',
    icon: '🔴',
    color: 'var(--level-danger)',
    cssClass: 'level-danger',
  };
  return {
    key: 'extreme',
    label: 'อันตรายมาก',
    icon: '☠️',
    color: 'var(--level-extreme)',
    cssClass: 'level-extreme',
  };
}

// ===== RECOMMENDATIONS DATA =====
function getRecommendations(level) {
  const data = {
    normal: {
      impacts: [
        'ไม่มีความเสี่ยงจากความร้อน',
        'ร่างกายสามารถระบายความร้อนได้ตามปกติ',
      ],
      prevention: [
        'ปฏิบัติงานได้ตามปกติ',
        'ดื่มน้ำอย่างน้อย 1-2 ลิตร/ชั่วโมง ขณะทำงานกลางแจ้ง',
        'สวมหมวกนิรภัยที่มีบังแดดเมื่อทำงานกลางแจ้ง',
      ],
      workRest: {
        label: 'ตารางพัก/ทำงาน',
        value: 'ทำงานต่อเนื่องได้ตามปกติ',
        detail: 'พักตามตารางปกติของโรงแยกก๊าซ',
      },
    },
    caution: {
      impacts: [
        'อาจเกิดอาการอ่อนเพลียจากความร้อน (Heat Fatigue)',
        'ประสิทธิภาพการทำงานอาจลดลงเมื่อสัมผัสความร้อนเป็นเวลานาน',
        'ผู้ที่ไม่คุ้นชินกับสภาพอากาศร้อนมีความเสี่ยงสูงขึ้น',
      ],
      prevention: [
        'ดื่มน้ำเปล่าทุก 30 นาที อย่างน้อย 250 มล.',
        'พักในที่ร่มหรือห้องปรับอากาศทุก 2 ชั่วโมง (ครั้งละ 10-15 นาที)',
        'สวมเสื้อผ้าสีอ่อน ระบายอากาศได้ดี ภายใต้ชุด PPE',
        'หลีกเลี่ยงเครื่องดื่มที่มีคาเฟอีนและแอลกอฮอล์',
        'ผู้ที่เพิ่งเริ่มงาน ต้องค่อยๆ ปรับตัว (Acclimatization) 7-14 วัน',
      ],
      workRest: {
        label: 'ตารางพัก/ทำงาน',
        value: 'ทำงาน 50 นาที / พัก 10 นาที',
        detail: 'สำหรับงานหนักกลางแจ้ง เช่น งานซ่อมบำรุงท่อ, งานเชื่อม',
      },
    },
    warning: {
      impacts: [
        'เสี่ยงเกิดตะคริวจากความร้อน (Heat Cramps)',
        'อาจเกิดอาการเพลียแดด (Heat Exhaustion): คลื่นไส้ เวียนศีรษะ อ่อนแรง',
        'การตัดสินใจและสมาธิลดลง — เพิ่มความเสี่ยงอุบัติเหตุในพื้นที่โรงแยกก๊าซ',
        'ผู้ที่มีโรคประจำตัว (หัวใจ, ความดัน) มีความเสี่ยงสูง',
      ],
      prevention: [
        'ดื่มน้ำทุก 15-20 นาที อย่างน้อย 200-300 มล.',
        'พักในที่ร่มทุก 1 ชั่วโมง (ครั้งละ 15-20 นาที)',
        'หลีกเลี่ยงงานกลางแจ้งช่วง 11:00-15:00 น.',
        'จัดระบบเพื่อนคู่หู (Buddy System) เฝ้าดูแลอาการซึ่งกันและกัน',
        'เตรียมผ้าเย็น ถุงแพ็คเย็น ที่จุดพักงาน',
        'ผู้ควบคุมงานต้องหมั่นสังเกตอาการผิดปกติของผู้ปฏิบัติงาน',
        'งดใช้อุปกรณ์ PPE ที่ไม่ระบายอากาศเกินจำเป็น (ปรึกษา Safety Officer)',
      ],
      workRest: {
        label: 'ตารางพัก/ทำงาน',
        value: 'ทำงาน 45 นาที / พัก 15 นาที',
        detail: 'งานเบา: 50/10 | งานหนัก: 30/30 — ในพื้นที่เปิดโล่ง',
      },
    },
    danger: {
      impacts: [
        '⚠️ เสี่ยงสูงต่อโรคลมแดด (Heat Stroke) — อาจเป็นอันตรายถึงชีวิต',
        'อุณหภูมิร่างกายอาจสูงเกิน 40°C ทำให้อวัยวะภายในเสียหาย',
        'อาการ: สับสน ชัก หมดสติ ผิวหนังร้อนแดงแห้ง',
        'ประสิทธิภาพการทำงานลดลงอย่างมาก — อันตรายอย่างยิ่งในพื้นที่มีสารเคมี',
      ],
      prevention: [
        '🚨 ลดเวลาทำงานกลางแจ้งลง 50%',
        'ดื่มน้ำทุก 15 นาที อย่างน้อย 250 มล.',
        'พักในห้องปรับอากาศทุก 30 นาที (ครั้งละ 20-30 นาที)',
        'ต้องมี Safety Officer/ผู้เฝ้าระวังประจำจุดงานตลอดเวลา',
        'เลื่อนงานที่ไม่เร่งด่วนออกไป หรือทำในช่วงเช้าตรู่/หัวค่ำ',
        'เตรียมชุดปฐมพยาบาลความร้อน (Ice packs, น้ำเย็น, ผ้าเย็น) ทุกจุด',
        'ฝึกซ้อมการช่วยเหลือผู้ป่วยลมแดดให้ทีมงานทุกคน',
        'แจ้งหน่วยพยาบาลโรงแยกก๊าซให้เตรียมพร้อม',
      ],
      workRest: {
        label: 'ตารางพัก/ทำงาน',
        value: 'ทำงาน 30 นาที / พัก 30 นาที',
        detail: 'งานหนัก: ทำงาน 15 นาที / พัก 45 นาที — เฉพาะงานจำเป็นเร่งด่วน',
      },
    },
    extreme: {
      impacts: [
        '☠️ เสี่ยงสูงมากต่อโรคลมแดด — อาจเสียชีวิตได้',
        'ร่างกายไม่สามารถระบายความร้อนได้อีกต่อไป',
        'แม้คนที่แข็งแรงก็มีความเสี่ยงสูงมาก',
        'อันตรายร้ายแรงต่อสุขภาพภายในไม่กี่นาทีของการสัมผัส',
      ],
      prevention: [
        '🛑 หยุดงานกลางแจ้งทั้งหมดทันที',
        'อพยพผู้ปฏิบัติงานทุกคนเข้าที่ร่ม/ห้องปรับอากาศ',
        'อนุญาตเฉพาะงานในอาคารที่มีระบบปรับอากาศเท่านั้น',
        'เปิดศูนย์ปฐมพยาบาลฉุกเฉิน',
        'แจ้งผู้บริหารโรงแยกก๊าซและทีม Safety ทันที',
        'ตรวจสอบสุขภาพผู้ปฏิบัติงานทุกคนก่อนอนุญาตให้กลับเข้าพื้นที่',
      ],
      workRest: {
        label: 'ตารางพัก/ทำงาน',
        value: 'หยุดงานกลางแจ้งทั้งหมด',
        detail: 'อนุญาตเฉพาะงานในร่มที่มีระบบปรับอากาศเท่านั้น',
      },
    },
  };
  return data[level] || data.normal;
}

// ===== RENDER RECOMMENDATIONS =====
function renderRecommendations(levelKey) {
  const rec = getRecommendations(levelKey);
  const panel = document.getElementById('recommendationsPanel');
  const content = document.getElementById('recContent');

  // Update panel border class
  panel.className = 'card recommendations fade-in fade-in-delay-2 level-' + levelKey;

  content.innerHTML = `
    <div class="rec-section">
      <p class="rec-section__title impact">⚠️ ผลกระทบต่อสุขภาพ</p>
      <ul class="rec-list">
        ${rec.impacts.map(i => `<li>${i}</li>`).join('')}
      </ul>
    </div>
    <div class="rec-section">
      <p class="rec-section__title prevention">✅ มาตรการป้องกัน</p>
      <ul class="rec-list">
        ${rec.prevention.map(p => `<li>${p}</li>`).join('')}
      </ul>
    </div>
    <div class="rec-section">
      <p class="rec-section__title work-rest">⏰ ${rec.workRest.label}</p>
      <div class="work-rest-schedule">
        <div>
          <div class="work-rest-schedule__value">${rec.workRest.value}</div>
          <div class="work-rest-schedule__label">${rec.workRest.detail}</div>
        </div>
      </div>
    </div>
  `;
}

// ===== FETCH WEATHER DATA =====
async function fetchWeatherData() {
  const params = new URLSearchParams({
    latitude: CONFIG.LAT,
    longitude: CONFIG.LON,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m',
    hourly: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code,relative_humidity_2m_mean,wind_speed_10m_max,uv_index_max',
    timezone: CONFIG.TIMEZONE,
    forecast_days: 7,
  });

  const url = `${CONFIG.API_BASE}?${params}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  return response.json();
}

// ===== UPDATE CLOCK =====
function updateClock() {
  const now = new Date();
  const options = {
    timeZone: CONFIG.TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  };
  const timeStr = now.toLocaleTimeString('th-TH', options);

  const dateOptions = {
    timeZone: CONFIG.TIMEZONE,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  const dateStr = now.toLocaleDateString('th-TH', dateOptions);

  document.getElementById('currentTime').textContent = `${dateStr} ${timeStr}`;
}

// ===== UPDATE DASHBOARD =====
let weeklyChartInstance = null;

async function updateDashboard() {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  try {
    statusDot.className = 'status-dot loading';
    statusText.textContent = 'กำลังอัปเดต...';

    const data = await fetchWeatherData();

    // --- Current Weather ---
    const current = data.current;
    const temp = current.temperature_2m;
    const humidity = current.relative_humidity_2m;
    const heatIndex = calculateHeatIndex(temp, humidity);
    const level = getHeatLevel(heatIndex);

    // Update hero stats
    document.getElementById('currentTemp').textContent = temp.toFixed(1);
    document.getElementById('currentHumidity').textContent = Math.round(humidity);
    document.getElementById('currentHeatIndex').textContent = heatIndex.toFixed(1);
    document.getElementById('currentHeatIndex').style.color = level.color;
    document.getElementById('tempFeelLike').textContent = `รู้สึกเหมือน ${current.apparent_temperature.toFixed(1)}°C`;

    // Heat index badge
    const heatIndexCard = document.getElementById('heatIndexCard');
    heatIndexCard.setAttribute('data-level', level.key);

    const badge = document.getElementById('heatBadge');
    badge.className = `heat-index__badge ${level.cssClass}`;
    document.getElementById('heatLevelIcon').textContent = level.icon;
    document.getElementById('heatLevelText').textContent = level.label;

    // Weather strip
    const weather = WEATHER_DESCRIPTIONS[current.weather_code] || { text: 'ไม่ทราบ', icon: '❓' };
    document.getElementById('weatherDesc').textContent = `${weather.icon} ${weather.text}`;
    document.getElementById('windSpeed').textContent = `${current.wind_speed_10m} km/h`;
    document.getElementById('windDir').textContent = getWindDirectionThai(current.wind_direction_10m);

    // UV Index from daily
    if (data.daily && data.daily.uv_index_max && data.daily.uv_index_max[0] != null) {
      document.getElementById('uvIndex').textContent = data.daily.uv_index_max[0].toFixed(1);
    }

    // Recommendations
    renderRecommendations(level.key);

    // --- Daily Forecast ---
    renderDailyForecast(data.daily);

    // --- Weekly Chart ---
    renderWeeklyChart(data.daily);

    // --- Hourly Table ---
    renderHourlyTable(data.hourly);

    // --- Dew Point (estimate from temp and humidity) ---
    const dewPoint = temp - ((100 - humidity) / 5);
    document.getElementById('dewPoint').textContent = `จุดน้ำค้าง ${dewPoint.toFixed(1)}°C`;

    // --- Status ---
    statusDot.className = 'status-dot';
    statusText.textContent = 'เชื่อมต่อสำเร็จ';

    // Updated time
    const now = new Date();
    document.getElementById('updatedTime').textContent =
      `อัปเดตล่าสุด: ${now.toLocaleString('th-TH', { timeZone: CONFIG.TIMEZONE })} • อัปเดตอัตโนมัติทุก 15 นาที`;

    // Hide loading overlay
    const overlay = document.getElementById('loadingOverlay');
    overlay.classList.add('hidden');
    setTimeout(() => { overlay.style.display = 'none'; }, 500);

  } catch (error) {
    console.error('Error fetching weather data:', error);
    statusDot.className = 'status-dot error';
    statusText.textContent = 'เชื่อมต่อไม่สำเร็จ';

    // Still hide loading overlay on error
    const overlay = document.getElementById('loadingOverlay');
    overlay.classList.add('hidden');
    setTimeout(() => { overlay.style.display = 'none'; }, 500);
  }
}

// ===== RENDER DAILY FORECAST =====
function renderDailyForecast(daily) {
  const container = document.getElementById('forecastDays');
  container.innerHTML = '';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < daily.time.length; i++) {
    const date = new Date(daily.time[i] + 'T00:00:00');
    const dayName = THAI_DAYS_SHORT[date.getDay()];
    const dateStr = `${date.getDate()} ${THAI_MONTHS[date.getMonth()]}`;
    const isToday = date.getTime() === today.getTime();

    const tempMax = daily.temperature_2m_max[i];
    const tempMin = daily.temperature_2m_min[i];
    const humidityMean = daily.relative_humidity_2m_mean ? daily.relative_humidity_2m_mean[i] : null;
    const weatherCode = daily.weather_code[i];
    const weather = WEATHER_DESCRIPTIONS[weatherCode] || { icon: '❓', text: '' };

    // Estimate daily max heat index using max temp and mean humidity
    const hum = humidityMean != null ? humidityMean : 70;
    const hiMax = calculateHeatIndex(tempMax, hum);
    const level = getHeatLevel(hiMax);

    const card = document.createElement('div');
    card.className = `forecast-day${isToday ? ' today' : ''}`;
    card.innerHTML = `
      <p class="forecast-day__name">${isToday ? 'วันนี้' : dayName}</p>
      <p class="forecast-day__date">${dateStr}</p>
      <p class="forecast-day__icon">${weather.icon}</p>
      <p class="forecast-day__temp">${Math.round(tempMax)}°<span class="forecast-day__temp-low"> / ${Math.round(tempMin)}°</span></p>
      ${humidityMean != null ? `<p class="forecast-day__humidity">💧 ${Math.round(humidityMean)}%</p>` : ''}
      <p class="forecast-day__hi ${level.cssClass}">${level.icon} ${hiMax.toFixed(0)}°C</p>
    `;
    container.appendChild(card);
  }
}

// ===== RENDER WEEKLY CHART =====
function renderWeeklyChart(daily) {
  const ctx = document.getElementById('weeklyChart').getContext('2d');

  const labels = daily.time.map(t => {
    const d = new Date(t + 'T00:00:00');
    return `${THAI_DAYS_SHORT[d.getDay()]} ${d.getDate()}`;
  });

  const tempMaxData = daily.temperature_2m_max;
  const tempMinData = daily.temperature_2m_min;
  const humidityData = daily.relative_humidity_2m_mean || new Array(daily.time.length).fill(null);

  // Calculate daily max heat index
  const heatIndexData = tempMaxData.map((t, i) => {
    const hum = humidityData[i] != null ? humidityData[i] : 70;
    return parseFloat(calculateHeatIndex(t, hum).toFixed(1));
  });

  // Destroy previous chart
  if (weeklyChartInstance) {
    weeklyChartInstance.destroy();
  }

  weeklyChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Heat Index (°C)',
          data: heatIndexData,
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#ef4444',
          pointRadius: 4,
          pointHoverRadius: 6,
          order: 1,
        },
        {
          label: 'อุณหภูมิสูงสุด (°C)',
          data: tempMaxData,
          borderColor: '#22d3ee',
          backgroundColor: 'rgba(34, 211, 238, 0.05)',
          borderWidth: 2,
          fill: false,
          tension: 0.4,
          pointBackgroundColor: '#22d3ee',
          pointRadius: 3,
          pointHoverRadius: 5,
          order: 2,
        },
        {
          label: 'อุณหภูมิต่ำสุด (°C)',
          data: tempMinData,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.05)',
          borderWidth: 2,
          borderDash: [4, 4],
          fill: false,
          tension: 0.4,
          pointBackgroundColor: '#3b82f6',
          pointRadius: 3,
          pointHoverRadius: 5,
          order: 3,
        },
        {
          label: 'ความชื้นเฉลี่ย (%)',
          data: humidityData,
          borderColor: '#a855f7',
          backgroundColor: 'rgba(168, 85, 247, 0.05)',
          borderWidth: 1.5,
          borderDash: [2, 3],
          fill: false,
          tension: 0.4,
          pointBackgroundColor: '#a855f7',
          pointRadius: 2,
          pointHoverRadius: 4,
          yAxisID: 'y1',
          order: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            font: { family: "'Noto Sans Thai', 'Inter', sans-serif", size: 11 },
            boxWidth: 14,
            padding: 16,
          },
        },
        tooltip: {
          backgroundColor: 'rgba(13, 18, 32, 0.95)',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          padding: 12,
          titleFont: { family: "'Noto Sans Thai', sans-serif" },
          bodyFont: { family: "'Noto Sans Thai', sans-serif" },
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y}${ctx.dataset.yAxisID === 'y1' ? '%' : '°C'}`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#64748b', font: { size: 11 } },
          grid: { color: 'rgba(255,255,255,0.04)' },
        },
        y: {
          type: 'linear',
          position: 'left',
          title: {
            display: true,
            text: 'อุณหภูมิ / Heat Index (°C)',
            color: '#64748b',
            font: { family: "'Noto Sans Thai', sans-serif", size: 11 },
          },
          ticks: { color: '#64748b', font: { size: 11 } },
          grid: { color: 'rgba(255,255,255,0.04)' },
        },
        y1: {
          type: 'linear',
          position: 'right',
          title: {
            display: true,
            text: 'ความชื้น (%)',
            color: '#64748b',
            font: { family: "'Noto Sans Thai', sans-serif", size: 11 },
          },
          ticks: { color: '#64748b', font: { size: 11 } },
          grid: { drawOnChartArea: false },
          min: 0,
          max: 100,
        },
      },
    },
  });
}

// ===== RENDER HOURLY TABLE =====
function renderHourlyTable(hourly) {
  const tbody = document.getElementById('hourlyBody');
  tbody.innerHTML = '';

  const now = new Date();
  const currentHour = now.getHours();
  const todayStr = now.toISOString().slice(0, 10);

  // Show 24 hours starting from current hour
  let startIdx = -1;
  for (let i = 0; i < hourly.time.length; i++) {
    if (hourly.time[i].startsWith(todayStr)) {
      startIdx = i;
      break;
    }
  }

  if (startIdx === -1) startIdx = 0;

  const count = Math.min(24, hourly.time.length - startIdx);

  for (let i = startIdx; i < startIdx + count; i++) {
    const time = new Date(hourly.time[i]);
    const hour = time.getHours();
    const temp = hourly.temperature_2m[i];
    const humidity = hourly.relative_humidity_2m[i];
    const wind = hourly.wind_speed_10m[i];
    const hi = calculateHeatIndex(temp, humidity);
    const level = getHeatLevel(hi);

    const isCurrent = time.toISOString().slice(0, 13) === now.toISOString().slice(0, 13);

    const tr = document.createElement('tr');
    if (isCurrent) tr.className = 'current-hour';

    tr.innerHTML = `
      <td>${String(hour).padStart(2, '0')}:00${isCurrent ? ' 🔹' : ''}</td>
      <td>${temp.toFixed(1)}</td>
      <td>${Math.round(humidity)}</td>
      <td>${wind != null ? wind.toFixed(1) : '--'}</td>
      <td><span class="hi-cell ${level.cssClass}">${hi.toFixed(1)}°C</span></td>
      <td>${level.icon} ${level.label}</td>
    `;
    tbody.appendChild(tr);
  }
}

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  // Start clock
  updateClock();
  setInterval(updateClock, 1000);

  // Initial data fetch
  updateDashboard();

  // Auto-refresh
  setInterval(updateDashboard, CONFIG.REFRESH_INTERVAL);
});
