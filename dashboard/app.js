// Edit these two constants to match your setup.
const BROKER_HOST = location.hostname || "localhost";
const BROKER_WS_PORT = 9001;
const DEVICE_ID = "esp32-01";

const T = {
  status:      `iot/${DEVICE_ID}/status`,
  textState:   `iot/${DEVICE_ID}/text/state`,
  ledState:    `iot/${DEVICE_ID}/led/state`,
  temp:        `iot/${DEVICE_ID}/sensor/temperature`,
  humidity:    `iot/${DEVICE_ID}/sensor/humidity`,
  buttonPress: `iot/${DEVICE_ID}/button/press`,
  ledSet:      `iot/${DEVICE_ID}/led/set`,
  buzzerSet:   `iot/${DEVICE_ID}/buzzer/set`,
};

const $ = (id) => document.getElementById(id);

const els = {
  status:        $("status"),
  statusText:    $("status-text"),
  textValue:     $("text-value"),
  btnPress:      $("btn-press"),
  modeButtons:   document.querySelectorAll(".btn--mode"),
  ledCurrent:    $("led-current"),
  tempValue:     $("temp-value"),
  humValue:      $("hum-value"),
  sensorUpdated: $("sensor-updated"),
  freq:          $("freq"),
  freqLabel:     $("freq-label"),
  ms:            $("ms"),
  msLabel:       $("ms-label"),
  btnBuzz:       $("btn-buzz"),
  cards:         document.querySelectorAll("main .card"),
};

let deviceOnline = false;

function setOnline(online) {
  deviceOnline = online;
  els.status.classList.toggle("pill--online",  online);
  els.status.classList.toggle("pill--offline", !online);
  els.statusText.textContent = online ? "online" : "offline";
  els.cards.forEach((c) => c.classList.toggle("card--disabled", !online));
}

function setActiveMode(mode) {
  els.ledCurrent.textContent = mode || "—";
  els.modeButtons.forEach((b) => {
    b.classList.toggle("btn--active", b.dataset.mode === mode);
  });
}

const url = `ws://${BROKER_HOST}:${BROKER_WS_PORT}`;
console.log("[mqtt] connecting", url);
const client = mqtt.connect(url, {
  clientId: "dashboard-" + Math.random().toString(16).slice(2, 8),
  reconnectPeriod: 2000,
});

client.on("connect", () => {
  console.log("[mqtt] connected");
  els.statusText.textContent = "broker connected…";
  client.subscribe([T.status, T.textState, T.ledState, T.temp, T.humidity], (err) => {
    if (err) console.error("[mqtt] subscribe error", err);
  });
});

client.on("reconnect", () => {
  els.statusText.textContent = "reconnecting…";
});

client.on("close", () => {
  setOnline(false);
  els.statusText.textContent = "broker disconnected";
});

client.on("error", (err) => {
  console.error("[mqtt] error", err);
});

client.on("message", (topic, payload) => {
  const msg = payload.toString();
  switch (topic) {
    case T.status:
      setOnline(msg === "online");
      break;
    case T.textState:
      els.textValue.textContent = msg;
      break;
    case T.ledState:
      try {
        const obj = JSON.parse(msg);
        setActiveMode(obj.mode);
      } catch {
        console.warn("[led/state] bad JSON", msg);
      }
      break;
    case T.temp:
      els.tempValue.textContent = msg;
      stampSensor();
      break;
    case T.humidity:
      els.humValue.textContent = msg;
      stampSensor();
      break;
  }
});

function stampSensor() {
  const d = new Date();
  els.sensorUpdated.textContent = d.toLocaleTimeString();
}

els.btnPress.addEventListener("click", () => {
  if (!deviceOnline) return;
  client.publish(T.buttonPress, "");
});

els.modeButtons.forEach((b) => {
  b.addEventListener("click", () => {
    if (!deviceOnline) return;
    client.publish(T.ledSet, JSON.stringify({ mode: b.dataset.mode }));
  });
});

els.freq.addEventListener("input", () => { els.freqLabel.textContent = els.freq.value; });
els.ms.addEventListener("input",   () => { els.msLabel.textContent   = els.ms.value;   });

els.btnBuzz.addEventListener("click", () => {
  if (!deviceOnline) return;
  client.publish(
    T.buzzerSet,
    JSON.stringify({ freq: Number(els.freq.value), ms: Number(els.ms.value) })
  );
});

setOnline(false);
