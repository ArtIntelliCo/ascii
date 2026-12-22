import type { Specs } from '../card/call';
import type { SceneDef } from '../engine/types';
import tree from './tree.js';
import treeSource from './tree.js?raw';

/** Порядок задаёт галерею. */
export const scenes: Record<string, SceneDef> = { tree };
export const specs: Specs = Object.fromEntries(Object.entries(scenes).map(([name, s]) => [name, s.params]));
export const sceneSource: Record<string, string> = { tree: treeSource };
