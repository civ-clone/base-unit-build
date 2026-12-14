"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cityUnitRules = exports.repeatUnitRuleId = exports.firstBuildDefenderRuleId = exports.lostWithCityFilter = void 0;
const ClientRegistry_1 = require("@civ-clone/core-client/ClientRegistry");
const CityBuildRegistry_1 = require("@civ-clone/core-city-build/CityBuildRegistry");
const CityGrowthRegistry_1 = require("@civ-clone/core-city-growth/CityGrowthRegistry");
const CityRegistry_1 = require("@civ-clone/core-city/CityRegistry");
const Engine_1 = require("@civ-clone/core-engine/Engine");
const Priorities_1 = require("@civ-clone/core-rule/Priorities");
const UnitImprovementRegistry_1 = require("@civ-clone/core-unit-improvement/UnitImprovementRegistry");
const UnitRegistry_1 = require("@civ-clone/core-unit/UnitRegistry");
const BulidingComplete_1 = require("@civ-clone/core-city-build/Rules/BulidingComplete");
const Captured_1 = require("@civ-clone/core-city/Rules/Captured");
const Created_1 = require("@civ-clone/core-city/Rules/Created");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const FoundsCities_1 = require("@civ-clone/base-unit-trait-founds-cities/FoundsCities");
const isHuman_1 = require("@civ-clone/base-difficulty/lib/isHuman");
const Unit_1 = require("@civ-clone/core-unit/Unit");
/** `lostWithCity` as a filter. */
const lostWithCityFilter = (lostWithCity) => typeof lostWithCity === 'function'
    ? lostWithCity
    : (improvement) => lostWithCity.some((Improvement) => improvement instanceof Improvement);
exports.lostWithCityFilter = lostWithCityFilter;
// A unit that founds cities: Settlers.
const foundsCities = (buildItem) => buildItem instanceof Unit_1.default && buildItem.hasTrait(FoundsCities_1.default);
/** The id of a ruleset's rule that starts a person's new city on a defender, for a rule set to supersede. */
const firstBuildDefenderRuleId = (prefix) => `${prefix}:city/created/first-build-defender`;
exports.firstBuildDefenderRuleId = firstBuildDefenderRuleId;
/** The id of a ruleset's rule that has a person's city build another of the unit it finished, for a rule set. */
const repeatUnitRuleId = (prefix) => `${prefix}:city/building-complete/repeat-unit`;
exports.repeatUnitRuleId = repeatUnitRuleId;
/**
 * A ruleset's city rules about units, by type, with ids `<prefix>:city/<type>/<name>` as civ1-unit's are: a new city's
 * first defender, repeating a unit, Settlers costing their city a citizen (and abandoning a size-1 city that
 * isn't its player's last), and units defecting with a city.
 */
const cityUnitRules = (prefix, { cityBuildRegistry = CityBuildRegistry_1.instance, cityGrowthRegistry = CityGrowthRegistry_1.instance, cityRegistry = CityRegistry_1.instance, clientRegistry = ClientRegistry_1.instance, engine = Engine_1.instance, unitImprovementRegistry = UnitImprovementRegistry_1.instance, unitRegistry = UnitRegistry_1.instance, }, { defenders, homeCity, lostWithCity, defectingCauses }) => {
    const id = (name) => `${prefix}:city/${name}`, lost = (0, exports.lostWithCityFilter)(lostWithCity), shrinkCity = new BulidingComplete_1.default(id('building-complete/settlers-shrink-city'), new Criterion_1.default((cityBuild, buildItem) => foundsCities(buildItem)), new Criterion_1.default((cityBuild) => cityGrowthRegistry.getByCity(cityBuild.city()).size() > 1 ||
        cityRegistry.getByPlayer(cityBuild.city().player()).length > 1), new Effect_1.default((cityBuild, buildItem) => {
        const city = cityBuild.city(), cityGrowth = cityGrowthRegistry.getByCity(city);
        if (cityGrowth.size() === 1) {
            buildItem.setCity(homeCity(city.player(), city.tile(), city));
            unitImprovementRegistry
                .getByUnit(buildItem)
                .filter((improvement) => lost(improvement, buildItem))
                .forEach((improvement) => unitImprovementRegistry.unregister(improvement));
        }
        cityGrowth.shrink(buildItem);
    }));
    return {
        created: [
            new Created_1.default(
            // A person's new city starts on the defender it can build (civ-clone/web-renderer#1828), as Civ1's and Civ2's
            //  do. A computer player's city has its own choice instead. Low, so after the ruleset has given the city its
            //  build. A ruleset's enhanced set can supersede it (`firstBuildDefenderRuleId`).
            (0, exports.firstBuildDefenderRuleId)(prefix), new Priorities_1.Low(), new Criterion_1.default((city) => (0, isHuman_1.default)(city.player(), clientRegistry)), new Effect_1.default((city) => {
                // Looked for here, not in a criterion: every `Created` rule's criteria are checked before any effect runs, so
                //  the build the ruleset registers in its own `Created` rule isn't there yet when they are. A ruleset without
                //  one gives the city nothing to choose.
                const [cityBuild] = cityBuildRegistry.filter((cityBuild) => cityBuild.city() === city);
                if (!cityBuild || cityBuild.building() !== null) {
                    return;
                }
                const available = cityBuild
                    .available()
                    .map((buildItem) => buildItem.item()), defender = defenders.find((UnitType) => available.includes(UnitType));
                if (!defender) {
                    return;
                }
                cityBuild.build(defender);
            })),
        ],
        buildingComplete: [
            new BulidingComplete_1.default(
            // A person's city that finishes a unit builds another, whatever it is, as Civ1's and Civ2's do
            //  (civ-clone/web-renderer#1828). A computer player's city, or one on Auto, is left to choose its own. High,
            //  before the completion is announced, so the announcement can tell the city carried on. A ruleset's enhanced
            //  set can supersede it (`repeatUnitRuleId`).
            (0, exports.repeatUnitRuleId)(prefix), new Priorities_1.High(), new Criterion_1.default((cityBuild, buildItem) => buildItem instanceof Unit_1.default &&
                !cityBuild.auto() &&
                (0, isHuman_1.default)(cityBuild.city().player(), clientRegistry)), new Effect_1.default((cityBuild, buildItem) => {
                const UnitType = buildItem.constructor;
                if (cityBuild.building() !== null ||
                    !cityBuild.getAvailable(UnitType)) {
                    return;
                }
                cityBuild.build(UnitType);
            })),
            new BulidingComplete_1.default(id('building-complete/abandoned'), new Priorities_1.High(), new Criterion_1.default((cityBuild, buildItem) => shrinkCity.enabled() &&
                foundsCities(buildItem) &&
                cityGrowthRegistry.getByCity(cityBuild.city()).size() === 1 &&
                cityRegistry.getByPlayer(cityBuild.city().player()).length > 1), new Effect_1.default((cityBuild, buildItem) => {
                engine.emit('city:abandoned', cityBuild.city(), buildItem);
            })),
            shrinkCity,
        ],
        captured: defectingCauses.length === 0
            ? []
            : [
                new Captured_1.default(id('captured/defecting-units'), new Priorities_1.High(), new Criterion_1.default((city, capturingPlayer, originalPlayer, cause) => defectingCauses.some((Cause) => cause instanceof Cause)), new Effect_1.default((city, capturingPlayer, originalPlayer) => [
                    city.tile(),
                    ...city
                        .tile()
                        .getNeighbours()
                        .filter((tile) => cityRegistry.getByTile(tile) === null),
                ]
                    .flatMap((tile) => unitRegistry.getByTile(tile))
                    .filter((unit) => unit.player() === originalPlayer)
                    .forEach((unit) => unit.transfer(capturingPlayer, city)))),
            ],
    };
};
exports.cityUnitRules = cityUnitRules;
exports.default = exports.cityUnitRules;
//# sourceMappingURL=cityUnitRules.js.map