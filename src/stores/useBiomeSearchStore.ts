import { Identifier } from "mc-datapack-loader";
import { defineStore } from "pinia";
import { computed, reactive, ref } from "vue";
import { WorldgenEngine } from "../worldgenEngine/WorldgenEngine";
import { useSettingsStore } from "./useSettingsStore";
import { versionMetadata } from "../util/VersionMetadata";


export const useSearchStore = defineStore('search', () => {
    const settingsStore = useSettingsStore()
    const biomes = reactive<Set<string>>(new Set())
    const structures = reactive<Set<string>>(new Set())

    const disabled = ref(false)

    const structure_sets = computed(() => {
        const worldgenEngine = versionMetadata[settingsStore.mc_version].worldgenEngine

        structures.size

        const {sets, unsupported_sets} = worldgenEngine.getStructureSetsForStructures(structures)

        return {sets, has_invalid: unsupported_sets.length > 0}
    })

    return {biomes, structures, structure_sets, disabled}
})
