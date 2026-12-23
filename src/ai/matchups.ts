// Produit par tools/matchups.ts : issue des duels à coût égal, de -1 (écrasé) à 1 (écrase).
export const MATCHUPS: Record<string, Record<string, number>> = {
  assault: { grenadier: -0.16, bazoo: -0.33, buggy: 0.37, apcs: -0.36, tank: -0.59, rtank: -0.34, artil: -0.45, heli: 0.79, chopper: -0.38, jet: -0.40, bomber: 0.89, gturret: -0.44, biggunturret: -0.79, cannon: 0.87 },
  grenadier: { assault: 0.16, bazoo: -0.43, buggy: -0.54, apcs: -0.69, tank: -0.78, rtank: -0.63, artil: -0.65, heli: -1.00, chopper: -1.00, jet: -1.00, bomber: -1.00, gturret: -0.77, biggunturret: -0.83, cannon: 0.47 },
  bazoo: { assault: 0.33, grenadier: 0.43, buggy: -0.33, apcs: -0.64, tank: -0.63, rtank: -0.34, artil: -0.28, heli: 0.58, chopper: -0.45, jet: -0.22, bomber: 0.02, gturret: -0.57, biggunturret: -0.77, cannon: 0.53 },
  buggy: { assault: -0.37, grenadier: 0.54, bazoo: 0.33, apcs: -0.68, tank: -0.39, rtank: -0.28, artil: 0.23, heli: -1.00, chopper: -1.00, jet: -1.00, bomber: -1.00, gturret: -0.59, biggunturret: -0.90, cannon: 0.79 },
  apcs: { assault: 0.36, grenadier: 0.69, bazoo: 0.64, buggy: 0.68, tank: 0.54, rtank: 0.52, artil: 0.62, heli: 0.87, chopper: 0.51, jet: 0.49, bomber: 0.92, gturret: -0.40, biggunturret: -0.24, cannon: 0.73 },
  tank: { assault: 0.59, grenadier: 0.78, bazoo: 0.63, buggy: 0.39, apcs: -0.54, rtank: 0.26, artil: 0.36, heli: 0.66, chopper: -0.15, jet: 0.10, bomber: 0.64, gturret: -0.36, biggunturret: -0.15, cannon: 0.60 },
  rtank: { assault: 0.34, grenadier: 0.63, bazoo: 0.34, buggy: 0.28, apcs: -0.52, tank: -0.26, artil: 0.45, heli: 0.44, chopper: -0.44, jet: 0.04, bomber: 0.57, gturret: -0.42, biggunturret: -0.44, cannon: 0.47 },
  artil: { assault: 0.45, grenadier: 0.65, bazoo: 0.28, buggy: -0.23, apcs: -0.62, tank: -0.36, rtank: -0.45, heli: -1.00, chopper: -1.00, jet: -1.00, bomber: -1.00, gturret: -0.57, biggunturret: -0.40, cannon: -0.10 },
  heli: { assault: -0.79, grenadier: 1.00, bazoo: -0.58, buggy: 1.00, apcs: -0.87, tank: -0.66, rtank: -0.44, artil: 1.00, chopper: -0.59, jet: -0.59, bomber: 1.00, gturret: -0.13, biggunturret: 0.24, cannon: 0.83 },
  chopper: { assault: 0.38, grenadier: 1.00, bazoo: 0.45, buggy: 1.00, apcs: -0.51, tank: 0.15, rtank: 0.44, artil: 1.00, heli: 0.59, jet: 0.14, bomber: 1.00, gturret: 0.09, biggunturret: 0.32, cannon: 0.83 },
  jet: { assault: 0.40, grenadier: 1.00, bazoo: 0.22, buggy: 1.00, apcs: -0.49, tank: -0.10, rtank: -0.04, artil: 1.00, heli: 0.59, chopper: -0.14, bomber: 1.00, gturret: -0.64, biggunturret: -0.52, cannon: 0.83 },
  bomber: { assault: -0.89, grenadier: 1.00, bazoo: -0.02, buggy: 1.00, apcs: -0.92, tank: -0.64, rtank: -0.57, artil: 1.00, heli: -1.00, chopper: -1.00, jet: -1.00, gturret: -0.95, biggunturret: -0.94, cannon: 1.00 },
}
