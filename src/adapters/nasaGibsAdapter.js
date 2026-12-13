/**
 * AIRAWARE Layer 02 Provider Adapter — NASA GIBS / EOSDIS Satellite & Remote Sensing
 * Explicitly documents spatial resolution, temporal cadence, and cloud/extinction limitations.
 */

function getGibsLayers(dateIso = null) {
  const obsDate = dateIso || new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
  return [
    {
      id: "modis_aod",
      name: "NASA MODIS Terra Aerosol Optical Depth (550 nm)",
      provider: "NASA GIBS / EOSDIS",
      license: "Public Domain (NASA Earthdata)",
      date: obsDate,
      spatialResolution: "~10 km (Level-2/3 Gridded)",
      temporalResolution: "Daily daytime overpass",
      limitations: "Optical retrieval blocked over thick cloud cover and bright snow/desert surfaces. Measures columnar aerosol extinction, not surface PM2.5.",
      tileUrl: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_Aerosol/default/${obsDate}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png`,
      maxZoom: 6,
      attribution: "NASA GIBS / EOSDIS"
    },
    {
      id: "viirs_truecolor",
      name: "NASA VIIRS SNPP Corrected Reflectance (True Color)",
      provider: "NASA GIBS / EOSDIS",
      license: "Public Domain (NASA Earthdata)",
      date: obsDate,
      spatialResolution: "~375 m",
      temporalResolution: "Daily orbital swath mosaic",
      limitations: "Visual imagery for smoke plumes, dust storms, and cloud context; non-quantitative.",
      tileUrl: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${obsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
      maxZoom: 9,
      attribution: "NASA GIBS / EOSDIS"
    }
  ];
}

function classifyAodColumn(aod) {
  if (aod == null || isNaN(aod)) return "Unavailable";
  const val = Number(aod);
  if (val < 0.15) return "Clear Atmospheric Column";
  if (val < 0.4) return "Moderate Aerosol Loading";
  if (val < 0.8) return "Heavy Aerosol / Haze Plume";
  return "Extreme Aerosol Optical Extinction";
}

module.exports = {
  getGibsLayers,
  classifyAodColumn
};
