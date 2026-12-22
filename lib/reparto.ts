export const CUENTAS = [
  { id: "gastos", color: "#38bdf8" },
  { id: "gustos", color: "#f472b6" },
  { id: "ahorro", color: "#34d399" },
  { id: "emergencia", color: "#fbbf24" },
] as const;

// Porcentajes en el mismo orden que CUENTAS
export const METODOS = {
  "503020": { nombre: "50/30/20", pct: [50, 30, 10, 10] },
  "602020": { nombre: "60/20/20", pct: [60, 20, 10, 10] },
  "702010": { nombre: "70/20/10", pct: [70, 20, 5, 5] },
  ahorrador: { nombre: null, pct: [50, 15, 20, 15] },
  propio: { nombre: null, pct: null },
} as const;

export type Metodo = keyof typeof METODOS;
export type Estado = { monto: string; periodo: "quincena" | "mes"; metodo: Metodo; propio: number[] };

export const INICIAL: Estado = { monto: "", periodo: "quincena", metodo: "503020", propio: [50, 30, 10, 10] };

export const limitar = (n: number) => Math.min(100, Math.max(0, Math.round(n) || 0));

// Lo guardado puede venir incompleto o dañado
export function limpiar(datos: unknown): Estado {
  const d = (datos ?? {}) as Partial<Estado>;
  return {
    monto: typeof d.monto === "string" ? d.monto : INICIAL.monto,
    periodo: d.periodo === "mes" ? "mes" : "quincena",
    metodo: d.metodo && Object.hasOwn(METODOS, d.metodo) ? d.metodo : INICIAL.metodo,
    propio: Array.isArray(d.propio) && d.propio.length === CUENTAS.length ? d.propio.map(Number).map(limitar) : INICIAL.propio,
  };
}

// Acepta "500", "1,500.50" y "500,50"
export function aCentavos(texto: string) {
  const t = texto.replace(/[^\d.,]/g, "");
  const normal = /,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  return Math.round((Number(normal) || 0) * 100);
}

// Reparte en centavos para que la suma sea exactamente el monto
export function repartir(centavos: number, pct: readonly number[]) {
  const exactos = pct.map((p) => (centavos * p) / 100);
  const partes = exactos.map(Math.floor);
  const suma = pct.reduce((a, b) => a + b, 0);
  let sobra = Math.round((centavos * suma) / 100) - partes.reduce((a, b) => a + b, 0);
  exactos
    .map((v, i) => [v - partes[i], i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (sobra > 0) { partes[i]++; sobra--; }
    });
  return partes;
}

export const dinero = (centavos: number) =>
  "$" + (centavos / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
