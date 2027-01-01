// Paletas de la escena (data-tema o ?tema=)

export const THEMES = {
  naranja: {
    accent: 0xff5c00,
    bg: 0x070504,
    fog: 0x1a0b04,
  },
  verde: {
    accent: 0x33ff66,
    bg: 0x050805,
    fog: 0x0c1a10,
  },
};
THEMES.mixto = { ...THEMES.verde };

export function pickTheme(search, attr) {
  const fromUrl = new URLSearchParams(search).get("tema");
  if (fromUrl && fromUrl in THEMES) return fromUrl;
  if (attr && attr in THEMES) return attr;
  return "naranja";
}
