import type { Specs } from '../card/call';
import type { SceneDef } from '../engine/types';
import tree from './tree.js';
import treeSource from './tree.js?raw';
import santa from './santa.js';
import santaSource from './santa.js?raw';
import flower from './flower.js';
import flowerSource from './flower.js?raw';
import aurora from './aurora.js';
import auroraSource from './aurora.js?raw';
import fireworks from './fireworks.js';
import fireworksSource from './fireworks.js?raw';
import heart from './heart.js';
import heartSource from './heart.js?raw';
import cake from './cake.js';
import cakeSource from './cake.js?raw';
import globe from './globe.js';
import globeSource from './globe.js?raw';
import balloons from './balloons.js';
import balloonsSource from './balloons.js?raw';
import space from './space.js';
import spaceSource from './space.js?raw';
import rain from './rain.js';
import rainSource from './rain.js?raw';
import cat from './cat.js';
import catSource from './cat.js?raw';
import sakura from './sakura.js';
import sakuraSource from './sakura.js?raw';
import seasons from './seasons.js';
import seasonsSource from './seasons.js?raw';
import whale from './whale.js';
import whaleSource from './whale.js?raw';
import train from './train.js';
import trainSource from './train.js?raw';

/** Порядок задаёт галерею и кнопку «ещё одну». */
const all: [SceneDef, string][] = [
  [tree as SceneDef, treeSource],
  [santa as SceneDef, santaSource],
  [flower as SceneDef, flowerSource],
  [aurora as SceneDef, auroraSource],
  [fireworks as SceneDef, fireworksSource],
  [heart as SceneDef, heartSource],
  [cake as SceneDef, cakeSource],
  [globe as SceneDef, globeSource],
  [balloons as SceneDef, balloonsSource],
  [space as SceneDef, spaceSource],
  [rain as SceneDef, rainSource],
  [cat as SceneDef, catSource],
  [sakura as SceneDef, sakuraSource],
  [seasons as SceneDef, seasonsSource],
  [whale as SceneDef, whaleSource],
  [train as SceneDef, trainSource],
];
export const scenes: Record<string, SceneDef> = Object.fromEntries(all.map(([s]) => [s.name, s]));
export const specs: Specs = Object.fromEntries(all.map(([s]) => [s.name, s.params]));
export const sceneSource: Record<string, string> = Object.fromEntries(all.map(([s, source]) => [s.name, source]));
