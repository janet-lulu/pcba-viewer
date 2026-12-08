export const MODELS = [
  { id: 'pcba-demo', file: 'models/pcba-demo.glb', zh: 'PCBA Demo (綠板)', en: 'PCBA Demo (Green)' },
  { id: 'pcba-sensor', file: 'models/pcba-sensor.glb', zh: '感測器板 (紅板)', en: 'Sensor Board (Red)' },
  { id: 'pcba-power', file: 'models/pcba-power.glb', zh: '電源板 (黑板)', en: 'Power Board (Black)' },
] as const;

export type ModelId = (typeof MODELS)[number]['id'];

export function getModelUrl(modelId: string): string {
  const m = MODELS.find((x) => x.id === modelId) ?? MODELS[0];
  return import.meta.env.BASE_URL + m.file;
}

export function getModelLabel(modelId: string, lang: string): string {
  const m = MODELS.find((x) => x.id === modelId);
  if (!m) return modelId;
  return lang === 'en' ? m.en : m.zh;
}
