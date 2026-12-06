
<script setup lang="ts">
import { useSearchStore } from '../../stores/useBiomeSearchStore'
import ListDropdown from './ListDropdown.vue';
import { useI18n } from 'vue-i18n';
import { Identifier } from 'mc-datapack-loader';
import { versionMetadata } from '../../util/VersionMetadata';
import { useSettingsStore } from '../../stores/useSettingsStore';

const i18n = useI18n()

const searchStore = useSearchStore()
const settingsStore = useSettingsStore()

function toggleBiome(biome: Identifier){
    if (searchStore.biomes.has(biome.toString())){
        searchStore.biomes.delete(biome.toString())
    } else {
        searchStore.biomes.add(biome.toString())
    }
    searchStore.$patch({disabled: false})
}

function disableGroup(group: string){
    [...searchStore.biomes].forEach(biome => {
        if (biome.startsWith(group + ":"))
            searchStore.biomes.delete(biome)
    });
    searchStore.$patch({disabled: false})
}

</script>


<template>
    <ListDropdown
        :type="'biome'"
        :placeholder="i18n.t('dropdown.search_biome.placeholder')"
        :entries="versionMetadata[settingsStore.mc_version].worldgenEngine.getBiomes()"
        :selected="searchStore.biomes"
        :colors="versionMetadata[settingsStore.mc_version].worldgenEngine.biomeColors"
        @toggle="toggleBiome"
        @disableGroup="disableGroup" />
</template>

<style scoped>

</style>