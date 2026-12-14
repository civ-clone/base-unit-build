import {
  ClientRegistry,
  instance as clientRegistryInstance,
} from '@civ-clone/core-client/ClientRegistry';
import {
  CityBuildRegistry,
  instance as cityBuildRegistryInstance,
} from '@civ-clone/core-city-build/CityBuildRegistry';
import {
  CityGrowthRegistry,
  instance as cityGrowthRegistryInstance,
} from '@civ-clone/core-city-growth/CityGrowthRegistry';
import {
  CityRegistry,
  instance as cityRegistryInstance,
} from '@civ-clone/core-city/CityRegistry';
import {
  Engine,
  instance as engineInstance,
} from '@civ-clone/core-engine/Engine';
import { High, Low } from '@civ-clone/core-rule/Priorities';
import {
  UnitImprovementRegistry,
  instance as unitImprovementRegistryInstance,
} from '@civ-clone/core-unit-improvement/UnitImprovementRegistry';
import {
  UnitRegistry,
  instance as unitRegistryInstance,
} from '@civ-clone/core-unit/UnitRegistry';
import { BuildableInstance } from '@civ-clone/core-city-build/Buildable';
import BuildingComplete from '@civ-clone/core-city-build/Rules/BulidingComplete';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import CityBuild from '@civ-clone/core-city-build/CityBuild';
import Created from '@civ-clone/core-city/Rules/Created';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import FoundsCities from '@civ-clone/base-unit-trait-founds-cities/FoundsCities';
import Player from '@civ-clone/core-player/Player';
import isHuman from '@civ-clone/base-difficulty/lib/isHuman';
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
export const lostWithCityFilter = (
  lostWithCity: LostWithCity
): ((improvement: UnitImprovement, unit: Unit) => boolean) =>
  typeof lostWithCity === 'function'
    ? lostWithCity
    : (improvement: UnitImprovement): boolean =>
        lostWithCity.some(
          (Improvement: typeof UnitImprovement): boolean =>
            improvement instanceof Improvement
        );

export interface CityUnitOptions {
  // What a person's new city builds first: the first of these it may build.
  defenders: (typeof Unit)[];
  // Where Settlers that outlive their size-1 city go home (base-unit-build's `homeCity`).
  homeCity: (player: Player, tile: Tile, excluded: City | null) => City | null;
  // What Settlers that outlive their city lose (a veteran's status): the improvements of these classes, or those the
  //  filter picks, given each improvement and the unit.
  lostWithCity: LostWithCity;
  // The causes of a capture that bring the city's units over with it (an incited revolt). None: no rule is made.
  defectingCauses: (abstract new (...args: any[]) => unknown)[];
}

// A unit that founds cities: Settlers.
const foundsCities = (buildItem: BuildableInstance): boolean =>
  buildItem instanceof Unit && buildItem.hasTrait(FoundsCities);

/** The id of a ruleset's rule that starts a person's new city on a defender, for a rule set to supersede. */
export const firstBuildDefenderRuleId = (prefix: string): string =>
  `${prefix}:city/created/first-build-defender`;

/** The id of a ruleset's rule that has a person's city build another of the unit it finished, for a rule set. */
export const repeatUnitRuleId = (prefix: string): string =>
  `${prefix}:city/building-complete/repeat-unit`;

/**
 * A ruleset's city rules about units, by type, with ids `<prefix>:city/<type>/<name>` as civ1-unit's are: a new city's
 * first defender, repeating a unit, Settlers costing their city a citizen (and abandoning a size-1 city that
 * isn't its player's last), and units defecting with a city.
 */
export const cityUnitRules = (
  prefix: string,
  {
    cityBuildRegistry = cityBuildRegistryInstance,
    cityGrowthRegistry = cityGrowthRegistryInstance,
    cityRegistry = cityRegistryInstance,
    clientRegistry = clientRegistryInstance,
    engine = engineInstance,
    unitImprovementRegistry = unitImprovementRegistryInstance,
    unitRegistry = unitRegistryInstance,
  }: CityUnitDependencies,
  { defenders, homeCity, lostWithCity, defectingCauses }: CityUnitOptions
) => {
  const id = (name: string): string => `${prefix}:city/${name}`,
    lost = lostWithCityFilter(lostWithCity),
    shrinkCity = new BuildingComplete(
      id('building-complete/settlers-shrink-city'),
      new Criterion((cityBuild: CityBuild, buildItem: BuildableInstance) =>
        foundsCities(buildItem)
      ),
      new Criterion(
        (cityBuild: CityBuild): boolean =>
          cityGrowthRegistry.getByCity(cityBuild.city()).size() > 1 ||
          cityRegistry.getByPlayer(cityBuild.city().player()).length > 1
      ),
      new Effect((cityBuild: CityBuild, buildItem: BuildableInstance): void => {
        const city = cityBuild.city(),
          cityGrowth = cityGrowthRegistry.getByCity(city);

        if (cityGrowth.size() === 1) {
          (buildItem as Unit).setCity(
            homeCity(city.player(), city.tile(), city)
          );

          unitImprovementRegistry
            .getByUnit(buildItem as Unit)
            .filter((improvement: UnitImprovement): boolean =>
              lost(improvement, buildItem as Unit)
            )
            .forEach((improvement) =>
              unitImprovementRegistry.unregister(improvement)
            );
        }

        cityGrowth.shrink(buildItem);
      })
    );

  return {
    created: [
      new Created(
        // A person's new city starts on the defender it can build (civ-clone/web-renderer#1828), as Civ1's and Civ2's
        //  do. A computer player's city has its own choice instead. Low, so after the ruleset has given the city its
        //  build. A ruleset's enhanced set can supersede it (`firstBuildDefenderRuleId`).
        firstBuildDefenderRuleId(prefix),
        new Low(),
        new Criterion((city: City): boolean =>
          isHuman(city.player(), clientRegistry)
        ),
        new Effect((city: City): void => {
          // Looked for here, not in a criterion: every `Created` rule's criteria are checked before any effect runs, so
          //  the build the ruleset registers in its own `Created` rule isn't there yet when they are. A ruleset without
          //  one gives the city nothing to choose.
          const [cityBuild] = cityBuildRegistry.filter(
            (cityBuild) => cityBuild.city() === city
          );

          if (!cityBuild || cityBuild.building() !== null) {
            return;
          }

          const available = cityBuild
              .available()
              .map((buildItem) => buildItem.item()),
            defender = defenders.find((UnitType) =>
              available.includes(UnitType)
            );

          if (!defender) {
            return;
          }

          cityBuild.build(defender);
        })
      ),
    ],

    buildingComplete: [
      new BuildingComplete(
        // A person's city that finishes a unit builds another, whatever it is, as Civ1's and Civ2's do
        //  (civ-clone/web-renderer#1828). A computer player's city, or one on Auto, is left to choose its own. High,
        //  before the completion is announced, so the announcement can tell the city carried on. A ruleset's enhanced
        //  set can supersede it (`repeatUnitRuleId`).
        repeatUnitRuleId(prefix),
        new High(),
        new Criterion(
          (cityBuild: CityBuild, buildItem: BuildableInstance): boolean =>
            buildItem instanceof Unit &&
            !cityBuild.auto() &&
            isHuman(cityBuild.city().player(), clientRegistry)
        ),
        new Effect(
          (cityBuild: CityBuild, buildItem: BuildableInstance): void => {
            const UnitType = buildItem.constructor as typeof Unit;

            if (
              cityBuild.building() !== null ||
              !cityBuild.getAvailable(UnitType)
            ) {
              return;
            }

            cityBuild.build(UnitType);
          }
        )
      ),
      new BuildingComplete(
        id('building-complete/abandoned'),
        new High(),
        new Criterion(
          (cityBuild: CityBuild, buildItem: BuildableInstance): boolean =>
            shrinkCity.enabled() &&
            foundsCities(buildItem) &&
            cityGrowthRegistry.getByCity(cityBuild.city()).size() === 1 &&
            cityRegistry.getByPlayer(cityBuild.city().player()).length > 1
        ),
        new Effect(
          (cityBuild: CityBuild, buildItem: BuildableInstance): void => {
            engine.emit('city:abandoned', cityBuild.city(), buildItem);
          }
        )
      ),
      shrinkCity,
    ],

    captured:
      defectingCauses.length === 0
        ? []
        : [
            new Captured(
              id('captured/defecting-units'),
              new High(),
              new Criterion(
                (
                  city: City,
                  capturingPlayer: Player,
                  originalPlayer: Player,
                  cause: unknown
                ): boolean =>
                  defectingCauses.some(
                    (Cause): boolean => cause instanceof Cause
                  )
              ),
              new Effect(
                (
                  city: City,
                  capturingPlayer: Player,
                  originalPlayer: Player
                ): void =>
                  [
                    city.tile(),
                    ...city
                      .tile()
                      .getNeighbours()
                      .filter(
                        (tile: Tile): boolean =>
                          cityRegistry.getByTile(tile) === null
                      ),
                  ]
                    .flatMap((tile: Tile): Unit[] =>
                      unitRegistry.getByTile(tile)
                    )
                    .filter(
                      (unit: Unit): boolean => unit.player() === originalPlayer
                    )
                    .forEach((unit: Unit): void =>
                      unit.transfer(capturingPlayer, city)
                    )
              )
            ),
          ],
  };
};

export default cityUnitRules;
