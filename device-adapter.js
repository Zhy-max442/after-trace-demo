/* Trace Loom / 织迹台 device adapter.
 * UI talks only to this layer. Today the backend is browser simulation
 * (library.simulated). After ESP32-S3 + PN532 + NTAG213 + EC11 +
 * MAX98357/speaker + warm LED + MOS arrive, swap the transport below
 * without redesigning the device page.
 */
(function (global) {
  const PLATES = ['T-01', 'T-02', 'T-03', 'T-04'];
  const BRIGHTNESS_KEY = 'after-trace-device-brightness';
  const TARGETS = Object.freeze({
    mcu: 'ESP32-S3',
    nfc: 'PN532',
    disc: 'NTAG213',
    knob: 'EC11',
    audio: 'MAX98357+speaker',
    light: 'warm-LED',
    driver: 'MOS'
  });

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, Number(n) || 0));
  }

  function readBrightness() {
    const stored = sessionStorage.getItem(BRIGHTNESS_KEY);
    if (stored === null || stored === '') return 62;
    const raw = Number(stored);
    return Number.isFinite(raw) ? clamp(raw, 0, 100) : 62;
  }

  function writeBrightness(v) {
    const next = clamp(v, 0, 100);
    sessionStorage.setItem(BRIGHTNESS_KEY, String(next));
    return next;
  }

  function createDeviceAdapter(opts) {
    const getData = opts.getData;
    const updateSim = opts.updateSim;
    let brightness = readBrightness();
    let transport = 'simulated';

    function sim() {
      return getData().simulated;
    }

    return {
      targets: TARGETS,
      plates: PLATES.slice(),

      mode() {
        return transport;
      },

      /** Status for the product page. Never claims a real loom is online. */
      status() {
        const s = sim();
        const bound = PLATES.filter((p) => s.bindings[p]).length;
        return {
          mode: transport,
          label: transport === 'simulated' ? '电脑模拟' : '织迹台',
          boundCount: bound,
          plateCount: PLATES.length,
          queueCount: s.queue.length,
          volume: clamp(s.volume, 0, 100),
          brightness,
          connected: transport !== 'simulated'
        };
      },

      async setVolume(value) {
        const volume = clamp(value, 0, 100);
        await updateSim((simulated) => {
          simulated.volume = volume;
        });
        return volume;
      },

      async setBrightness(value) {
        brightness = writeBrightness(value);
        // Reserved: PWM warm LED via MOS on ESP32-S3.
        return brightness;
      },

      binding(plate) {
        return sim().bindings[plate] || null;
      },

      async bindPlate(plate, archiveId) {
        if (!PLATES.includes(plate)) throw new Error('迹片不可用。');
        await updateSim((simulated) => {
          for (const key of PLATES) {
            if (simulated.bindings[key] === archiveId) delete simulated.bindings[key];
          }
          simulated.bindings[plate] = archiveId;
        });
      },

      async unbindPlate(plate) {
        await updateSim((simulated) => {
          delete simulated.bindings[plate];
        });
      },

      queue() {
        return sim().queue.slice();
      },

      async enqueue(items) {
        await updateSim((simulated) => {
          for (const item of items) {
            if (!simulated.queue.some((q) => q.id === item.id)) {
              simulated.queue.push({ id: item.id, archiveId: item.archiveId, recordId: item.recordId });
            }
          }
        });
      },

      async removeFromQueue(id) {
        await updateSim((simulated) => {
          simulated.queue = simulated.queue.filter((q) => q.id !== id);
        });
      },

      /**
       * Future: Web Serial / Web Bluetooth to ESP32-S3.
       * Keep stubs so hardware can plug in without UI redesign.
       */
      async connect(_kind) {
        throw new Error('样机尚未接入。当前仍是电脑模拟。');
      },

      async disconnect() {
        transport = 'simulated';
      },

      /** Reserved: PN532 read of NTAG213 UID when a disc is inserted. */
      async readDiscUid() {
        throw new Error('NFC 读卡尚未接入。');
      },

      /** Reserved: EC11 rotation / press events from firmware. */
      onKnob(_handler) {
        return () => {};
      },

      /** Reserved: push audio bytes to MAX98357 path on device. */
      async pushAudio(_payload) {
        throw new Error('音频下发尚未接入。');
      },

      /** Reserved: set warm LED level through MOS driver. */
      async setLamp(_level) {
        return this.setBrightness(_level);
      }
    };
  }

  global.AfterTraceDevice = { createDeviceAdapter, TARGETS, PLATES };
})(globalThis);
