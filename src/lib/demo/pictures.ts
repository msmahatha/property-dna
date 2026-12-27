import court from "@/images/court.webp";
import plots from "@/images/plots.webp";
import tower from "@/images/tower.webp";
/** Computer-made pictures of the three fictional properties. A real property never gets one, because it would show a place that isn't there. */
const PICTURES = { "Zervanya Skyline": { src: tower, alt: "Computer-made picture of a fictional apartment tower with balconies and a pool" }, "Oruvanta Courtyard": { src: court, alt: "Computer-made picture of fictional flats around a planted courtyard" }, "Kshetrika Greens": { src: plots, alt: "Computer-made picture of a fictional plotted layout with roads, trees and a few houses" } };
export const samplePicture = (name: string | null | undefined, isDemo: boolean) => (isDemo && name && name in PICTURES ? PICTURES[name as keyof typeof PICTURES] : null);
