// Country code to lat/lng mapping
const countryCoordinates = {
  US: [37.0902, -95.7129],
  IN: [20.5937, 78.9629],
  IQ: [33.3152, 44.3661],
  ID: [-0.7893, 113.9213],
  RU: [61.524, 105.3188],
  NP: [28.3949, 84.124],
  KR: [35.9078, 127.7669],
  PH: [13.41, 122.56],
  MA: [31.7917, -7.0926],
  BD: [23.685, 90.3563],
};

// Color palette (looped for large datasets)
const colorPalette = [
  "#487FFF",
  "#FF6B6B",
  "#FFD93D",
  "#6BCB77",
  "#4D96FF",
  "#FF8C42",
  "#845EC2",
  "#00C9A7",
  "#FF5C8A",
  "#F9C80E",
];

const getColorForCountry = (countryCode, index) =>
  colorPalette[index % colorPalette.length];

export { countryCoordinates, colorPalette, getColorForCountry };
