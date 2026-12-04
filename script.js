const API = "https://api.open-meteo.com/v1/forecast";
const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";
const $ = (id) => document.getElementById(id);

let currentPlace = { name: "Бишкек", latitude: 42.8746, longitude: 74.5698, country: "Кыргызстан" };
let weatherData = null;
let useCelsius = true;
let favoriteNames = loadSavedFavorites();
let savedTheme = localStorage.getItem("skyweather-theme") || "dark";

function loadSavedFavorites(){
  try{
    const saved = JSON.parse(localStorage.getItem("skyweather-favorites"));
    return Array.isArray(saved) ? saved.filter(name => typeof name === "string").slice(0,6) : ["Бишкек", "Алматы", "Лондон"];
  }catch(error){
    return ["Бишкек", "Алматы", "Лондон"];
  }
}
let activeView = "today";

const weatherCodes = {
  0:["Ясно","☀️"],1:["Преимущественно ясно","🌤️"],2:["Переменная облачность","⛅"],3:["Пасмурно","☁️"],
  45:["Туман","🌫️"],48:["Изморозь и туман","🌫️"],51:["Лёгкая морось","🌦️"],53:["Морось","🌦️"],55:["Сильная морось","🌧️"],
  56:["Ледяная морось","🌧️"],57:["Сильная ледяная морось","🌧️"],61:["Небольшой дождь","🌦️"],63:["Дождь","🌧️"],65:["Сильный дождь","🌧️"],
  66:["Ледяной дождь","🌧️"],67:["Сильный ледяной дождь","🌧️"],71:["Небольшой снег","🌨️"],73:["Снег","❄️"],75:["Сильный снег","🌨️"],
  77:["Снежные зёрна","🌨️"],80:["Ливень","🌦️"],81:["Сильный ливень","🌧️"],82:["Очень сильный ливень","⛈️"],
  85:["Снегопад","🌨️"],86:["Сильный снегопад","❄️"],95:["Гроза","⛈️"],96:["Гроза с градом","⛈️"],99:["Сильная гроза с градом","⛈️"]
};

function condition(code){ return weatherCodes[code] || ["Неизвестно","🌤️"]; }
function temp(value){ return `${Math.round(useCelsius ? value : value * 9/5 + 32)}°`; }
function windValue(value){ return `${Math.round(value * (useCelsius ? 1 : 0.621371))} ${useCelsius ? "км/ч" : "миль/ч"}`; }
function timeOnly(value){ return value ? value.slice(11,16) : "--:--"; }
function dateLabel(value){ return new Date(value + "T12:00:00").toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"}); }
function dayName(value,index){ return index===0 ? "Сегодня" : index===1 ? "Завтра" : new Date(value+"T12:00:00").toLocaleDateString("ru-RU",{weekday:"short"}); }
function toast(message){ const el=$("toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2400); }

async function searchCity(query){
  const response = await fetch(`${GEO_API}?name=${encodeURIComponent(query)}&count=8&language=ru&format=json`);
  if(!response.ok) throw new Error("Не удалось найти город. Проверьте интернет.");
  const data = await response.json();
  return (data.results || []).filter(place => place.feature_code && place.feature_code.startsWith("P"));
}

async function loadWeather(place){
  setMessage("Ищем актуальную погоду...");
  try{
    const params = new URLSearchParams({
      latitude: place.latitude, longitude: place.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m",
      hourly: "temperature_2m,precipitation_probability,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max",
      timezone: "auto", forecast_days: "7"
    });
    const response = await fetch(`${API}?${params}`);
    if(!response.ok) throw new Error("Сервис погоды временно недоступен.");
    weatherData = await response.json();
    currentPlace = place;
    renderWeather();
    setMessage(`${place.name}${place.country ? ", "+place.country : ""}`);
    $("near-place").textContent = place.name;
    $("near-temp").textContent = temp(weatherData.current.temperature_2m);
    $("city-name").textContent = place.name;
    $("date-label").textContent = dateLabel(weatherData.current.time.slice(0,10));
    $("updated-time").textContent = `Обновлено ${timeOnly(weatherData.current.time)}`;
    $("favorite-toggle").textContent = favoriteNames.includes(place.name) ? "★" : "☆";
    document.title = `${place.name} — SkyWeather`;
  }catch(error){ setMessage(error.message); toast(error.message); }
}
function setMessage(text){ $("search-message").textContent=text; }

function renderWeather(){
  if(!weatherData) return;
  const c=weatherData.current, d=weatherData.daily, h=weatherData.hourly;
  const [description,icon]=condition(c.weather_code);
  $("current-temp").textContent=temp(c.temperature_2m);
  $("weather-description").textContent=description;
  $("main-weather-icon").textContent=icon;
  $("feels-like").textContent=`Ощущается как ${temp(c.apparent_temperature)}`;
  $("humidity").textContent=`${c.relative_humidity_2m}%`;
  $("humidity-bar").style.width=`${c.relative_humidity_2m}%`;
  $("wind").innerHTML=`${windValue(c.wind_speed_10m).split(" ")[0]} <small>${windValue(c.wind_speed_10m).split(" ").slice(1).join(" ")}</small>`;
  $("wind-direction").textContent=`Направление: ${windDirection(c.wind_direction_10m)}`;
  $("wind-bar").style.width=`${Math.min(c.wind_speed_10m/100*100,100)}%`;
  $("pressure").innerHTML=`${Math.round(c.pressure_msl)} <small>гПа</small>`;
  $("pressure-bar").style.width=`${Math.min(c.pressure_msl/1100*100,100)}%`;
  $("clouds").textContent=`${c.cloud_cover}%`;
  $("clouds-bar").style.width=`${c.cloud_cover}%`;
  $("sunrise").textContent=timeOnly(d.sunrise[0]);
  $("sunset").textContent=timeOnly(d.sunset[0]);
  $("weather-tip").textContent=makeTip(c.weather_code,c.wind_speed_10m,c.precipitation);
  renderHourly(h,c.time);
  renderDaily(d);
}
function windDirection(deg){
  const dirs=["С","СВ","В","ЮВ","Ю","ЮЗ","З","СЗ"];
  return dirs[Math.round(deg/45)%8];
}
function makeTip(code,wind,rain){
  if([61,63,65,80,81,82,95,96,99].includes(code)) return "Возьми с собой зонт: возможны осадки.";
  if([71,73,75,77,85,86].includes(code)) return "На улице снег. Выбирай тёплую одежду и удобную обувь.";
  if(wind>30) return "Сегодня ветрено. Лучше выбрать одежду, которая защитит от ветра.";
  if(code===0 || code===1) return "Хороший день для прогулки. Не забудь проверить солнцезащиту.";
  if(rain>0) return "Возможны небольшие осадки. Следи за изменениями погоды.";
  return "Погода спокойная. Отличный момент спланировать свой день.";
}
function renderHourly(hourly,currentTime){
  const start=Math.max(0,hourly.time.findIndex(t=>t>=currentTime));
  const items=hourly.time.slice(start,start+6);
  $("hourly-list").innerHTML=items.map((time,i)=>{
    const index=start+i, [desc,icon]=condition(hourly.weather_code[index]);
    return `<div class="hour-item"><div class="hour-time">${i===0?"Сейчас":timeOnly(time)}</div><div class="hour-icon" title="${desc}">${icon}</div><div class="hour-temp">${temp(hourly.temperature_2m[index])}</div><div class="hour-rain">💧 ${hourly.precipitation_probability[index] ?? 0}%</div></div>`;
  }).join("");
}
function renderDaily(daily){
  $("daily-list").innerHTML=daily.time.map((date,i)=>{
    const [desc,icon]=condition(daily.weather_code[i]);
    return `<div class="day-row"><div class="day-name">${dayName(date,i)}</div><div class="day-weather"><span>${icon}</span><span>${desc}</span></div><div class="day-range">${temp(daily.temperature_2m_max[i])}<span>${temp(daily.temperature_2m_min[i])}</span></div><div class="day-range">${Math.round(daily.uv_index_max[i])} UV</div></div>`;
  }).join("");
}
async function runSearch(){
  const query=$("city-input").value.trim();
  if(!query){setMessage("Введи название города.");return;}
  $("search-button").disabled=true; $("search-button").textContent="...";
  try{
    const results=await searchCity(query);
    if(!results.length) throw new Error("Город не найден. Попробуй другое название.");
    const exact=results.find(p=>p.name.toLowerCase()===query.toLowerCase()) || results[0];
    await loadWeather({name:exact.name,latitude:exact.latitude,longitude:exact.longitude,country:exact.country});
  }catch(error){setMessage(error.message);toast(error.message);}
  finally{$("search-button").disabled=false;$("search-button").textContent="Найти";}
}
async function locateUser(){
  if(!navigator.geolocation){toast("Браузер не поддерживает геолокацию.");return;}
  toast("Запрашиваем разрешение на геолокацию...");
  navigator.geolocation.getCurrentPosition(async pos=>{
    const place={name:"Моё местоположение",latitude:pos.coords.latitude,longitude:pos.coords.longitude,country:""};
    await loadWeather(place);
  },()=>toast("Не удалось получить местоположение. Разреши доступ в браузере."),{enableHighAccuracy:false,timeout:10000});
}
function toggleFavorite(){
  const name=currentPlace.name;
  if(favoriteNames.includes(name)) favoriteNames=favoriteNames.filter(item=>item!==name);
  else favoriteNames.unshift(name);
  favoriteNames=favoriteNames.slice(0,6);
  localStorage.setItem("skyweather-favorites", JSON.stringify(favoriteNames));
  $("favorite-toggle").textContent=favoriteNames.includes(name)?"★":"☆";
  renderFavorites(); toast(favoriteNames.includes(name)?"Добавлено в избранное":"Удалено из избранного");
}
function renderFavorites(){
  $("favorites").innerHTML=favoriteNames.map(name=>`<button class="favorite-city" data-city="${name}"><span class="favorite-dot"></span>${name}<span>›</span></button>`).join("");
  document.querySelectorAll(".favorite-city").forEach(button=>button.addEventListener("click",()=>loadByName(button.dataset.city)));
}
async function loadByName(name){
  try{
    const places=await searchCity(name);
    const place=places.find(p=>p.name.toLowerCase()===name.toLowerCase())||places[0];
    if(!place) throw new Error("Город не найден");
    await loadWeather({name:place.name,latitude:place.latitude,longitude:place.longitude,country:place.country});
  }catch(e){toast(e.message);}
  closeMobileMenu();
}
function toggleUnits(){
  useCelsius=!useCelsius;
  $("unit-toggle").textContent=useCelsius?"°C":"°F";
  if(weatherData) renderWeather();
}
function applyTheme(theme){
  const isLight = theme === "light";
  document.body.classList.toggle("light", isLight);
  $("theme-toggle").textContent = isLight ? "☀" : "☾";
  $("theme-toggle").setAttribute("aria-label", isLight ? "Включить тёмную тему" : "Включить светлую тему");
  localStorage.setItem("skyweather-theme", isLight ? "light" : "dark");
}
function toggleTheme(){
  applyTheme(document.body.classList.contains("light") ? "dark" : "light");
}
function closeMobileMenu(){
  document.body.classList.remove("menu-open");
  $("mobile-menu-toggle").setAttribute("aria-expanded", "false");
}
function openMobileMenu(){
  document.body.classList.add("menu-open");
  $("mobile-menu-toggle").setAttribute("aria-expanded", "true");
}
$("search-button").addEventListener("click",runSearch);
$("city-input").addEventListener("keydown",e=>{if(e.key==="Enter")runSearch();});
$("locate-button").addEventListener("click",locateUser);
$("favorite-toggle").addEventListener("click",toggleFavorite);
$("unit-toggle").addEventListener("click",toggleUnits);
$("theme-toggle").addEventListener("click",toggleTheme);
$("mobile-menu-toggle").addEventListener("click",openMobileMenu);
$("mobile-menu-close").addEventListener("click",closeMobileMenu);
$("drawer-overlay").addEventListener("click",closeMobileMenu);
applyTheme(savedTheme);

document.querySelectorAll(".side-link").forEach(button=>button.addEventListener("click",()=>{
  activeView=button.dataset.view;
  document.querySelectorAll(".side-link").forEach(item=>item.classList.toggle("active",item===button));
  if(activeView==="week") $("daily-list").scrollIntoView({behavior:"smooth",block:"center"});
  else window.scrollTo({top:0,behavior:"smooth"});
  closeMobileMenu();
}));
renderFavorites();
loadWeather(currentPlace);
