// Baut aus CommunityDragon-TFT-Daten eine Champion-Liste fuer das aktuelle Set.
// Felder: apiName (stabile ID), name (lokalisiert), cost, icon (quadratisches Porträt als PNG-URL).

const CDN_GAME = 'https://raw.communitydragon.org/latest/game/';

// assets/ux/tft/championsplashes/x_mobile.tex -> https://.../game/assets/ux/tft/championsplashes/x_mobile.png
export function toIconUrl(path) {
  if (!path) return null;
  return CDN_GAME + path.toLowerCase().replace(/\.tex$/, '.png');
}

// Die hoechste Set-Nummer ist das aktuelle Set. Nichts ist fest codiert.
export function latestSetKey(sets) {
  const keys = Object.keys(sets || {}).map(Number).filter((n) => !Number.isNaN(n));
  if (!keys.length) return null;
  return String(Math.max(...keys));
}

// data: geparstes de_de.json oder en_us.json
export function buildChampionMap(data) {
  const key = latestSetKey(data?.sets);
  if (!key) return { setNumber: null, champions: [] };
  const champs = data.sets[key].champions || [];
  return {
    setNumber: Number(key),
    champions: champs.map((c) => ({
      apiName: c.apiName,
      name: c.name,
      cost: c.cost,
      icon: toIconUrl(c.squareIcon),
    })),
  };
}
