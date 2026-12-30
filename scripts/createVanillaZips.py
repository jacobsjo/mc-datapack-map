import requests
import zipfile
import io
from pathlib import Path
import shutil
from shutil import copytree
import os
from checksumdir import dirhash

TMP_PATH = "/tmp/jacobsjo/createVanillaZips/"
DATAPACK_PATH = TMP_PATH + "data/minecraft/datapacks/"

REQUIRED_STRUCTURE_TEMPLATES = [
    "ancient_city/city_center/city_center_",
    "bastion/units/air_base",
    "bastion/hoglin_stable/air_base",
    "bastion/treasure/big_air_full",
    "bastion/bridge/starting_pieces/entrance_base",
    "pillager_outpost/base_plate",
    "trail_ruins/tower/tower_",
    "village/plains/town_centers/",
    "village/desert/town_centers/",
    "village/savanna/town_centers/",
    "village/snowy/town_centers/",
    "village/taiga/town_centers/",
    "village/plains/zombie/town_centers/",
    "village/desert/zombie/town_centers/",
    "village/savanna/zombie/town_centers/",
    "village/snowy/zombie/town_centers/",
    "village/taiga/zombie/town_centers/",
    "trial_chambers/corridor/end",
]

REQUIRED_DATA_TYPES = [
    "worldgen/world_preset",
    "worldgen/density_function",
    "worldgen/noise",
    "worldgen/noise_settings",
    "worldgen/biome",
    "worldgen/structure",
    "worldgen/structure_set",
    "worldgen/template_pool",
    "worldgen/multi_noise_biome_source_parameter_list",
    "dimension_type",
    "tags/worldgen/world_preset",
    "tags/worldgen/biome",
    "tags/worldgen/structure",
]

for path in REQUIRED_STRUCTURE_TEMPLATES:
    REQUIRED_DATA_TYPES.append(f'structures/{path}')
    REQUIRED_DATA_TYPES.append(f'structure/{path}')

REQUIRED_ASSETS_TYPES = [
    "lang/de_de",
    "lang/en_us",
    "lang/fr_fr",
    "lang/pt_br",
    "lang/ru_ru",
    "lang/zh_cn",
    "lang/tr_tr",
    "lang/ja_jp",
    "lang/vi_vn",
    "lang/th_th",
    "lang/he_il"
]

REQUIRED_PATHS = [
    "pack.mcmeta",
    "data/minecraft/datapacks/update_1_20/pack.mcmeta",
    "data/minecraft/datapacks/update_1_21/pack.mcmeta",
    "data/minecraft/datapacks/winter_drop/pack.mcmeta"
]

for path in REQUIRED_DATA_TYPES:
    REQUIRED_PATHS.append(f'data/minecraft/{path}')
    REQUIRED_PATHS.append(f'data/minecraft/datapacks/update_1_20/data/minecraft/{path}')
    REQUIRED_PATHS.append(f'data/minecraft/datapacks/update_1_21/data/minecraft/{path}')
    REQUIRED_PATHS.append(f'data/minecraft/datapacks/winter_drop/data/minecraft/{path}')

for path in REQUIRED_ASSETS_TYPES:
    REQUIRED_PATHS.append("assets/minecraft/" + path)

def download_and_extract(url: str):
    with zipfile.ZipFile(io.BytesIO(requests.get(url).content)) as jar:
        for file in jar.infolist():
            file.filename = file.filename.split('/', 1)[1]
            for path in REQUIRED_PATHS:
                if (file.filename.startswith(path)):
                    jar.extract(file, TMP_PATH)

def download_file(url: str, path: str):
    r = requests.get(url)
    with open(path, 'wb') as f:
        f.write(r.content)

def main(version: str, include_datapack: str = "", suffix: str = "", additional_biome_preset: str = ""):
    print(version + ":")
    if not os.path.isfile("public/vanilla_datapacks/vanilla" + suffix + ".zip"):
        # empty temp folder
        print("-> Emptying temp folder")
        emptyTmp()

        # get client jar
        print("-> Getting client data")
        download_and_extract(f'https://github.com/misode/mcmeta/archive/refs/{version}-assets-json.zip')
        download_and_extract(f'https://github.com/misode/mcmeta/archive/refs/{version}-data.zip')

        # add datapack base
        print("-> Copying base files")
        copytree("vanilla_datapack_base/", TMP_PATH, dirs_exist_ok=True)

        # zip back up
        print("-> Creating zip files")
        if include_datapack != "":
            shutil.make_archive("public/vanilla_datapacks/vanilla" + suffix + "_" + include_datapack, 'zip', DATAPACK_PATH + include_datapack + "/")
            shutil.rmtree(DATAPACK_PATH + include_datapack + "/")

        shutil.make_archive("public/vanilla_datapacks/vanilla" + suffix, 'zip', TMP_PATH)

        print("-> Done creating vanilla datapacks")
    else:
        print("-> Skipped creating vanilla datapacks (file exists)")

    if not os.path.isdir(f'public/biome_parameters/minecraft{suffix}'):
        # download biome parameters
        print("-> Collecting biome parameters")
        os.makedirs(f'public/biome_parameters/minecraft{suffix}', exist_ok=True)
        download_file(f'https://raw.githubusercontent.com/Ersatz77/mcdata/refs/{version}/generated/reports/biome_parameters/minecraft/overworld.json', f'public/biome_parameters/minecraft{suffix}/overworld.json')
        download_file(f'https://raw.githubusercontent.com/Ersatz77/mcdata/refs/{version}/generated/reports/biome_parameters/minecraft/nether.json', f'public/biome_parameters/minecraft{suffix}/nether.json')

        if additional_biome_preset != "":
            download_file(f'https://raw.githubusercontent.com/Ersatz77/mcdata/refs/{version}/generated/reports/biome_parameters/minecraft/{additional_biome_preset}.json', f'public/biome_parameters/minecraft{suffix}/{additional_biome_preset}.json')
    else:
        print("-> Skipped collecting biome parameters (dir exists)")

    print("")


def emptyTmp():
    tmppath = Path(TMP_PATH)
    if (tmppath.exists() and tmppath.is_dir()):
        shutil.rmtree(tmppath)

def invalidateIfNeeded():
    base_hash_new = dirhash('vanilla_datapack_base', 'md5')
    try:
        with open('public/vanilla_datapacks/base_hash', 'r') as file:
            base_hash_old = file.read()
    except FileNotFoundError:
        base_hash_old = ""

    if (base_hash_old != base_hash_new):
        shutil.rmtree("public/vanilla_datapacks", ignore_errors=True)
        os.makedirs('public/vanilla_datapacks')
        with open('public/vanilla_datapacks/base_hash', 'x') as file:
            file.write(base_hash_new)

        print("Regnerating all vanilla datapacks because vanilla datapack base changed")

if __name__ == "__main__":
    invalidateIfNeeded()
    main('tags/1.19.4', "update_1_20", "_1_19", "overworld_update_1_20")
    main('tags/1.20.1', "", "_1_20")
    main('tags/1.20.2', "", "_1_20_2")
    main('tags/1.20.4', "update_1_21", "_1_20_4")
    main('tags/1.20.6', "update_1_21", "_1_20_6")
    main('tags/1.21', "", "_1_21")
    main('tags/1.21.3', "winter_drop", "_1_21_3", "overworld_winter_drop")
    main('tags/1.21.4', "", "_1_21_4")
    main('tags/1.21.5', "", "_1_21_5")
    main('tags/1.21.8', "", "_1_21_8")
    main('tags/1.21.10', "", "_1_21_10")
    main('tags/1.21.11', "", "_1_21_11")
    main('tags/26.1', "", "_26_1")
    main('tags/26.2', "", "_26_2")
    main('tags/26.3', "", "_26_3")
    main('tags/26.4', "", "_26_4")

