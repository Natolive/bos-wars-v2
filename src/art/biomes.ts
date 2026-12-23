// Ambiance visuelle de chaque carte.

export interface Biome { ground: [string, string, string]; cliff: string; leaf: string; lava: boolean; light: number }

export const BIOMES: Record<string, Biome> = {
  delta: { ground: ['#4f7a3c', '#7a8a48', '#356038'], cliff: '#6c7a70', leaf: '#3f9a48', lava: false, light: 0xf6fff0 },
  mesa: { ground: ['#b5713f', '#d09a5e', '#955432'], cliff: '#a94f30', leaf: '#93923c', lava: false, light: 0xffeed6 },
  caldera: { ground: ['#453f49', '#5b4a49', '#312f39'], cliff: '#38313a', leaf: '#8c5a3a', lava: true, light: 0xffdccb },
  boreal: { ground: ['#b9c8d6', '#dfe8ef', '#8fa3b5'], cliff: '#5f7690', leaf: '#3d6f68', lava: false, light: 0xe6f1ff },
  pont: { ground: ['#6d6b39', '#94803f', '#50592f'], cliff: '#7b7266', leaf: '#c4702a', lava: false, light: 0xfff2dc },
  vents: { ground: ['#5f7f3e', '#8b9450', '#446a39'], cliff: '#6b7568', leaf: '#4a9a3f', lava: false, light: 0xfbffee },
  cendres: { ground: ['#4a4247', '#64504a', '#35323b'], cliff: '#3a333b', leaf: '#94613c', lava: true, light: 0xffe0d0 },
  banquise: { ground: ['#b4c6d8', '#e2ebf2', '#8aa2b8'], cliff: '#56708c', leaf: '#3b6c6a', lava: false, light: 0xe3f0ff },
  battlefield: { ground: ['#5b6638', '#77703f', '#4a5a33'], cliff: '#6e675c', leaf: '#5f8a34', lava: false, light: 0xfff6e2 },
  canyon: { ground: ['#a56b42', '#bd8453', '#8a5636'], cliff: '#a35a37', leaf: '#8a8b3c', lava: false, light: 0xffeed6 },
  river: { ground: ['#4d7040', '#65804a', '#3c5f3a'], cliff: '#66706a', leaf: '#3f8a45', lava: false, light: 0xf2f8ff },
  'volcanic-grounds': { ground: ['#48434a', '#574c4b', '#38353d'], cliff: '#3d3539', leaf: '#6f7a4a', lava: true, light: 0xffe4d6 },
}
