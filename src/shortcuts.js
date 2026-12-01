export const shortcutFromKey = (key) => {
  if (key === " ") return "Space";
  if (["ArrowUp", "ArrowDown", "ArrowRight"].includes(key)) return key;
  if (typeof key === "string" && key.length === 1 && key.trim()) return key.toUpperCase();
  return null;
};

export const shortcutLabel = (key) => ({ ArrowUp: "↑", ArrowDown: "↓", ArrowRight: "→" }[key] ?? key);
export const isShortcut = (key) => typeof key === "string" && (key === "Space" || shortcutFromKey(key) === key);
