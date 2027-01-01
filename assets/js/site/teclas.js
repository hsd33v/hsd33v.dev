// Teclas que saltan la entrada: ni modificadoras ni atajos

const MODIFICADORAS = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Fn"]);

export function teclaSalta({ key, metaKey = false, ctrlKey = false, altKey = false }) {
  if (MODIFICADORAS.has(key)) return false;
  return !(metaKey || ctrlKey || altKey);
}
