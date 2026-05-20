# IoT Dashboard + ESP32 over local MQTT

> **Platform: Windows PC only.** All instructions, paths, and helper scripts in this repo assume a Windows host (Mosquitto installer, PowerShell `serve.ps1`, `C:\` paths, etc.). It is not set up for macOS or Linux.

A local-LAN IoT setup: a vanilla HTML dashboard talks to a Seeed XIAO ESP32-S3 through a Mosquitto MQTT broker running on this PC.

## What it does

- ESP32 publishes temperature + humidity (DHT20) every 5 s.
- Physical button on the ESP32 (and a mirrored **Press** button on the dashboard) toggles the dashboard text between **"Hello World"** and **"Hello NUS"** and advances the NeoPixel mode (red → green → blue → white → rainbow → breathing → red…).
- Dashboard has six direct LED-mode buttons that jump straight to a specific mode.
- Buzzer chirps locally on button press and can be triggered remotely from the dashboard with a custom frequency + duration.

## Components

| | |
|---|---|
| Broker | Mosquitto on Windows, MQTT @ 1883, WebSocket @ 9001, anonymous on LAN |
| Firmware | PlatformIO + Arduino, Seeed XIAO ESP32-S3 |
| Dashboard | static HTML + MQTT.js (no build step) served by `python -m http.server` |
| Sensor | DHT20 (I2C) |
| LEDs | 30× WS2812 NeoPixel |
| Buzzer | passive buzzer driven by `ledc` PWM |

## Pin map (XIAO ESP32-S3)

| Function | GPIO | XIAO label |
|---|---|---|
| DHT20 SDA | 5 | D4 |
| DHT20 SCL | 6 | D5 |
| Button | 2 | D1 |
| Buzzer | 3 | D2 |
| NeoPixel DIN | 4 | D3 |

> **Power note:** 30× WS2812 at full white draws ~1.8 A. Use a separate 5 V supply with common ground, or cap brightness ≤ 30 % (firmware default).

## MQTT topics

State (retained, published by ESP32):

- `iot/esp32-01/status` — `online` / `offline` (LWT)
- `iot/esp32-01/text/state` — `Hello World` | `Hello NUS`
- `iot/esp32-01/led/state` — `{"mode":"..."}`
- `iot/esp32-01/sensor/temperature` — float °C
- `iot/esp32-01/sensor/humidity` — float %RH

Commands (not retained, published by dashboard):

- `iot/esp32-01/button/press` — empty, fires the combined press handler (toggle text + advance LED + chirp)
- `iot/esp32-01/led/set` — `{"mode":"red|green|blue|white|rainbow|breathing"}`
- `iot/esp32-01/buzzer/set` — `{"freq":2000,"ms":120}`

## Setup

### 1. Mosquitto broker

1. Download and install Mosquitto for Windows. Pick one:
   - **Official downloads page** (recommended — always current): <https://mosquitto.org/download/>
   - **Direct Windows installer index** (browse for the latest `.exe`): <https://mosquitto.org/files/binary/win64/>
   - **64-bit installer (most PCs)** — current stable as of writing: <https://mosquitto.org/files/binary/win64/mosquitto-2.0.18-install-windows-x64.exe>
   - **32-bit installer** (rare): <https://mosquitto.org/files/binary/win32/mosquitto-2.0.18-install-windows-x86.exe>

   During install, leave "Service" enabled. The installer puts everything under `C:\Program Files\mosquitto\`.
2. Stop the auto-started service: `net stop mosquitto`.
3. Edit `C:\Program Files\mosquitto\mosquitto.conf` (or set it to `include_dir` this repo's `mosquitto/`) to use `mosquitto/mosquitto.conf` from this repo — or copy its contents over.
4. Allow inbound TCP **1883** and **9001** on the **Private** Windows Firewall profile.
5. Run for debugging: `& "C:\Program Files\mosquitto\mosquitto.exe" -v -c "E:\Code\Server\mosquitto\mosquitto.conf"` (PowerShell).
6. To verify: `mosquitto_sub -h localhost -t 'iot/#' -v` in another terminal.

### 2. ESP32 firmware

1. Install [PlatformIO](https://platformio.org/) in VS Code.
2. Copy `firmware/include/config.h.example` to `firmware/include/config.h` and fill in your WiFi SSID/password and the broker IP (your PC's LAN IP, e.g. `192.168.1.50`).
3. Open `firmware/` in VS Code (PlatformIO will detect `platformio.ini`).
4. Build + upload + serial monitor:
   ```
   pio run -t upload && pio device monitor -b 115200
   ```
5. Confirm the log shows `WiFi OK`, `MQTT OK`, and a published `status=online`.

### 3. Dashboard

```powershell
cd E:\Code\Server\dashboard
.\serve.ps1
```

Then open <http://localhost:8080>. Edit the `BROKER_HOST` constant at the top of `app.js` if the broker isn't on `localhost`.

## Verify end-to-end

1. Sub all traffic: `mosquitto_sub -h localhost -t 'iot/#' -v`.
2. Dashboard status pill turns green; temp + humidity appear within 5 s.
3. Press physical button → dashboard text flips, LED mode advances, buzzer chirps.
4. Click **Press** on the dashboard → same effect.
5. Click each of the six LED mode buttons → strip jumps directly; text is unchanged.
6. Adjust buzzer sliders + click Play → buzzer chirps with that tone/duration.
7. Power-cycle the ESP32 → status goes red (LWT) then green; last LED + text state come back from retained messages.

## Layout

```
E:/Code/Server/
├─ README.md                 (this file)
├─ .gitignore
├─ mosquitto/mosquitto.conf
├─ dashboard/
│  ├─ index.html
│  ├─ app.js
│  ├─ style.css
│  └─ serve.ps1
└─ firmware/
   ├─ platformio.ini
   ├─ include/
   │  ├─ config.h.example
   │  └─ pins.h
   └─ src/main.cpp
```
