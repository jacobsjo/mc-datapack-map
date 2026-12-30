import { PackFormat, ResourceLocation } from "mc-datapack-loader"
import { SpawnTargetAlgorithm } from "../util"
import { WorldgenEngine } from "../worldgenEngine/WorldgenEngine"
import { WorldgenEngine262 } from "../worldgenEngine/WorldgenEngine262"
import { WorldgenEngine263 } from "../worldgenEngine/WorldgenEngine263"

type Metadata = {
	vanillaDatapack: string,
	datapackFormat: PackFormat,
	canonicalNames: string[],
	experimentalDatapacks: {
		url: string,
		translation_key: string
	}[],
	worldgenEngine: WorldgenEngine
}

export const versionMetadata: { [version: string]: Metadata } = {
	"1_19": {
		vanillaDatapack: "1_19",
		experimentalDatapacks: [
			{
				url: "1_19_update_1_20",
				translation_key: "dropdown.add.built_in.update_1_20"
			}
		],
		datapackFormat: new PackFormat(12),
		canonicalNames: ["1.19", "1.19.1", "1.19.2", "1.19.3", "1.19.4"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.LEGACY_STRUCTURE,
            dimensionPaddingEnabled: false,
            spawnAlgorithm: SpawnTargetAlgorithm.LEGACY_ZERO_BIASED,
            vanillaDatapack: "1_19"
        })
	},
	"1_20": {
		vanillaDatapack: "1_20",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(15),
		canonicalNames: ["1.20", "1.20.1"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.LEGACY_STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.LEGACY_ZERO_BIASED,
            dimensionPaddingEnabled: false,
    		vanillaDatapack: "1_20",
        })
	},
	"1_20_2": {
		vanillaDatapack: "1_20_2",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(18),
		canonicalNames: ["1.20.2"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.LEGACY_STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.LEGACY_ZERO_BIASED,
            dimensionPaddingEnabled: false,
    		vanillaDatapack: "1_20_2",
        })
	},
	"1_20_4": {
		vanillaDatapack: "1_20_4",
		experimentalDatapacks: [
			{
				url: "1_20_4_update_1_21",
				translation_key: "dropdown.add.built_in.update_1_21"
			}
		],
		datapackFormat: new PackFormat(26),
		canonicalNames: ["1.20.3", "1.20.4"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.LEGACY_STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.LEGACY_ZERO_BIASED,
            dimensionPaddingEnabled: false,
    		vanillaDatapack: "1_20_4",
        })
	},
	"1_20_6": {
		vanillaDatapack: "1_20_6",
		experimentalDatapacks: [
			{
				url: "1_20_6_update_1_21",
				translation_key: "dropdown.add.built_in.update_1_21"
			}
		],
		datapackFormat: new PackFormat(41),
		canonicalNames: ["1.20.5", "1.20.6"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.LEGACY_STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.LEGACY_ZERO_BIASED,
            dimensionPaddingEnabled: false,
    		vanillaDatapack: "1_20_6",
        })
	},
	"1_21_1": {
		vanillaDatapack: "1_21",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(48),
		canonicalNames: ["1.21", "1.21.1"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.LEGACY_ZERO_BIASED,
            dimensionPaddingEnabled: false,
    		vanillaDatapack: "1_21",
        })
	},
	"1_21_3": {
		vanillaDatapack: "1_21_3",
		experimentalDatapacks: [
			{
				"url": "1_21_3_winter_drop",
				"translation_key": "dropdown.add.built_in.winter_drop"
			}
		],
		datapackFormat: new PackFormat(57),
		canonicalNames: ["1.21.2", "1.21.3"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: false,
    		vanillaDatapack: "1_21_3",
        })
	},
	"1_21_4": {
		vanillaDatapack: "1_21_4",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(61),
		canonicalNames: ["1.21.4"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "1_21_4",
        })
	},
	"1_21_5": {
		vanillaDatapack: "1_21_5",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(71),
		canonicalNames: ["1.21.5"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "1_21_5",
        })
	},
	"1_21_8": {
		vanillaDatapack: "1_21_8",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(81),
		canonicalNames: ["1.21.6", "1.21.7", "1.21.8"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "1_21_8",
        })
	},
	"1_21_10": {
		vanillaDatapack: "1_21_10",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(88),
		canonicalNames: ["1.21.9", "1.21.10"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "1_21_10",
        })
	},
	"1_21_11": {
		vanillaDatapack: "1_21_11",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(94, 1),
		canonicalNames: ["1.21.11"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "1_21_11",
        })
	},
	"26_1": {
		vanillaDatapack: "26_1",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(101, 1),
		canonicalNames: ["26.1", "26.1.1", "26.1.2"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "26_1",
        })
	},
	"26_2": {
		vanillaDatapack: "26_2",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(107, 1),
		canonicalNames: ["26.2"],
		worldgenEngine: new WorldgenEngine262({
            structureLocation: ResourceLocation.STRUCTURE,
            spawnAlgorithm: SpawnTargetAlgorithm.BEST_CLIMATE,
            dimensionPaddingEnabled: true,
    		vanillaDatapack: "26_2",
        })
	},
	"26_3": {
		vanillaDatapack: "26_3",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(121, 0),
		canonicalNames: ["26.3"],
		worldgenEngine: new WorldgenEngine263({
    		vanillaDatapack: "26_3",
        })
	},
	"26_4": {
		vanillaDatapack: "26_4",
		experimentalDatapacks: [],
		datapackFormat: new PackFormat(129, 0),
		canonicalNames: ["26.4", "26.4.1"],
		worldgenEngine: new WorldgenEngine263({
    		vanillaDatapack: "26_4",
        })
	}
}