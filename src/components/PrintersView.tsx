import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';

// Menú "Impresoras". Dos bloques con permisos distintos:
//  - "Impresora de este dispositivo" (Bluetooth del APK / USB y Bluetooth web): la puede conectar y
//    probar cualquier miembro, porque el vínculo es local (localStorage) y no toca Firestore.
//  - "Formato del ticket" (settings/printConfig, por empresa): lo edita solo quien tiene
//    canConfigureFormat (owner y admin); el resto lo ve en solo lectura.

interface PrintConfig {
  paperWidth: '58mm' | '80mm' | 'A4';
  showLogo: boolean;
  showTaxLine: boolean;
  footerText: string;
}

interface BluetoothPrinterDevice {
  name: string;
  address: string;
}

interface PrintersViewProps {
  canConfigureFormat: boolean;
  printConfig: PrintConfig;
  onSavePrintConfig: (config: PrintConfig) => Promise<void>;
  isNativePlatform: boolean;
  bluetoothPrinter: BluetoothPrinterDevice | null;
  onScanBluetoothPrinters: () => Promise<BluetoothPrinterDevice[]>;
  onSelectBluetoothPrinter: (device: BluetoothPrinterDevice | null) => void;
  onTestPrintBluetooth: () => Promise<void>;
  webUsbSupported: boolean;
  webBluetoothSupported: boolean;
  webPrinterInfo: { mode: 'usb' | 'bluetooth'; name: string } | null;
  onConnectWebUsbPrinter: () => Promise<void>;
  onConnectWebBluetoothPrinter: () => Promise<void>;
  onForgetWebPrinter: () => void;
  onTestPrintWeb: () => Promise<void>;
}

type Status = { kind: 'ok' | 'error'; text: string };

const DEFAULT_FOOTER = '¡Gracias por su compra!';

export default function PrintersView({
  canConfigureFormat,
  printConfig,
  onSavePrintConfig,
  isNativePlatform,
  bluetoothPrinter,
  onScanBluetoothPrinters,
  onSelectBluetoothPrinter,
  onTestPrintBluetooth,
  webUsbSupported,
  webBluetoothSupported,
  webPrinterInfo,
  onConnectWebUsbPrinter,
  onConnectWebBluetoothPrinter,
  onForgetWebPrinter,
  onTestPrintWeb,
}: PrintersViewProps) {
  // ── Formato del ticket (por empresa) ───────────────────────────────────────
  const [paperWidth, setPaperWidth] = useState<PrintConfig['paperWidth']>(printConfig.paperWidth ?? '80mm');
  const [showLogo, setShowLogo] = useState(printConfig.showLogo ?? true);
  const [showTaxLine, setShowTaxLine] = useState(printConfig.showTaxLine ?? true);
  const [footerText, setFooterText] = useState(printConfig.footerText ?? DEFAULT_FOOTER);
  const [savingFormat, setSavingFormat] = useState(false);
  const [formatStatus, setFormatStatus] = useState<Status | null>(null);

  useEffect(() => {
    setPaperWidth(printConfig.paperWidth ?? '80mm');
    setShowLogo(printConfig.showLogo ?? true);
    setShowTaxLine(printConfig.showTaxLine ?? true);
    setFooterText(printConfig.footerText ?? DEFAULT_FOOTER);
  }, [printConfig]);

  const saveFormat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfigureFormat) return;
    setSavingFormat(true);
    setFormatStatus(null);
    try {
      await onSavePrintConfig({
        paperWidth,
        showLogo,
        showTaxLine,
        footerText: footerText.trim() || DEFAULT_FOOTER,
      });
      setFormatStatus({ kind: 'ok', text: 'Formato guardado.' });
    } catch (err: any) {
      setFormatStatus({ kind: 'error', text: err?.message || 'No se pudo guardar el formato.' });
    } finally {
      setSavingFormat(false);
    }
  };

  // ── Impresora de este dispositivo (Bluetooth del APK) ──────────────────────
  const [btScanning, setBtScanning] = useState(false);
  const [btDevices, setBtDevices] = useState<BluetoothPrinterDevice[]>([]);
  const [btError, setBtError] = useState('');
  const [btTesting, setBtTesting] = useState(false);
  const [btTestOk, setBtTestOk] = useState(false);

  const scanBt = async () => {
    setBtScanning(true);
    setBtError('');
    try {
      const devices = await onScanBluetoothPrinters();
      setBtDevices(devices);
      if (devices.length === 0) {
        setBtError('No hay impresoras emparejadas. Empareja la impresora primero desde los ajustes de Bluetooth de Android.');
      }
    } catch (err: any) {
      setBtError(err?.message || 'No se pudo buscar impresoras Bluetooth.');
    } finally {
      setBtScanning(false);
    }
  };

  const testBt = async () => {
    setBtTesting(true);
    setBtTestOk(false);
    setBtError('');
    try {
      await onTestPrintBluetooth();
      setBtTestOk(true);
    } catch (err: any) {
      setBtError(err?.message || 'No se pudo imprimir la prueba.');
    } finally {
      setBtTesting(false);
    }
  };

  // ── Impresora de este dispositivo (WebUSB / Web Bluetooth, fuera del APK) ──
  const [webConnecting, setWebConnecting] = useState<'usb' | 'bluetooth' | null>(null);
  const [webTesting, setWebTesting] = useState(false);
  const [webTestOk, setWebTestOk] = useState(false);
  const [webError, setWebError] = useState('');

  const connectWeb = async (mode: 'usb' | 'bluetooth') => {
    setWebConnecting(mode);
    setWebError('');
    try {
      await (mode === 'usb' ? onConnectWebUsbPrinter() : onConnectWebBluetoothPrinter());
    } catch (err: any) {
      setWebError(err?.message || 'No se pudo conectar la impresora.');
    } finally {
      setWebConnecting(null);
    }
  };

  const testWeb = async () => {
    setWebTesting(true);
    setWebTestOk(false);
    setWebError('');
    try {
      await onTestPrintWeb();
      setWebTestOk(true);
    } catch (err: any) {
      setWebError(err?.message || 'No se pudo imprimir la prueba.');
    } finally {
      setWebTesting(false);
    }
  };

  const hasDeviceSection = isNativePlatform || webUsbSupported || webBluetoothSupported;

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left">
      <div>
        <h2 className="font-extrabold text-lg text-slate-800 flex items-center gap-2">
          <Printer className="w-5 h-5 text-sky-500" /> Impresoras
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Conecta la impresora de este dispositivo para poder imprimir tickets. El formato del ticket lo configuran el propietario y los administradores.
        </p>
      </div>

      {/* Impresora propia de este dispositivo: cualquier miembro */}
      <section className="space-y-3 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="text-sm font-extrabold text-slate-800">Impresora de este dispositivo</h3>
          <p className="text-[10px] text-slate-400">Solo afecta a este equipo; cada dispositivo guarda la suya.</p>
        </div>

        {!hasDeviceSection && (
          <p className="text-xs text-slate-500">
            Este navegador no permite conectar impresoras directamente. Usa Chrome o Edge, o la app instalada (APK); mientras tanto, los tickets se imprimen con el diálogo de impresión del sistema.
          </p>
        )}

        {/* Bluetooth térmico (58/80mm ESC/POS, p. ej. MERION PT-B1) */}
        {isNativePlatform && (
          <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <label className="text-[11px] font-bold text-slate-600 block">Impresora térmica Bluetooth</label>
            <p className="text-[10px] text-slate-400">
              Para impresoras térmicas ESC/POS (MERION, Goojprt, Xprinter, etc.) que no aparecen en el diálogo normal de impresión. Primero empareja la impresora desde los ajustes de Bluetooth de Android, luego búscala aquí.
            </p>

            {bluetoothPrinter ? (
              <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                <div>
                  <p className="text-xs font-bold text-emerald-800">{bluetoothPrinter.name || 'Impresora'}</p>
                  <p className="text-[10px] text-emerald-600">{bluetoothPrinter.address}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={testBt}
                    disabled={btTesting}
                    className="px-2.5 py-1.5 text-[10px] font-bold text-sky-700 bg-sky-100 hover:bg-sky-200 rounded-lg cursor-pointer transition disabled:opacity-50"
                  >
                    {btTesting ? 'Imprimiendo...' : 'Prueba'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setBtTestOk(false); onSelectBluetoothPrinter(null); }}
                    className="px-2.5 py-1.5 text-[10px] font-bold text-red-700 bg-red-100 hover:bg-red-200 rounded-lg cursor-pointer transition"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={scanBt}
                  disabled={btScanning}
                  className="w-full py-2 text-xs font-bold text-sky-700 bg-sky-100 hover:bg-sky-200 rounded-lg cursor-pointer transition disabled:opacity-50"
                >
                  {btScanning ? 'Buscando...' : 'Buscar impresoras emparejadas'}
                </button>
                {btDevices.length > 0 && (
                  <div className="space-y-1.5 mt-2">
                    {btDevices.map(d => (
                      <button
                        key={d.address}
                        type="button"
                        onClick={() => onSelectBluetoothPrinter(d)}
                        className="w-full flex items-center justify-between p-2.5 bg-white border border-slate-200 hover:border-sky-400 rounded-lg text-left cursor-pointer transition"
                      >
                        <span className="text-xs font-bold text-slate-700">{d.name || 'Dispositivo sin nombre'}</span>
                        <span className="text-[10px] text-slate-400">{d.address}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {btTestOk && <p className="text-[10px] font-semibold text-emerald-600">Se envió el ticket de prueba. Si no salió, revisa que la impresora esté encendida y cerca.</p>}
            {btError && <p className="text-[10px] text-red-500">{btError}</p>}
          </div>
        )}

        {/* USB / Bluetooth web: solo fuera del APK y donde el navegador lo implemente (Chrome/Edge) */}
        {!isNativePlatform && (webUsbSupported || webBluetoothSupported) && (
          <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <label className="text-[11px] font-bold text-slate-600 block">Impresora térmica (navegador)</label>
            <p className="text-[10px] text-slate-400">
              Para imprimir directo desde esta página web, sin instalar la app. Por USB funciona con cualquier impresora térmica conectada por cable. Por Bluetooth es experimental: solo funciona si el modelo de impresora también soporta Bluetooth de baja energía (BLE) — pruébalo con "Prueba" para confirmar.
            </p>

            {webPrinterInfo ? (
              <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                <div>
                  <p className="text-xs font-bold text-emerald-800">{webPrinterInfo.name}</p>
                  <p className="text-[10px] text-emerald-600">{webPrinterInfo.mode === 'usb' ? 'Conectada por USB' : 'Conectada por Bluetooth (BLE)'}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={testWeb}
                    disabled={webTesting}
                    className="px-2.5 py-1.5 text-[10px] font-bold text-sky-700 bg-sky-100 hover:bg-sky-200 rounded-lg cursor-pointer transition disabled:opacity-50"
                  >
                    {webTesting ? 'Imprimiendo...' : 'Prueba'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setWebTestOk(false); onForgetWebPrinter(); }}
                    className="px-2.5 py-1.5 text-[10px] font-bold text-red-700 bg-red-100 hover:bg-red-200 rounded-lg cursor-pointer transition"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                {webUsbSupported && (
                  <button
                    type="button"
                    onClick={() => connectWeb('usb')}
                    disabled={webConnecting !== null}
                    className="flex-1 py-2 text-xs font-bold text-sky-700 bg-sky-100 hover:bg-sky-200 rounded-lg cursor-pointer transition disabled:opacity-50"
                  >
                    {webConnecting === 'usb' ? 'Conectando...' : 'Conectar por USB'}
                  </button>
                )}
                {webBluetoothSupported && (
                  <button
                    type="button"
                    onClick={() => connectWeb('bluetooth')}
                    disabled={webConnecting !== null}
                    className="flex-1 py-2 text-xs font-bold text-indigo-700 bg-indigo-100 hover:bg-indigo-200 rounded-lg cursor-pointer transition disabled:opacity-50"
                  >
                    {webConnecting === 'bluetooth' ? 'Conectando...' : 'Conectar por Bluetooth'}
                  </button>
                )}
              </div>
            )}

            {webTestOk && <p className="text-[10px] font-semibold text-emerald-600">Se envió el ticket de prueba.</p>}
            {webError && <p className="text-[10px] text-red-500">{webError}</p>}
          </div>
        )}
      </section>

      {/* Formato del ticket: owner/admin editan, el resto solo lee */}
      <form onSubmit={saveFormat} className="space-y-5 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="text-sm font-extrabold text-slate-800">Formato del ticket</h3>
          <p className="text-[10px] text-slate-400">
            Aplica a toda la empresa. Compatible con impresoras térmicas (58mm / 80mm) e impresoras de escritorio (Carta / A4).
          </p>
          {!canConfigureFormat && (
            <p className="text-[10px] font-semibold text-amber-600 mt-1">Solo el propietario o un administrador puede cambiar el formato.</p>
          )}
        </div>

        <fieldset disabled={!canConfigureFormat || savingFormat} className="space-y-5 disabled:opacity-70">
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 block">Ancho de papel</label>
            <div className="grid grid-cols-3 gap-2">
              {(['58mm', '80mm', 'A4'] as const).map(w => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPaperWidth(w)}
                  className={`py-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                    paperWidth === w
                      ? 'bg-sky-50 border-sky-400 text-sky-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  <Printer className={`w-4 h-4 ${paperWidth === w ? 'text-sky-500' : 'text-slate-400'}`} />
                  {w}
                  <span className="text-[9px] font-medium text-slate-400">
                    {w === '58mm' ? 'Térmica chica' : w === '80mm' ? 'Térmica estándar' : 'Hoja carta'}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400">
              Funciona con cualquier impresora que el sistema operativo tenga instalada — Epson, Star, BIXOLON, MERION, HP, Brother, etc.
            </p>
          </div>

          <div className="space-y-3">
            <label className="text-[11px] font-bold text-slate-600 block">Opciones del ticket</label>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs font-bold text-slate-700">Mostrar logo en ticket</p>
                <p className="text-[10px] text-slate-400">Imprime el logo del comercio en escala de grises</p>
              </div>
              <button
                type="button"
                onClick={() => setShowLogo(v => !v)}
                className={`relative w-10 h-5 rounded-full transition cursor-pointer ${showLogo ? 'bg-sky-500' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${showLogo ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs font-bold text-slate-700">Mostrar línea de impuestos</p>
                <p className="text-[10px] text-slate-400">Incluye el desglose de IVA en el ticket</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTaxLine(v => !v)}
                className={`relative w-10 h-5 rounded-full transition cursor-pointer ${showTaxLine ? 'bg-sky-500' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${showTaxLine ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">Mensaje de pie de ticket</label>
            <input
              type="text"
              value={footerText}
              onChange={e => setFooterText(e.target.value)}
              placeholder={DEFAULT_FOOTER}
              maxLength={80}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-medium outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-300 transition"
            />
            <p className="text-[10px] text-slate-400">Aparece al final del ticket impreso. Máx. 80 caracteres.</p>
          </div>
        </fieldset>

        {canConfigureFormat && (
          <button
            type="submit"
            disabled={savingFormat}
            className="w-full py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs rounded-xl shadow cursor-pointer transition disabled:opacity-50"
          >
            {savingFormat ? 'Guardando...' : 'Guardar formato'}
          </button>
        )}
        {formatStatus && (
          <p className={`text-[11px] font-semibold ${formatStatus.kind === 'ok' ? 'text-emerald-600' : 'text-red-500'}`}>{formatStatus.text}</p>
        )}
      </form>
    </div>
  );
}
