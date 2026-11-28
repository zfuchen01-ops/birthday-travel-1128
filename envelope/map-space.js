// The old route coordinates remain a canonical Mercator space. This transform
// changes its extent and paper margins uniformly, never stretching geography.
export const PAPER_WIDTH=900;
export const PAPER_HEIGHT=660;
export const MAP_TRANSFORM=Object.freeze({scale:.7153825958207168,x:215.64066160913305,y:12.431093658248848});
export function canonicalToPaper(x,y){return{x:x*MAP_TRANSFORM.scale+MAP_TRANSFORM.x,y:y*MAP_TRANSFORM.scale+MAP_TRANSFORM.y};}
export function paperToCanonical(x,y){return{x:(x-MAP_TRANSFORM.x)/MAP_TRANSFORM.scale,y:(y-MAP_TRANSFORM.y)/MAP_TRANSFORM.scale};}
export const PAPER_ASSETS=Object.freeze({front:new URL('./landscape-map-raster.png',import.meta.url).href,night:new URL('./landscape-map-night-raster.png',import.meta.url).href,back:new URL('./landscape-map-back.svg',import.meta.url).href});
