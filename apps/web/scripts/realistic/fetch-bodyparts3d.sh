#!/usr/bin/env sh
# Pulls only the heart meshes out of the official BodyParts3D archives (CC BY 4.0) using HTTP range requests
# (~16 MB instead of ~610 MB). Run from the repository root:  sh apps/web/scripts/realistic/fetch-bodyparts3d.sh
set -e
node apps/web/scripts/realistic/zip-range.mjs https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_BP3D_4.0_obj_99.zip assets-src/bodyparts3d "FJ2417,FJ2418,FJ2419,FJ2420,FJ2421,FJ2422,FJ2423,FJ2424,FJ2425,FJ2426,FJ2427,FJ2429,FJ2430,FJ2431,FJ2432,FJ2433,FJ2434,FJ2435,FJ2436,FJ2437,FJ2438,FJ2439,FJ2966,FJ3411,FJ3413,FJ3645,"
node apps/web/scripts/realistic/zip-range.mjs https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/BodyParts3D_3.0_obj_95.zip assets-src/bodyparts3d-v3 "FMA3736,FMA3768,FMA3802,FMA3818,FMA3840nsn,FMA3862nsn,FMA3895,FMA4685,FMA4706,FMA4707,FMA4713,FMA4720,FMA71567,FMA71669,FMA71670,FMA7234,FMA7235,FMA7246,FMA7260,FMA7261,FMA7262,FMA7266,FMA7274,FMA76751,FMA76994,FMA9352nsn,,FMA66326,FMA66643,FMA4058,FMA4694,FMA3932nsn,FMA10951,FMA4751,FMA4761"
