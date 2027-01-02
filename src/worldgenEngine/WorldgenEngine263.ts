import { BiomeSource, Climate, DensityFunction, Holder, HolderSet, Json, NbtFile, NoiseChunkGenerator, NoiseGeneratorSettings, NormalNoise, RandomState, Registry, Structure, StructurePlacement, StructureSet, StructureTemplatePool, WorldgenRegistries, WorldgenStructure } from "deepslate-26.3"
import { AnonymousDatapack, Identifier, ResourceLocation } from "mc-datapack-loader"
import { getCustomDensityFunction, SpawnTargetAlgorithm } from "../util"
import { BiomeColors } from "../util/BiomeColors"
import { StructureIcons } from "../util/StructureIcons"
import { findMineshaftGenerationPoint } from "../util/MineshaftY"
import { WorldgenEngine } from "./WorldgenEngine"
import { BlockPos, ChunkPos } from "../util/types"

type RegisryMessage = {[key: string]: {[key: string]: unknown}}

type Message = {
    mc_version: string,
    registries: RegisryMessage
    biomeColors?: unknown,
    structureIcons?: unknown
}

// Deepslate 0.28.0 leaves MineshaftStructure.findGenerationPoint unimplemented.
// Supply the vanilla bounding-box/RNG calculation to obtain the mineshaft's Y.
function parseMapStructure(obj: unknown): WorldgenStructure {
    const structure = WorldgenStructure.fromJson(obj)
    if (structure instanceof WorldgenStructure.MineshaftStructure) {
        const type = (structure as unknown as {type: 'normal' | 'mesa'}).type
        structure.findGenerationPoint = (chunkX, chunkZ, random, context): BlockPos =>
            findMineshaftGenerationPoint(chunkX, chunkZ, random, context, type)
    }
    // Validate the surrounding ocean biomes for monument generation.
    if (structure instanceof WorldgenStructure.OceanMonumentStructure) {
        let surroundingBiomes: Set<string> | undefined

        ;(structure as WorldgenStructure).findGenerationPoint = (chunkX, chunkZ, _random, context) => {
            if (!surroundingBiomes) {
                const tag = WorldgenRegistries.BIOME.getTagRegistry().get(Identifier.parse("minecraft:required_ocean_monument_surrounding"))
                if (!tag) return undefined
                surroundingBiomes = new Set<string>()
                for (const holder of tag.getEntries()) {
                    const key = holder.key()
                    if (key) surroundingBiomes.add(key.toString())
                }
                if (surroundingBiomes.size === 0) return undefined
            }

            const x = (chunkX << 4) + 9
            const z = (chunkZ << 4) + 9
            // TypeScript's private constructor parameter is a normal property
            // in the published Deepslate class. Respect custom sea levels.
            const seaLevel = (context.chunkGenerator as unknown as {settings?: {seaLevel?: number}}).settings?.seaLevel ?? 63
            const sampler = context.randomState.sampler
            const source = context.biomeSource

            // Vanilla's getBiomesWithin() checks a 3D 29-block cube at
            // quart-biome resolution. Reject candidates adjacent to land.
            const checkBiome = (qx: number, qy: number, qz: number): boolean =>
                surroundingBiomes!.has(source.getBiome(qx, qy, qz, sampler).toString())

            if (!checkBiome(x >> 2, seaLevel >> 2, z >> 2)) return undefined
            for (let qx = (x - 29) >> 2; qx <= ((x + 29) >> 2); qx++) {
                for (let qz = (z - 29) >> 2; qz <= ((z + 29) >> 2); qz++) {
                    for (let qy = (seaLevel - 29) >> 2; qy <= ((seaLevel + 29) >> 2); qy++) {
                        if (!checkBiome(qx, qy, qz)) return undefined
                    }
                }
            }

            const centerX = (chunkX << 4) + 8
            const centerZ = (chunkZ << 4) + 8
            const floorY = context.chunkGenerator.getBaseHeight(centerX, centerZ, "OCEAN_FLOOR_WG", context.randomState) - 1
            return [centerX, floorY, centerZ]
        }
    }
    return structure
}

export class WorldgenEngine263 implements WorldgenEngine {

    constructor (
        private config: {
            vanillaDatapack: string,
        }
    ) {

    }

    #DIMENSION_REGISTRY = new Registry<any>(Identifier.create("dimension"), (obj) => obj)
    #WORLD_PRESET_REGISTRY = new Registry<any>(Identifier.create("worldgen/world_preset"), (obj) => obj)
    #DIMENSION_TYPE_REGISTRY = new Registry<any>(Identifier.create("dimension_type"), (obj) => obj)
    #MULTI_NOISE_BIOME_SOURCE_PARAMETER_LIST_REGISTRY = new Registry<any>(Identifier.create("worldgen/multi_noise_biome_source_parameter_list"), (obj) => obj)

    private loadedDimensions = new Map<string, WorldgenEngine.Dimension>()
    #biomeColor: BiomeColors | undefined
    #structureIcons: StructureIcons | undefined
    #hiddenStructures = new Set<string>()
    #message: Message | undefined
    #mc_version: string | undefined

    public clearDimensions(): void {
        this.loadedDimensions.clear()
    }

    public hasDensityFunction(id: Identifier): boolean {
        return WorldgenRegistries.DENSITY_FUNCTION.has(id)
    }

    public getBiomes(): Identifier[] {
        return WorldgenRegistries.BIOME.keys()
    }

    public getVisibleStructures(): Identifier[] {
        return WorldgenStructure.REGISTRY.keys().filter(s => !this.isStructureHidden(s))
    }

    public getStructureSets(structures?: Identifier[]): Identifier[] {
        return StructureSet.REGISTRY.keys()
    }

    public getStructureSetsForStructures(structures: Set<string>): {sets: Identifier[], unsupported_sets: Identifier[]} {
        console.info(structures)
        const sets: Identifier[] = []
        const unsupported_sets: Identifier[] = []
        for (const id of StructureSet.REGISTRY.keys()){
            const set = StructureSet.REGISTRY.get(id)
            if (!set) continue

            var set_needed = false
            var set_unsupported = false

            for (const entry of set?.structures){
                const structure_id = entry.structure.key()
                if (structure_id && structures.has(structure_id.toString())){
                    set_needed = true
                }
                if (this.isUnsupporedStructure(entry.structure.value())){
                    set_unsupported = true
                }
            }

            if (set_needed){
                if (set_unsupported){
                    unsupported_sets.push(id)
                } else {
                    sets.push(id)
                }
            }
        }

        return {sets, unsupported_sets}
    }


    public getStructureTag(id: Identifier): HolderSet<WorldgenStructure> | undefined {
        return WorldgenStructure.REGISTRY.getTagRegistry().get(id)
    }

    public isUnsupporedStructure(s: WorldgenStructure) {
        return s instanceof WorldgenStructure.NetherFossilStructure || s instanceof WorldgenStructure.RuinedPortalStructure
    }

    public async loadFromDatapack(datapack: AnonymousDatapack, mc_version: string) {
        this.#mc_version = mc_version
        this.#message = {
            mc_version: mc_version,
            registries: {}
        }

        const promises: Promise<void>[] = []
        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_DENSITY_FUNCTION, WorldgenRegistries.DENSITY_FUNCTION, (json) => new DensityFunction.HolderHolder(Holder.parser(WorldgenRegistries.DENSITY_FUNCTION, DensityFunction.fromJson)(json))))
        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_NOISE, WorldgenRegistries.NOISE, NormalNoise.fromJson))
        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_STRUCTURE_SET, StructureSet.REGISTRY, StructureSet.fromJson))
        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_TEMPLATE_POOL, StructureTemplatePool.REGISTRY, StructureTemplatePool.fromJson))
        promises.push(this.registerType(datapack, ResourceLocation.STRUCTURE, Structure.REGISTRY, (arrayBuffer) => () => Structure.fromNbt(NbtFile.read(new Uint8Array(arrayBuffer)).root)))
        promises.push(new Promise(async (resolve) => {
            await this.registerType(datapack, ResourceLocation.WORLDGEN_BIOME, WorldgenRegistries.BIOME, () => {return {}})
            await this.registerTag(datapack, ResourceLocation.WORLDGEN_BIOME_TAG, WorldgenRegistries.BIOME)
            await this.registerType(datapack, ResourceLocation.WORLDGEN_STRUCTURE, WorldgenStructure.REGISTRY, parseMapStructure)
            await this.registerTag(datapack, ResourceLocation.WORLDGEN_STRUCTURE_TAG, WorldgenStructure.REGISTRY)
            resolve()
        }))

        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_NOISE_SETTINGS, WorldgenRegistries.NOISE_SETTINGS, (obj) => {
            const settings = NoiseGeneratorSettings.fromJson(obj) as any
            settings.spawnTarget = obj.spawn_target
            return settings
        }))
        promises.push(this.registerType(datapack, ResourceLocation.DIMENSION, this.#DIMENSION_REGISTRY, (obj) => obj))
        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_WORLD_PRESET, this.#WORLD_PRESET_REGISTRY, (obj) => obj))
        promises.push(this.registerType(datapack, ResourceLocation.DIMENSION_TYPE, this.#DIMENSION_TYPE_REGISTRY, (obj) => obj))
        promises.push(this.registerType(datapack, ResourceLocation.WORLDGEN_MULTI_NOISE_BIOME_SOURCE_PRARAMETER_LIST, this.#MULTI_NOISE_BIOME_SOURCE_PARAMETER_LIST_REGISTRY, (obj) => obj))


        promises.push(datapack.get(ResourceLocation.DATA_FILE, new Identifier("c", "worldgen/biome_colors")).then(json => {
            this.#biomeColor = new BiomeColors('c', json as {[key: string]: { r: number, g: number, b: number }})
            this.#message!.biomeColors = json
        }))
        promises.push(datapack.get(ResourceLocation.DATA_FILE, new Identifier("c", "worldgen/structure_icons")).then(json => {
            this.#structureIcons = new StructureIcons('c', json as {[key: string]: {item?: string, name?: string}})
            this.#message!.structureIcons = json
        }))

        await Promise.all(promises)

        this.loadedDimensions.clear()
        this.#updateHiddenStructures()
    }

    private async registerType<T>(datapack: AnonymousDatapack, location: ResourceLocation, registry: Registry<T>, loader: (json: any, id: Identifier) => (T | (() => T))): Promise<void>{
        registry.clear()
        const registryMessage: {[key: string]: unknown} = {}
        await Promise.all((await datapack.getIds(location)).map(id => new Promise<void>(async (resolve) => {
            try {
                const data = await datapack.get(location, id)
                try {
                    registry.register(id, loader(data, id))
                    registryMessage[id.toString()] = data
                } catch (e) {
                    console.warn(`Failed to register ${location.location}: ${id.toString()}: ${e}`)
                }
            } catch (e) {
                console.warn(`Failed to load ${location.location}: ${id.toString()}: ${e}`)
            }
            resolve()
        })))
        this.#message!.registries[registry.key.toString()] = registryMessage
    }

    private async registerTag<T>(datapack: AnonymousDatapack, location: ResourceLocation, registry: Registry<T>){
        await this.registerType(datapack, location, registry.getTagRegistry(), (json, id) => HolderSet.fromJson<T>(registry, json, id))
    }


    public loadFromMessage(message: any){ // Message
        this.#mc_version = message.mc_version
        this.registerTypeFromMessage(message.registries, WorldgenRegistries.DENSITY_FUNCTION, (json) => new DensityFunction.HolderHolder(Holder.parser(WorldgenRegistries.DENSITY_FUNCTION, DensityFunction.fromJson)(json)))
        this.registerTypeFromMessage(message.registries, WorldgenRegistries.NOISE, NormalNoise.fromJson)
        this.registerTypeFromMessage(message.registries, StructureSet.REGISTRY, StructureSet.fromJson)
        this.registerTypeFromMessage(message.registries, StructureTemplatePool.REGISTRY, StructureTemplatePool.fromJson)
        this.registerTypeFromMessage(message.registries, Structure.REGISTRY, (arrayBuffer) => () => Structure.fromNbt(NbtFile.read(new Uint8Array(arrayBuffer)).root))
        this.registerTypeFromMessage(message.registries, WorldgenRegistries.BIOME, () => {return {}})
        this.registerTagFromMessage(message.registries, WorldgenRegistries.BIOME)
        this.registerTypeFromMessage(message.registries, WorldgenStructure.REGISTRY, parseMapStructure)
        this.registerTagFromMessage(message.registries, WorldgenStructure.REGISTRY)

        this.registerTypeFromMessage(message.registries, WorldgenRegistries.NOISE_SETTINGS, (obj) => {
            const settings = NoiseGeneratorSettings.fromJson(obj) as any
            settings.spawnTarget = obj.spawn_target
            return settings
        })
        this.registerTypeFromMessage(message.registries, this.#DIMENSION_REGISTRY, (obj) => obj)
        this.registerTypeFromMessage(message.registries, this.#WORLD_PRESET_REGISTRY, (obj) => obj)
        this.registerTypeFromMessage(message.registries, this.#DIMENSION_TYPE_REGISTRY, (obj) => obj)
        this.registerTypeFromMessage(message.registries, this.#MULTI_NOISE_BIOME_SOURCE_PARAMETER_LIST_REGISTRY, (obj) => obj)

        if (message.biomeColors) this.#biomeColor = new BiomeColors('c', message.biomeColors as {[key: string]: { r: number, g: number, b: number }})
        if (message.structureIcons) this.#structureIcons = new StructureIcons('c', message.structureIcons as {[key: string]: {item?: string, name?: string}})

        this.loadedDimensions.clear()
        this.#updateHiddenStructures()
    }

    private registerTypeFromMessage<T>(registryMessages: RegisryMessage, registry: Registry<T>, loader: (json: any, id: Identifier) => (T | (() => T))){
        registry.clear()
        Object.entries(registryMessages[registry.key.toString()]).forEach(entry => {
            const id = Identifier.parse(entry[0])
            const data = entry[1]
            try {
                registry.register(id, loader(data, id))
            } catch (e) {
                console.warn(`Failed to register ${registry.key}: ${id.toString()}: ${e}`)
            }
        })
    }

    private registerTagFromMessage<T>(registryMessages: RegisryMessage, registry: Registry<T>){
        this.registerTypeFromMessage(registryMessages, registry.getTagRegistry(), (json, id) => HolderSet.fromJson<T>(registry, json, id))
    }


    #updateHiddenStructures(){
        this.#hiddenStructures.clear()
        for (const holder of this.getStructureTag(new Identifier("jacobsjo", "hidden_from_map"))?.getEntries() ?? []){
            this.#hiddenStructures.add(holder.key()?.toString() ?? "")
        }
    }

    public getMessage(): any{
        return this.#message
    }


    get structureIcons() {
        return this.#structureIcons!
    }

    get biomeColors() {
        return this.#biomeColor!
    }

    public isStructureHidden(id: Identifier) {
        const name = id.toString()
        // These structures have generation-point support in this engine.
        if (name === "minecraft:mineshaft" || name === "minecraft:mineshaft_mesa" || name === "minecraft:monument") return false
        return this.#hiddenStructures.has(name)
    }

    public async getDimension(dimensionId: Identifier, worldPresetId: Identifier, seed: bigint, overrideBiomeSource?: unknown): Promise<WorldgenEngine.Dimension | undefined>{
        const cacheString = `${worldPresetId.toString()};${dimensionId.toString()}`

        if (overrideBiomeSource || !this.loadedDimensions.has(cacheString)){
            let dimensionJson: any
            
            if (this.#DIMENSION_REGISTRY.has(dimensionId)) {
                dimensionJson = this.#DIMENSION_REGISTRY.get(dimensionId)
            } else {
                const worldPresetJson = this.#WORLD_PRESET_REGISTRY.get(worldPresetId) as { dimensions: { [key: string]: any } }
                dimensionJson = worldPresetJson.dimensions[dimensionId.toString()]
            }

            // get level height from dimension type
            const dimensionTypeId = Identifier.parse(dimensionJson.type)
            const dimensionTypeJson = this.#DIMENSION_TYPE_REGISTRY.get(dimensionTypeId)
            const levelHeight = {minY: dimensionTypeJson.min_y, height: dimensionTypeJson.height}

            const generator = Json.readObject(dimensionJson.generator) ?? {}
            if (generator?.type !== "minecraft:noise") {
                // flat worlds etc. are not supported
                throw new Error("Dimension without noise generator")
            }

            // get Noise Settings json (from inline or from datapack)
            let noiseGeneratorSettings: NoiseGeneratorSettings
            let noiseSettingsId: Identifier | undefined
            if (typeof generator.settings === "object") {
                noiseGeneratorSettings = NoiseGeneratorSettings.fromJson(generator.settings) ?? {}
            } else if (typeof generator.settings === "string") {
                noiseSettingsId = Identifier.parse(Json.readString(generator.settings) ?? "")
                noiseGeneratorSettings = WorldgenRegistries.NOISE_SETTINGS.get(noiseSettingsId)!
            } else {
                throw new Error("Malformed generator")
            }

            // if multi noise is using preset, fill in Build-In biome list
            const biomeSourceJson = Json.readObject(overrideBiomeSource ?? generator.biome_source) ?? {}
            if (biomeSourceJson.type === "minecraft:multi_noise" && "preset" in biomeSourceJson) {
                let preset = Json.readString(biomeSourceJson.preset) ?? ""
                const preset_id = Identifier.parse(preset)
                if (this.#MULTI_NOISE_BIOME_SOURCE_PARAMETER_LIST_REGISTRY.has(preset_id)) {
                    const parameter_list = this.#MULTI_NOISE_BIOME_SOURCE_PARAMETER_LIST_REGISTRY.get(preset_id) as { preset: string }
                    preset = parameter_list.preset
                }

                const response = await fetch(`/biome_parameters/minecraft_${this.config.vanillaDatapack}/${Identifier.parse(preset).path}.json`)
                const json = await response.json()

                biomeSourceJson.biomes = json.biomes
            }

            const biomeSource = BiomeSource.fromJson(biomeSourceJson)
            const randomState = new RandomState(noiseGeneratorSettings, seed)
            const sampler = Climate.Sampler.fromRouter(randomState.router)

            const surfaceDensityFunctionId = getCustomDensityFunction(this, "snowcapped_surface", noiseSettingsId ?? Identifier.create("empty"), dimensionId)
            let surfaceDensityFunction: DensityFunction | undefined
            if (surfaceDensityFunctionId !== undefined){
                surfaceDensityFunction = new DensityFunction.HolderHolder(
                    Holder.reference(WorldgenRegistries.DENSITY_FUNCTION, surfaceDensityFunctionId))
                        .mapAll(randomState.createVisitor(
                            noiseGeneratorSettings.legacyRandomSource
                        ))
            }
            
            const terrainDensityFunctionId = getCustomDensityFunction(this, "map_simple_terrain", noiseSettingsId ?? Identifier.create("empty"), dimensionId)
            let terrainDensityFunction: DensityFunction | undefined
            if (terrainDensityFunctionId !== undefined){
                terrainDensityFunction = new DensityFunction.HolderHolder(
                    Holder.reference(WorldgenRegistries.DENSITY_FUNCTION, terrainDensityFunctionId))
                        .mapAll(randomState.createVisitor(
                            noiseGeneratorSettings.legacyRandomSource
                        ))
            }

            const structureGenerationContext: WorldgenStructure.GenerationContext = {
                chunkGenerator: new NoiseChunkGenerator(biomeSource, noiseGeneratorSettings),
                seed,
                biomeSource,
                levelHeight,
                randomState
            }

            const spawnPoint = this.calculateSpawnPoint(sampler, false, Json.readArray((noiseGeneratorSettings as any).spawnTarget ?? [], Climate.ParamPoint.fromJson) ?? [])

            this.loadedDimensions.set(cacheString, new class implements WorldgenEngine.Dimension {
                getBiome(x: number, y: number, z: number): Identifier {
                    return biomeSource.getBiome(x, y, z, sampler)
                }

                getSurface(x: number, y: number, z: number): number | undefined {
                    return surfaceDensityFunction?.compute(DensityFunction.context(x, y, z))
                }

                getTerrain(x: number, y: number, z: number): number | undefined {
                    return terrainDensityFunction?.compute(DensityFunction.context(x, y, z))
                }

                hasSurface(): boolean {
                    return surfaceDensityFunction !== undefined
                }

                hasTerrain(): boolean {
                    return terrainDensityFunction !== undefined
                }

                getLevelHeight(){
                    return levelHeight
                }

                getSeaLevel() {
                    return noiseGeneratorSettings.seaLevel
                }

                getStructureSet(id: Identifier): WorldgenEngine.StructureSet | undefined{
                    const set = StructureSet.REGISTRY.get(id)
                    if (set === undefined)
                        return undefined

                    return new class implements WorldgenEngine.StructureSet {
                        prepare(): void {
                            if (set.placement instanceof StructurePlacement.ConcentricRingsStructurePlacement){
                                set.placement.prepare(biomeSource, sampler, seed)
                            }
                        }

                        getPotentialStructureChunks(minChunkX: number, minChunkZ: number, maxChunkX: number, maxChunkZ: number): ChunkPos[] {
                            const chunks = set.placement.getPotentialStructureChunks(seed, minChunkX, minChunkZ, maxChunkX, maxChunkZ)
                            // Mineshafts may be placed in every chunk. Drop most chunks
                            // before scheduling potentially costly biome checks.
                            const hasMineshaft = set.structures.some(entry => entry.structure.value() instanceof WorldgenStructure.MineshaftStructure)
                            return hasMineshaft ? chunks.filter(([x, z]) => set.placement.isStructureChunk(seed, x, z)) : chunks
                        }

                        getStructureInChunk(chunkX: number, chunkZ: number): { id: Identifier; pos: BlockPos } | undefined {
                            return set.getStructureInChunk(chunkX, chunkZ, structureGenerationContext)
                        }
                        
                        getMinZoom() {
                            if (set.placement instanceof StructurePlacement.ConcentricRingsStructurePlacement){
                                return -2
                            } else if (set.placement instanceof StructurePlacement.RandomSpreadStructurePlacement) {
                                const chunkFrequency = (set.placement.frequency) / (set.placement.spacing * set.placement.spacing)
                                return -Math.log2(1/(chunkFrequency * 128))
                            }
                            return 2
                        }
                    }()
                }  
                
                getSpawnPoint(): [number, number] {
                    return spawnPoint
                }

            }())
        }
        return this.loadedDimensions.get(cacheString)!
    }

    private calculateSpawnPoint(climateSampler: Climate.Sampler, legacy: boolean, paramPoints: Climate.ParamPoint[]): [number, number] {
        if (paramPoints.length === 0){
            return [0, 0]
        }
        var result: [number, number] = [0, 0]
        var result_fitness = getFitness(0, 0)

        radialSearch(2048, 512, 0, 0)
        radialSearch(512, 32, result[0], result[1])

        return result

        function getFitness(x: number, z: number){
            const climate = climateSampler.sample(x >> 2, 0, z >> 2)
            const surfaceClimate = Climate.target(climate.temperature, climate.humidity, climate.continentalness, climate.erosion, 0, climate.weirdness)            
            const climateFitness = Math.min(...paramPoints.map(p => p.fittness(surfaceClimate)))

            if (legacy) {
                const distanceFitness = Math.pow((x * x + z * z) / (2500 * 2500),2);
                return distanceFitness + climateFitness
            } else {
                return BigInt(x*x + z*z) + BigInt(2048 * 2048) * BigInt(Math.floor(10000 * 10000 * climateFitness))
            }
        }

        function radialSearch(maxRadius: number, radiusStep: number, centerX: number, centerZ: number) {
            var angle = 0
            var radius = radiusStep

            while(radius <= maxRadius) {
                const x = centerX + Math.floor(Math.sin(angle) * radius)
                const z = centerZ + Math.floor(Math.cos(angle) * radius)
                const fitness = getFitness(x, z)
                if (fitness < result_fitness) {
                    result = [x, z];
                    result_fitness = fitness
                }

                angle += radiusStep / radius
                if (angle > Math.PI * 2) {
                    angle = 0
                    radius += radiusStep
                }
            }
        }        
    }
}