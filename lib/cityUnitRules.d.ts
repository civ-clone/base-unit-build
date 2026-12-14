import { ClientRegistry } from '@civ-clone/core-client/ClientRegistry';
import { CityBuildRegistry } from '@civ-clone/core-city-build/CityBuildRegistry';
import { CityGrowthRegistry } from '@civ-clone/core-city-growth/CityGrowthRegistry';
import { CityRegistry } from '@civ-clone/core-city/CityRegistry';
import { Engine } from '@civ-clone/core-engine/Engine';
import { UnitImprovementRegistry } from '@civ-clone/core-unit-improvement/UnitImprovementRegistry';
import { UnitRegistry } from '@civ-clone/core-unit/UnitRegistry';
import BuildingComplete from '@civ-clone/core-city-build/Rules/BulidingComplete';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import Created from '@civ-clone/core-city/Rules/Created';
import Player from '@civ-clone/core-player/Player';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import UnitImprovement from '@civ-clone/core-unit-improvement/UnitImprovement';
export interface CityUnitDependencies {
  cityBuildRegistry?: CityBuildRegistry;
  cityGrowthRegistry?: CityGrowthRegistry;
  cityRegistry?: CityRegistry;
  clientRegistry?: ClientRegistry;
  engine?: Engine;
  unitImprovementRegistry?: UnitImprovementRegistry;
  unitRegistry?: UnitRegistry;
}
/** Which improvements Settlers lose with their city: those of the classes listed, or those a filter picks. */
export type LostWithCity =
  | (typeof UnitImprovement)[]
  | ((improvement: UnitImprovement, unit: Unit) => boolean);
/** `lostWithCity` as a filter. */
export declare const lostWithCityFilter: (
  lostWithCity: LostWithCity
) => (improvement: UnitImprovement, unit: Unit) => boolean;
export interface CityUnitOptions {
  defenders: (typeof Unit)[];
  homeCity: (player: Player, tile: Tile, excluded: City | null) => City | null;
  lostWithCity: LostWithCity;
  defectingCauses: (abstract new (...args: any[]) => unknown)[];
}
/** The id of a ruleset's rule that starts a person's new city on a defender, for a rule set to supersede. */
export declare const firstBuildDefenderRuleId: (prefix: string) => string;
/** The id of a ruleset's rule that has a person's city build another of the unit it finished, for a rule set. */
export declare const repeatUnitRuleId: (prefix: string) => string;
/**
 * A ruleset's city rules about units, by type, with ids `<prefix>:city/<type>/<name>` as civ1-unit's are: a new city's
 * first defender, repeating a unit, Settlers costing their city a citizen (and abandoning a size-1 city that
 * isn't its player's last), and units defecting with a city.
 */
export declare const cityUnitRules: (
  prefix: string,
  {
    cityBuildRegistry,
    cityGrowthRegistry,
    cityRegistry,
    clientRegistry,
    engine,
    unitImprovementRegistry,
    unitRegistry,
  }: CityUnitDependencies,
  { defenders, homeCity, lostWithCity, defectingCauses }: CityUnitOptions
) => {
  created: Created[];
  buildingComplete: BuildingComplete[];
  captured: Captured[];
};
export default cityUnitRules;
