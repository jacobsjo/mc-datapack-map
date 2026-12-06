
<script setup lang="ts">
import { useSearchStore } from '../../stores/useBiomeSearchStore.js'
import ListDropdown from './ListDropdown.vue';
import { useLoadedDimensionStore } from '../../stores/useLoadedDimensionStore.js';
import { useI18n } from 'vue-i18n';
import { Identifier } from 'mc-datapack-loader';
import { WorldgenEngine } from '../../worldgenEngine/WorldgenEngine.js';
import { versionMetadata } from '../../util/VersionMetadata.js';
import { useSettingsStore } from '../../stores/useSettingsStore.js';

const {t, locale} = useI18n()

const searchStore = useSearchStore()
const loadedDimensionStore = useLoadedDimensionStore()
const settingsStore = useSettingsStore()

function toggleStructure(structure: Identifier){
    if (searchStore.structures.has(structure.toString())){
        searchStore.structures.delete(structure.toString())
    } else {
        searchStore.structures.add(structure.toString())
    }
    searchStore.$patch({}) // call $subscribe, not sure why this is necessary
}

function disableGroup(group: string){
    [...searchStore.structures].forEach(structure => {
        if (structure.startsWith(group + ":"))
            searchStore.structures.delete(structure)
    });
}

</script>

<template>
    <ListDropdown
        :type="'structure'"
        :placeholder="t('dropdown.structure_positions.placeholder')"
        :entries="versionMetadata[settingsStore.mc_version].worldgenEngine.getVisibleStructures()"
        :icons="versionMetadata[settingsStore.mc_version].worldgenEngine.structureIcons"
        :selected="searchStore.structures"
        @toggle="toggleStructure"
        @disableGroup="disableGroup" />
</template>

<style scoped>

</style>