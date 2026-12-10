export const LEGACY_WAVE_ID = "wave-legacy";
export const getEntryWaveId = (entry) => entry?.waveId || LEGACY_WAVE_ID;

export const normalizeWaves = (sourceDeck, rawWaves = []) => {
  const ids = [...new Set(sourceDeck.map(getEntryWaveId))];
  return ids.map((id, index) => {
    const saved = Array.isArray(rawWaves) ? rawWaves.find((wave) => wave?.id === id) : null;
    return {
      id,
      name: typeof saved?.name === "string" && saved.name.trim() ? saved.name.trim() : `W${index + 1}`,
      status: saved?.status === "cold" ? "cold" : "active",
      createdAt: Number.isSafeInteger(saved?.createdAt) && saved.createdAt >= 0 ? saved.createdAt : null,
    };
  });
};

export const createWave = (waves, name, now = Date.now()) => {
  let suffix = 0;
  let id = `wave-${now.toString(36)}`;
  while (waves.some((wave) => wave.id === id)) id = `wave-${now.toString(36)}-${++suffix}`;
  let waveName = String(name ?? "").trim();
  if (!waveName) {
    const usedNames = new Set(waves.map((wave) => wave.name.toUpperCase()));
    let number = waves.length + 1;
    while (usedNames.has(`W${number}`)) number += 1;
    waveName = `W${number}`;
  }
  return { id, name: waveName, status: "active", createdAt: now };
};
