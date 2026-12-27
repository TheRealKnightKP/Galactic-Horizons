const CACHE = "galactic-horizons-v1.44.2";
const ASSETS = [
  "./index.html",
  "./style.css",
  "./data.js",
  "./shop.js",
  "./input.js",
  "./fx.js",
  "./impact.js",
  "./combat.js",
  "./story.js",
  "./heroes.js",
  "./rig.js",
  "./allies.js",
  "./snd.js",
  "./assist.js",
  "./saw.js",
  "./react.js",
  "./dread.js",
  "./prom.js",
  "./dom.js",
  "./small.js",
  "./learn.js",
  "./lab.js",
  "./touch.js",
  "./look.js",
  "./skin.js",
  "./model.js",
  "./gear.js",
  "./hud.js",
  "./variants.js",
  "./art.js",
  "./ui.js",
  "./cut.js",
  "./folk.js",
  "./load.js",
  "./levels/moods.js",
  "./rooms.js",
  "./stage.js",
  "./map.js",
  "./sim.js",
  "./job.js",
  "./mid.js", "./dare.js", "./pilot.js",
  "./rival.js",
  "./duo.js",
  "./box.js",
  "./dark.js",
  "./carry.js",
  "./screen.js",
  "./snuffer.js",
  "./act2.js",
  "./eater.js",
  "./eld.js", "./sol.js", "./ten.js", "./tunnel.js", "./sun.js", "./act3.js",
  "./intro.js",
  "./ships_dominion.js",
  "./ships.js",
  "./kit.js",
  "./foes.js",
  "./terrain.js",
  "./events.js",
  "./music.js",
  "./style.js",
  "./levels/act1_lines.js",
  "./levels/act1_scenes.js",
  "./levels/act1_boxes.js",
  "./levels/act1_map.js",
  "./levels/l00.js",
  "./levels/l08.js",
  "./levels/l09.js",
  "./levels/echo.js",
  "./levels/l01.js",
  "./levels/l02.js",
  "./levels/l03.js",
  "./levels/l04.js",
  "./levels/l05.js",
  "./levels/l06.js",
  "./levels/l07.js", "./levels/l11.js", "./levels/l12.js", "./levels/l13.js", "./levels/l14.js", "./levels/l15.js", "./levels/l16.js", "./levels/l17.js", "./levels/l18.js", "./levels/l19.js", "./levels/l20.js", "./levels/act2_map.js", "./levels/act3_lines.js", "./levels/act3_map.js", "./levels/l21.js", "./levels/l22.js", "./levels/l23.js", "./levels/l24.js", "./levels/l25.js", "./levels/notes.js", "./levels/dares.js", "./levels/act2_lines.js",
  "./level.js",
  "./act1.js",
  "./controls.js",
  "./guns.js",
  "./game.js",
  "./cards.js",
  "./manifest.json",
  "./saves.js",
  "./challenges.js",
  "./universe.js",
  "./universe_data.js",
  "./universe_saves.js",
  "./universe_menu.js",
  "./descent.js",
  "./assets/Galactic_Horizons_SIcon.png",
  "./assets/Galactic_Horizons_Icon.png",
  "./assets/Galactic_Horizons_MIcon.png",
  "./assets/Wordmark.svg",
  "./assets/Title_Planet.webp",
  "./assets/Starlight.png",
  "./assets/Nemesis.png",
  "./assets/Bulwark.png",
  "./assets/Comet.png",
  "./assets/Corsair.png",
  "./assets/Corsair3D.webp", "./assets/Healer3D.webp", "./assets/Bulwark3D.webp", "./assets/Prometheus3D.webp", "./assets/Dreadnaught3D.webp", "./assets/Dreadnaught3D_fx.webp", "./assets/Dominion3D.webp", "./assets/Dominion3D_under.webp", "./assets/Starlight3D.webp", "./assets/Falcon3D.webp", "./assets/AllyRaptor3D.webp", "./assets/Medic3D.webp", "./assets/AllyBulwark3D.webp", "./assets/Tempest3D.webp", "./assets/AllyRouge3D.webp", "./assets/Wasp3D.webp", "./assets/Marauder3D.webp", "./assets/Supernova3D.webp", "./assets/Hauler3D.webp", "./assets/Raptor3D.webp", "./assets/Rouge3D.webp", "./assets/Sprite3D.webp",
  "./assets/Dominion.png",
  "./assets/EnemyBulwark.png",
  "./assets/EnemyDominion.png",
  "./assets/EnemyPrometheus.png",
  "./assets/EnemyMedic.png",
  "./assets/Prometheus.png",
  "./assets/Dreadnaught1.png",
  "./assets/Dreadnaught2.png",
  "./assets/Dreadnaught3.png",
  "./assets/EldritchComet1.png",
  "./assets/EldritchComet2.png",
  "./assets/EldritchComet3.png",
  "./assets/EldritchVengeance1.png",
  "./assets/EldritchVengeance2.png",
  "./assets/EldritchVengeance3.png",
  "./assets/Galactic_Horizons_AllyRaptor.png",
  "./assets/Galactic_Horizons_Falcon.png",
  "./assets/Galactic_Horizons_Marauder.png",
  "./assets/Galactic_Horizons_Raptor.png",
  "./assets/Galactic_Horizons_Raptor_Enemy.png",
  "./assets/Galactic_Horizons_Rougue.png",
  "./assets/Galactic_Horizons_Rougue_Enemy.png",
  "./assets/Galactic_Horizons_Supernova.png",
  "./assets/Galactic_Horizons_Vengeance.png",
  "./assets/Galactic_Horizons_Wasp.png",
  "./assets/Galactic_Horizons_Sprite.png",
  "./assets/Harvester_Drone.png",
  "./assets/Retribution.png",
  "./assets/Badger.png",
  "./assets/Comet3D.webp",
  "./assets/Badger3D.webp",
  "./assets/Opening.mp4",
  "./assets/Gear3D.webp",
  "./assets/Turret3D.webp",
  "./assets/Gate3D.webp",
  "./assets/Comet3D_big.webp",
  "./assets/Comet3D_guns.webp",
  "./assets/Vengeance3D.webp",
  "./assets/Vengeance3D_big.webp",
  "./assets/Vengeance3D_gun.webp",
  "./assets/Retribution3D.webp",
  "./assets/Retribution3D_big.webp",
  "./assets/Retribution3D_parts.webp",
  "./assets/Hauler.png",
  "./assets/CivShuttle.webp",
  "./assets/CivTender.webp",
  "./assets/CivLiner.webp",
  "./assets/Carrier.png", "./assets/Carrier3D.webp", "./assets/Choir.png", "./assets/Choir3D.webp", "./assets/Grasper.png", "./assets/Grasper3D.webp", "./assets/Husk.png", "./assets/Husk3D.webp", "./assets/Knot.png", "./assets/Knot3D.webp", "./assets/Leech.png", "./assets/Leech3D.webp", "./assets/Nest.png", "./assets/Nest3D.webp", "./assets/NestOpen.png", "./assets/NestOpen3D.webp", "./assets/Nova3D.webp", "./assets/NovaTop.webp", "./assets/SunShut.webp", "./assets/SunOpen.webp", "./assets/Root.png", "./assets/Root3D.webp", "./assets/RootOpen.png", "./assets/RootOpen3D.webp", "./assets/Shadow3D.webp", "./assets/Weeper.png", "./assets/Weeper3D.webp", "./assets/land_ash.webp", "./assets/land_gas.webp", "./assets/land_moss.webp", "./assets/land_salt.webp", "./assets/note_l21.webp", "./assets/note_l22.webp", "./assets/note_l23.webp", "./assets/note_l24.webp", "./assets/note_l25.webp", "./assets/nova.bin", "./assets/nova.webp",      // Act 3 (V1.44)
  "./assets/Snuffer3D.webp", "./assets/Eater3D.webp", "./assets/Eater3D_glow.webp", "./assets/Anchor3D.webp", "./assets/AnchorDead3D.webp", "./assets/Core3D.webp", "./assets/Tanker3D.webp", "./assets/Snuffer3D_glow.webp", "./assets/SnufferTail3D.webp", "./assets/Lamp3D.webp", "./assets/DeadSun.webp", "./assets/LiveSun.webp", "./assets/LanternStation.webp",
  "./assets/PicketStation.webp",
  "./assets/Ghost.png",
  "./assets/Spectre.png",
  "./assets/Retribution_Parts.png",
  "./assets/Leviathan.png",
  "./assets/Medic.png",
  "./assets/Tempest.png",
  "./assets/EldritchStation.png",
  "./assets/HarvesterStation.png",
  "./assets/CivilianStation.png",
  "./assets/WardenStation.png",
  "./assets/sounds/explode.wav",
  "./assets/sounds/shoot_balistic.wav",
  "./assets/sounds/shoot_pulse.wav",
  "./assets/sounds/shoot_railgun.wav",
  "./assets/sounds/hit_balistic.wav",
  "./assets/sounds/hit_laser.wav",
  "./assets/sounds/hit_distortion.wav",
  "./assets/sounds/music_galiant.mp3",
  "./assets/sounds/music_both_boss.mp3", "./assets/sounds/music_both_calm.mp3", "./assets/sounds/music_both_fight.mp3", "./assets/sounds/music_both_heavy.mp3", "./assets/sounds/music_both_last.mp3", "./assets/sounds/music_dawn_boss.mp3", "./assets/sounds/music_dawn_calm.mp3", "./assets/sounds/music_dawn_fight.mp3", "./assets/sounds/music_dawn_heavy.mp3", "./assets/sounds/music_dawn_last.mp3", "./assets/sounds/music_rain_boss.mp3", "./assets/sounds/music_rain_calm.mp3", "./assets/sounds/music_rain_fight.mp3", "./assets/sounds/music_rain_heavy.mp3", "./assets/sounds/music_rain_last.mp3", "./assets/sounds/music_sun_boss.mp3", "./assets/sounds/music_sun_calm.mp3", "./assets/sounds/music_sun_escape.mp3", "./assets/sounds/music_sun_fight.mp3", "./assets/sounds/music_sun_heavy.mp3", "./assets/sounds/music_sun_last.mp3",      // V1.44
  "./assets/sounds/music_badger_calm.mp3", "./assets/sounds/music_badger_fight.mp3", "./assets/sounds/music_badger_heavy.mp3", "./assets/sounds/music_badger_boss.mp3", "./assets/sounds/music_badger_last.mp3", "./assets/sounds/music_belt_calm.mp3",
  "./assets/sounds/music_belt_fight.mp3",
  "./assets/sounds/music_belt_heavy.mp3",
  "./assets/sounds/music_belt_boss.mp3",
  "./assets/sounds/music_belt_last.mp3",
  "./assets/sounds/music_throne_calm.mp3",
  "./assets/sounds/music_throne_fight.mp3",
  "./assets/sounds/music_throne_heavy.mp3",
  "./assets/sounds/music_throne_boss.mp3",
  "./assets/sounds/music_throne_last.mp3",
  "./assets/sounds/music_throne_scene.mp3",
  "./assets/sounds/music_act_end.mp3",
  "./assets/sounds/music_shadow_calm.mp3",
  "./assets/sounds/music_shadow_fight.mp3",
  "./assets/sounds/music_shadow_heavy.mp3",
  "./assets/sounds/music_shadow_boss.mp3",
  "./assets/sounds/music_shadow_last.mp3",
  "./assets/folk_badger.bin", "./assets/folk_badger.webp", "./assets/folk_badger_kid.bin", "./assets/folk_badger_kid.webp", "./assets/folk_command.bin", "./assets/folk_command.webp", "./assets/folk_dock.bin", "./assets/folk_dock.webp", "./assets/folk_folkk.bin", "./assets/folk_folkk.webp", "./assets/folk_folkm.bin", "./assets/folk_folkm.webp", "./assets/folk_folko.bin", "./assets/folk_folko.webp", "./assets/folk_folkw.bin", "./assets/folk_folkw.webp", "./assets/folk_galiant.bin", "./assets/folk_galiant.webp", "./assets/folk_galiant_kid.bin", "./assets/folk_galiant_kid.webp", "./assets/folk_gran.bin", "./assets/folk_gran.webp", "./assets/folk_instructor.bin", "./assets/folk_instructor.webp", "./assets/folk_kid.bin", "./assets/folk_kid.webp", "./assets/folk_marigold.bin", "./assets/folk_marigold.webp", "./assets/folk_milo.bin", "./assets/folk_milo.webp", "./assets/folk_osk.bin", "./assets/folk_osk.webp", "./assets/folk_rin.bin", "./assets/folk_rin.webp", "./assets/folk_tova.bin", "./assets/folk_tova.webp",
  "./assets/set_bay.webp", "./assets/set_bridge.webp", "./assets/set_brief.webp", "./assets/set_cockpit.webp", "./assets/set_cockpit_front.webp", "./assets/set_ship_badger.webp", "./assets/set_ship_comet.webp", "./assets/set_ship_hall.webp", "./assets/set_ship_left.webp", "./assets/set_ship_right.webp", "./assets/set_ship_shop.webp", "./assets/set_ship_venge.webp", "./assets/set_crates.webp", "./assets/set_front.webp", "./assets/set_front_front.webp", "./assets/set_hall.webp", "./assets/set_lockers.webp", "./assets/set_mess.webp", "./assets/set_mess_front.webp", "./assets/set_office.webp", "./assets/set_roof.webp", "./assets/set_shop.webp", "./assets/set_sim.webp", "./assets/set_simpod.webp", "./assets/set_town.webp", "./assets/set_town_dark.webp",
  "./assets/note_l00.webp", "./assets/note_l08.webp", "./assets/note_l09.webp", "./assets/note_l01.webp", "./assets/note_l02.webp", "./assets/note_l03.webp", "./assets/note_l06.webp", "./assets/note_l07.webp", "./assets/note_l04.webp", "./assets/note_l05.webp", "./assets/note_l11.webp", "./assets/note_l12.webp", "./assets/note_l13.webp", "./assets/note_l14.webp", "./assets/note_l15.webp", "./assets/note_l16.webp", "./assets/note_l17.webp", "./assets/note_l18.webp", "./assets/note_l19.webp", "./assets/note_l20.webp",
  "./assets/card_story.webp", "./assets/card_practice.webp", "./assets/choice_stay.webp", "./assets/choice_go.webp", "./assets/rock_ground.webp", "./assets/land_kestrel.webp", "./assets/tiles_steel.webp", "./assets/tiles_bone.webp", "./assets/planet_l08_0.webp", "./assets/planet_l08_1.webp", "./assets/planet_l09_0.webp", "./assets/planet_l09_1.webp", "./assets/planet_l01_0.webp", "./assets/planet_l01_1.webp", "./assets/planet_l02_0.webp", "./assets/planet_l02_1.webp", "./assets/planet_l03_0.webp", "./assets/planet_l03_1.webp", "./assets/planet_l04_0.webp", "./assets/planet_l05_0.webp", "./assets/planet_l05_1.webp", "./assets/planet_l07_0.webp", "./assets/planet_l11_0.webp", "./assets/planet_l11_1.webp", "./assets/planet_l12_0.webp", "./assets/planet_l13_0.webp", "./assets/planet_l15_0.webp", "./assets/planet_l16_0.webp", "./assets/planet_l17_0.webp", "./assets/planet_l17_1.webp",
  "./assets/sounds/music_tide_calm.mp3", "./assets/sounds/music_tide_fight.mp3", "./assets/sounds/music_tide_heavy.mp3", "./assets/sounds/music_tide_boss.mp3", "./assets/sounds/music_tide_last.mp3",
  "./assets/sounds/music_reef_calm.mp3", "./assets/sounds/music_reef_fight.mp3", "./assets/sounds/music_reef_heavy.mp3", "./assets/sounds/music_reef_boss.mp3", "./assets/sounds/music_reef_last.mp3",
  "./assets/sounds/music_sky_calm.mp3", "./assets/sounds/music_sky_fight.mp3", "./assets/sounds/music_sky_heavy.mp3", "./assets/sounds/music_sky_boss.mp3", "./assets/sounds/music_sky_last.mp3",
  "./assets/sounds/music_hall_calm.mp3", "./assets/sounds/music_hall_fight.mp3", "./assets/sounds/music_hall_heavy.mp3", "./assets/sounds/music_hall_boss.mp3", "./assets/sounds/music_hall_last.mp3",
  "./assets/sounds/music_lantern_calm.mp3", "./assets/sounds/music_lantern_fight.mp3", "./assets/sounds/music_lantern_heavy.mp3", "./assets/sounds/music_lantern_boss.mp3", "./assets/sounds/music_lantern_last.mp3",
  "./assets/sounds/music_call_calm.mp3", "./assets/sounds/music_call_fight.mp3", "./assets/sounds/music_call_heavy.mp3", "./assets/sounds/music_call_boss.mp3", "./assets/sounds/music_call_last.mp3",
  "./assets/sounds/music_dark_calm.mp3", "./assets/sounds/music_dark_fight.mp3", "./assets/sounds/music_dark_heavy.mp3", "./assets/sounds/music_dark_boss.mp3", "./assets/sounds/music_dark_last.mp3",
  "./assets/sounds/music_venge_calm.mp3", "./assets/sounds/music_venge_fight.mp3", "./assets/sounds/music_venge_heavy.mp3", "./assets/sounds/music_venge_boss.mp3", "./assets/sounds/music_venge_last.mp3",
  "./assets/sounds/music_road_calm.mp3", "./assets/sounds/music_road_fight.mp3", "./assets/sounds/music_road_heavy.mp3", "./assets/sounds/music_road_boss.mp3", "./assets/sounds/music_road_last.mp3",
  "./assets/sounds/music_fleet_calm.mp3", "./assets/sounds/music_fleet_fight.mp3", "./assets/sounds/music_fleet_heavy.mp3", "./assets/sounds/music_fleet_boss.mp3", "./assets/sounds/music_fleet_last.mp3",
  "./assets/sounds/music_throat_calm.mp3", "./assets/sounds/music_throat_fight.mp3", "./assets/sounds/music_throat_heavy.mp3", "./assets/sounds/music_throat_boss.mp3", "./assets/sounds/music_throat_last.mp3",
  "./assets/sounds/music_film_brief.mp3", "./assets/sounds/music_film_grief.mp3",
];

// A fingerprint of every picture, sound and film (the start of its SHA-256). Written by tools/fingerprints.mjs: run it whenever something in assets/ changes.
const PRINTS = {
  "./assets/Galactic_Horizons_SIcon.png": "647a7b7019c2",
  "./assets/Galactic_Horizons_Icon.png": "93a1e7b12ad7",
  "./assets/Galactic_Horizons_MIcon.png": "d25b9fe9d6e7",
  "./assets/Wordmark.svg": "4a992935d94e",
  "./assets/Title_Planet.webp": "86ffe7dc7075",
  "./assets/Starlight.png": "13debc5d2648",
  "./assets/Nemesis.png": "ab1fc41018c1",
  "./assets/Bulwark.png": "a7dfdc9952d4",
  "./assets/Comet.png": "2b828b94cc7c",
  "./assets/Corsair.png": "556da5ce7dcd",
  "./assets/Corsair3D.webp": "58ededb37808",
  "./assets/Healer3D.webp": "63c0ec614f35",
  "./assets/Bulwark3D.webp": "60cb32474053",
  "./assets/Prometheus3D.webp": "6c288a534441",
  "./assets/Dreadnaught3D.webp": "f60ae05ac293",
  "./assets/Dreadnaught3D_fx.webp": "3008a6c2b039",
  "./assets/Dominion3D.webp": "78c2b49ea741",
  "./assets/Dominion3D_under.webp": "6e38dab95216",
  "./assets/Starlight3D.webp": "abe382bc0b4d",
  "./assets/Falcon3D.webp": "012a31d8443f",
  "./assets/AllyRaptor3D.webp": "287ac68dfd1d",
  "./assets/Medic3D.webp": "ebb2d10fcea5",
  "./assets/AllyBulwark3D.webp": "0d6f5260f2c4",
  "./assets/Tempest3D.webp": "6c9a36ef5b1d",
  "./assets/AllyRouge3D.webp": "f490d2cad464",
  "./assets/Wasp3D.webp": "c86a09a89bee",
  "./assets/Marauder3D.webp": "c0c12cf63c99",
  "./assets/Supernova3D.webp": "e82f302a32b1",
  "./assets/Hauler3D.webp": "eff8272bed28",
  "./assets/Raptor3D.webp": "5832e8fe5a71",
  "./assets/Rouge3D.webp": "32891b301ebb",
  "./assets/Sprite3D.webp": "a4765cad4e95",
  "./assets/Dominion.png": "414d01980de8",
  "./assets/EnemyBulwark.png": "3ab20550a423",
  "./assets/EnemyDominion.png": "e4a3b88d6952",
  "./assets/EnemyPrometheus.png": "906e6e070b7f",
  "./assets/EnemyMedic.png": "b8185629cea8",
  "./assets/Prometheus.png": "515417252cc6",
  "./assets/Dreadnaught1.png": "7c2381ef79f3",
  "./assets/Dreadnaught2.png": "7d3dad46c483",
  "./assets/Dreadnaught3.png": "4899144af005",
  "./assets/EldritchComet1.png": "bdea43d10b46",
  "./assets/EldritchComet2.png": "fe21beb00f0d",
  "./assets/EldritchComet3.png": "11fae5419bd6",
  "./assets/EldritchVengeance1.png": "6992469418de",
  "./assets/EldritchVengeance2.png": "2d6b5742bf89",
  "./assets/EldritchVengeance3.png": "3e790e31d075",
  "./assets/Galactic_Horizons_AllyRaptor.png": "8a8ec45dbfc3",
  "./assets/Galactic_Horizons_Falcon.png": "74603841b831",
  "./assets/Galactic_Horizons_Marauder.png": "40ef96135193",
  "./assets/Galactic_Horizons_Raptor.png": "28277586bcdd",
  "./assets/Galactic_Horizons_Raptor_Enemy.png": "4e7ef3ec6267",
  "./assets/Galactic_Horizons_Rougue.png": "96ae18f0e6fe",
  "./assets/Galactic_Horizons_Rougue_Enemy.png": "b1fc91a35d31",
  "./assets/Galactic_Horizons_Supernova.png": "2543bed9c606",
  "./assets/Galactic_Horizons_Vengeance.png": "9695b3a170f8",
  "./assets/Galactic_Horizons_Wasp.png": "5470ce6ca7e9",
  "./assets/Galactic_Horizons_Sprite.png": "6a708e1f5674",
  "./assets/Harvester_Drone.png": "97f42e6633d3",
  "./assets/Retribution.png": "8f44ed2ee953",
  "./assets/Badger.png": "e79c887b947e",
  "./assets/Comet3D.webp": "c9ce83065e23",
  "./assets/Badger3D.webp": "7fdcfeee495c",
  "./assets/Opening.mp4": "ffdb95478fbc",
  "./assets/Gear3D.webp": "05758f16d7d5",
  "./assets/Turret3D.webp": "9c088817f4ca",
  "./assets/Gate3D.webp": "9c00cc4a677b",
  "./assets/Comet3D_big.webp": "d6d24caa91a9",
  "./assets/Comet3D_guns.webp": "95ac3b96b12c",
  "./assets/Vengeance3D.webp": "3d85e441308e",
  "./assets/Vengeance3D_big.webp": "8bad7b3032b7",
  "./assets/Vengeance3D_gun.webp": "9c7b33dbe728",
  "./assets/Retribution3D.webp": "edb66dc461fd",
  "./assets/Retribution3D_big.webp": "6a7cb4925ec0",
  "./assets/Retribution3D_parts.webp": "ba52391a3f1f",
  "./assets/Hauler.png": "b321e999d60c",
  "./assets/CivShuttle.webp": "93c4df95b5f8",
  "./assets/CivTender.webp": "3c959951762a",
  "./assets/CivLiner.webp": "e5c439f06b5f",
  "./assets/Carrier.png": "740c1dd53c59",
  "./assets/Carrier3D.webp": "5eabac7373df",
  "./assets/Choir.png": "faacc266e318",
  "./assets/Choir3D.webp": "76c85e494066",
  "./assets/Grasper.png": "00e62a25d236",
  "./assets/Grasper3D.webp": "eea358e39802",
  "./assets/Husk.png": "d00484fd75f7",
  "./assets/Husk3D.webp": "c855f4ba2233",
  "./assets/Knot.png": "20ba122b414b",
  "./assets/Knot3D.webp": "7de7457dea4d",
  "./assets/Leech.png": "97da9b4c57ea",
  "./assets/Leech3D.webp": "e6fbccd422d4",
  "./assets/Nest.png": "2de0d9fc6459",
  "./assets/Nest3D.webp": "63afe02ca3d5",
  "./assets/NestOpen.png": "deec106af74d",
  "./assets/NestOpen3D.webp": "e3761f7d11a7",
  "./assets/Nova3D.webp": "37961f03ff24",
  "./assets/NovaTop.webp": "d2b0a5179dc1",
  "./assets/SunShut.webp": "b1146d24989b",
  "./assets/SunOpen.webp": "f9b915b7adaf",
  "./assets/Root.png": "5b2b6e22deca",
  "./assets/Root3D.webp": "6bd32b5db198",
  "./assets/RootOpen.png": "ce510edaa770",
  "./assets/RootOpen3D.webp": "b1efe79e9244",
  "./assets/Shadow3D.webp": "cc2791231d90",
  "./assets/Weeper.png": "bed3d29f334c",
  "./assets/Weeper3D.webp": "789e3a266b2c",
  "./assets/land_ash.webp": "3ec2a0c978bc",
  "./assets/land_gas.webp": "9cfd19c5a151",
  "./assets/land_moss.webp": "22587b7417b4",
  "./assets/land_salt.webp": "12cdb00a5293",
  "./assets/note_l21.webp": "dae8f4c63124",
  "./assets/note_l22.webp": "f30d7f984685",
  "./assets/note_l23.webp": "cdc70f59120f",
  "./assets/note_l24.webp": "d9e291bf32e1",
  "./assets/note_l25.webp": "d23e1ea41b95",
  "./assets/nova.bin": "cfa0084e5901",
  "./assets/nova.webp": "27cd4e272755",
  "./assets/Snuffer3D.webp": "261a000a7249",
  "./assets/Eater3D.webp": "20641d591520",
  "./assets/Eater3D_glow.webp": "ad000a339691",
  "./assets/Anchor3D.webp": "390d9af9e81c",
  "./assets/AnchorDead3D.webp": "8a3f63a32e9a",
  "./assets/Core3D.webp": "ce66196198fc",
  "./assets/Tanker3D.webp": "eb3db413334c",
  "./assets/Snuffer3D_glow.webp": "9d5e691a0e50",
  "./assets/SnufferTail3D.webp": "d6ccc28f94a4",
  "./assets/Lamp3D.webp": "ea8d0e000b36",
  "./assets/DeadSun.webp": "c548f71eb458",
  "./assets/LiveSun.webp": "8dfc5a977c11",
  "./assets/LanternStation.webp": "3113a184d409",
  "./assets/PicketStation.webp": "4f66a30a7812",
  "./assets/Ghost.png": "a851c1950ad5",
  "./assets/Spectre.png": "872433552f12",
  "./assets/Retribution_Parts.png": "b22616c23fd8",
  "./assets/Leviathan.png": "92b644aff10f",
  "./assets/Medic.png": "362818e0c6d5",
  "./assets/Tempest.png": "8b9863a20f67",
  "./assets/EldritchStation.png": "1773ac031895",
  "./assets/HarvesterStation.png": "241df1e45f65",
  "./assets/CivilianStation.png": "7bfd98ac1c75",
  "./assets/WardenStation.png": "0c10f5dd802b",
  "./assets/sounds/explode.wav": "5c4e1f83a3ce",
  "./assets/sounds/shoot_balistic.wav": "330001c001ae",
  "./assets/sounds/shoot_pulse.wav": "893f8db3bbd1",
  "./assets/sounds/shoot_railgun.wav": "1172e963f6cc",
  "./assets/sounds/hit_balistic.wav": "b2c3c3b0ac79",
  "./assets/sounds/hit_laser.wav": "f9e762a87174",
  "./assets/sounds/hit_distortion.wav": "9d69084bccad",
  "./assets/sounds/music_galiant.mp3": "73542078ba10",
  "./assets/sounds/music_both_boss.mp3": "e2e064a1e82c",
  "./assets/sounds/music_both_calm.mp3": "8fef794d1de1",
  "./assets/sounds/music_both_fight.mp3": "1abc114db575",
  "./assets/sounds/music_both_heavy.mp3": "7c296fde6968",
  "./assets/sounds/music_both_last.mp3": "414781a5892b",
  "./assets/sounds/music_dawn_boss.mp3": "9e5158f11198",
  "./assets/sounds/music_dawn_calm.mp3": "0bcc9c6e6c33",
  "./assets/sounds/music_dawn_fight.mp3": "12abb2d57caa",
  "./assets/sounds/music_dawn_heavy.mp3": "72a25d3c6a50",
  "./assets/sounds/music_dawn_last.mp3": "3dd16e3166e7",
  "./assets/sounds/music_rain_boss.mp3": "80c9f6781588",
  "./assets/sounds/music_rain_calm.mp3": "fcd4765bf688",
  "./assets/sounds/music_rain_fight.mp3": "8e3f21e0af92",
  "./assets/sounds/music_rain_heavy.mp3": "d163d3f059e1",
  "./assets/sounds/music_rain_last.mp3": "fc2bcf74c6bb",
  "./assets/sounds/music_sun_boss.mp3": "86810958f2c7",
  "./assets/sounds/music_sun_calm.mp3": "76c53d563b74",
  "./assets/sounds/music_sun_escape.mp3": "01176864faa0",
  "./assets/sounds/music_sun_fight.mp3": "0c3ccb706588",
  "./assets/sounds/music_sun_heavy.mp3": "2e362d8c948c",
  "./assets/sounds/music_sun_last.mp3": "2916d42a6e51",
  "./assets/sounds/music_badger_calm.mp3": "30ec207cc92b",
  "./assets/sounds/music_badger_fight.mp3": "7c32c8f84891",
  "./assets/sounds/music_badger_heavy.mp3": "31577094b91b",
  "./assets/sounds/music_badger_boss.mp3": "35b1359b9cdd",
  "./assets/sounds/music_badger_last.mp3": "b55940c6c8ac",
  "./assets/sounds/music_belt_calm.mp3": "c9015099ab41",
  "./assets/sounds/music_belt_fight.mp3": "3e8165b8d62f",
  "./assets/sounds/music_belt_heavy.mp3": "def6cceb4fbf",
  "./assets/sounds/music_belt_boss.mp3": "deb0d0e2f019",
  "./assets/sounds/music_belt_last.mp3": "880b83a7c843",
  "./assets/sounds/music_throne_calm.mp3": "040c18dcda81",
  "./assets/sounds/music_throne_fight.mp3": "651cc100d130",
  "./assets/sounds/music_throne_heavy.mp3": "6e1fd6b02c7b",
  "./assets/sounds/music_throne_boss.mp3": "4f6271d7c698",
  "./assets/sounds/music_throne_last.mp3": "76056b2989a5",
  "./assets/sounds/music_throne_scene.mp3": "86ee19b3e192",
  "./assets/sounds/music_act_end.mp3": "c25302ba039d",
  "./assets/sounds/music_shadow_calm.mp3": "6c77d82294bd",
  "./assets/sounds/music_shadow_fight.mp3": "5fa9649262e5",
  "./assets/sounds/music_shadow_heavy.mp3": "aa8580113881",
  "./assets/sounds/music_shadow_boss.mp3": "2fd60c404d69",
  "./assets/sounds/music_shadow_last.mp3": "8b7389426b62",
  "./assets/folk_badger.bin": "bac0ca99d066",
  "./assets/folk_badger.webp": "07f4d9a56864",
  "./assets/folk_badger_kid.bin": "049a238caf48",
  "./assets/folk_badger_kid.webp": "a49324094140",
  "./assets/folk_command.bin": "dbed84ad27b7",
  "./assets/folk_command.webp": "cf4302728415",
  "./assets/folk_dock.bin": "d1b27e0217a9",
  "./assets/folk_dock.webp": "b804c0924443",
  "./assets/folk_folkk.bin": "6cce9bff2c6d",
  "./assets/folk_folkk.webp": "c2ac28bfd4d0",
  "./assets/folk_folkm.bin": "2535d460f136",
  "./assets/folk_folkm.webp": "a891e4d2d796",
  "./assets/folk_folko.bin": "4588a3cc0314",
  "./assets/folk_folko.webp": "92addab96804",
  "./assets/folk_folkw.bin": "9adeb558818e",
  "./assets/folk_folkw.webp": "8d500c57b38b",
  "./assets/folk_galiant.bin": "e64b1f909752",
  "./assets/folk_galiant.webp": "1ec1fe2c76ab",
  "./assets/folk_galiant_kid.bin": "0122609d7f2d",
  "./assets/folk_galiant_kid.webp": "53f278549fca",
  "./assets/folk_gran.bin": "18f8effda0b9",
  "./assets/folk_gran.webp": "4b936a5c4333",
  "./assets/folk_instructor.bin": "c1745307787e",
  "./assets/folk_instructor.webp": "f819f427d951",
  "./assets/folk_kid.bin": "155673d32761",
  "./assets/folk_kid.webp": "0529f52f2e9e",
  "./assets/folk_marigold.bin": "48783c9ed91d",
  "./assets/folk_marigold.webp": "c914e0925988",
  "./assets/folk_milo.bin": "151046821842",
  "./assets/folk_milo.webp": "6bc82b8b2a5e",
  "./assets/folk_osk.bin": "c3bf9ed1fd6b",
  "./assets/folk_osk.webp": "bfa6cc9d038d",
  "./assets/folk_rin.bin": "dd17509d81e9",
  "./assets/folk_rin.webp": "7d2aaf3864b3",
  "./assets/folk_tova.bin": "8c50169e33e7",
  "./assets/folk_tova.webp": "f0dfee771aa5",
  "./assets/set_bay.webp": "698d67ee044a",
  "./assets/set_bridge.webp": "47cd4c1d3a41",
  "./assets/set_brief.webp": "a977365b4843",
  "./assets/set_cockpit.webp": "c0eefe988d36",
  "./assets/set_cockpit_front.webp": "86b6cc2cadf9",
  "./assets/set_ship_badger.webp": "e38e3accaa70",
  "./assets/set_ship_comet.webp": "463ca84adbe2",
  "./assets/set_ship_hall.webp": "a1f8daadc414",
  "./assets/set_ship_left.webp": "123f953665af",
  "./assets/set_ship_right.webp": "2389b367570a",
  "./assets/set_ship_shop.webp": "1afc78e670f1",
  "./assets/set_ship_venge.webp": "d06e17b4fcae",
  "./assets/set_crates.webp": "46a1db1c5df1",
  "./assets/set_front.webp": "09ce1964bea4",
  "./assets/set_front_front.webp": "614a9aa02ab3",
  "./assets/set_hall.webp": "d5997caea8e4",
  "./assets/set_lockers.webp": "f987f6efb572",
  "./assets/set_mess.webp": "3cbea29b765f",
  "./assets/set_mess_front.webp": "8e5dba4a6f10",
  "./assets/set_office.webp": "59b3b4a56045",
  "./assets/set_roof.webp": "9c8765b7ab97",
  "./assets/set_shop.webp": "e41f27f76962",
  "./assets/set_sim.webp": "b2a6e3014a49",
  "./assets/set_simpod.webp": "fa6a3d35a8c2",
  "./assets/set_town.webp": "77a62a5bbf77",
  "./assets/set_town_dark.webp": "fcbc7633aa41",
  "./assets/note_l00.webp": "a199db986b0d",
  "./assets/note_l08.webp": "c780649924f0",
  "./assets/note_l09.webp": "de75a43b4fbb",
  "./assets/note_l01.webp": "51dfb36d1300",
  "./assets/note_l02.webp": "6a33fddc7752",
  "./assets/note_l03.webp": "4fb8a292458d",
  "./assets/note_l06.webp": "5c8d36859617",
  "./assets/note_l07.webp": "eea169d1f93e",
  "./assets/note_l04.webp": "eb0cf484c8c4",
  "./assets/note_l05.webp": "74a6b93ee60e",
  "./assets/note_l11.webp": "e9cf2dc8c576",
  "./assets/note_l12.webp": "ce2d5c531664",
  "./assets/note_l13.webp": "10c7806f55d5",
  "./assets/note_l14.webp": "0b14a0fef493",
  "./assets/note_l15.webp": "314e00d6deca",
  "./assets/note_l16.webp": "4c9510e22677",
  "./assets/note_l17.webp": "d78e879f8fba",
  "./assets/note_l18.webp": "e3b8c0d30e20",
  "./assets/note_l19.webp": "b95d1d4eca6f",
  "./assets/note_l20.webp": "73f4f7e5987f",
  "./assets/card_story.webp": "ac0ebf60b07c",
  "./assets/card_practice.webp": "4bd02272f550",
  "./assets/choice_stay.webp": "6698af5d1383",
  "./assets/choice_go.webp": "94ce84abc778",
  "./assets/rock_ground.webp": "cbd504c226d2",
  "./assets/land_kestrel.webp": "27c4049c9c6b",
  "./assets/tiles_steel.webp": "e333fffdab55",
  "./assets/tiles_bone.webp": "d8d0ebcfc255",
  "./assets/planet_l08_0.webp": "70f307f3da22",
  "./assets/planet_l08_1.webp": "fc0886afa0a1",
  "./assets/planet_l09_0.webp": "e5faedbafe80",
  "./assets/planet_l09_1.webp": "1575b315c90c",
  "./assets/planet_l01_0.webp": "9901a7c34b62",
  "./assets/planet_l01_1.webp": "e4c52ffa5762",
  "./assets/planet_l02_0.webp": "0acd2f68676b",
  "./assets/planet_l02_1.webp": "80fd003090f2",
  "./assets/planet_l03_0.webp": "51a4ce3c4871",
  "./assets/planet_l03_1.webp": "b66ca4ba7ded",
  "./assets/planet_l04_0.webp": "9aec0126f002",
  "./assets/planet_l05_0.webp": "82323577cb2b",
  "./assets/planet_l05_1.webp": "18024c83c120",
  "./assets/planet_l07_0.webp": "21de6995169f",
  "./assets/planet_l11_0.webp": "8fda92a9387a",
  "./assets/planet_l11_1.webp": "ba8366d2d360",
  "./assets/planet_l12_0.webp": "b581a7369e65",
  "./assets/planet_l13_0.webp": "b04577c75691",
  "./assets/planet_l15_0.webp": "1f01d3b071a7",
  "./assets/planet_l16_0.webp": "dfdb30c4b27d",
  "./assets/planet_l17_0.webp": "8aa6efd12d84",
  "./assets/planet_l17_1.webp": "bb6e70b0b86b",
  "./assets/sounds/music_tide_calm.mp3": "ac3e727e4aa3",
  "./assets/sounds/music_tide_fight.mp3": "0fe3eb373074",
  "./assets/sounds/music_tide_heavy.mp3": "f7a02534166c",
  "./assets/sounds/music_tide_boss.mp3": "f26480d54bbe",
  "./assets/sounds/music_tide_last.mp3": "19dca9706903",
  "./assets/sounds/music_reef_calm.mp3": "60218c65f395",
  "./assets/sounds/music_reef_fight.mp3": "33ac57309d2d",
  "./assets/sounds/music_reef_heavy.mp3": "6aadbd9dd352",
  "./assets/sounds/music_reef_boss.mp3": "20d24e29f5b2",
  "./assets/sounds/music_reef_last.mp3": "4165b539801c",
  "./assets/sounds/music_sky_calm.mp3": "d1adcd8819da",
  "./assets/sounds/music_sky_fight.mp3": "3c9c602532ce",
  "./assets/sounds/music_sky_heavy.mp3": "4b471c9a64cb",
  "./assets/sounds/music_sky_boss.mp3": "3b6e11e36a62",
  "./assets/sounds/music_sky_last.mp3": "824510bffa20",
  "./assets/sounds/music_hall_calm.mp3": "0c648c4c1c2e",
  "./assets/sounds/music_hall_fight.mp3": "c24abd19e784",
  "./assets/sounds/music_hall_heavy.mp3": "234b1f5383cd",
  "./assets/sounds/music_hall_boss.mp3": "022f055b2c02",
  "./assets/sounds/music_hall_last.mp3": "5ddad0f60ed1",
  "./assets/sounds/music_lantern_calm.mp3": "90e87c35ccff",
  "./assets/sounds/music_lantern_fight.mp3": "e2a3146ff448",
  "./assets/sounds/music_lantern_heavy.mp3": "72c5bd8c80ab",
  "./assets/sounds/music_lantern_boss.mp3": "1e9b644b1ca1",
  "./assets/sounds/music_lantern_last.mp3": "90b76721b6b9",
  "./assets/sounds/music_call_calm.mp3": "2f7659a3968b",
  "./assets/sounds/music_call_fight.mp3": "f10dcc49fd58",
  "./assets/sounds/music_call_heavy.mp3": "6fee94faa878",
  "./assets/sounds/music_call_boss.mp3": "c4716128cb84",
  "./assets/sounds/music_call_last.mp3": "6e37a415ce47",
  "./assets/sounds/music_dark_calm.mp3": "871bac85c7ea",
  "./assets/sounds/music_dark_fight.mp3": "fb092a37e0d6",
  "./assets/sounds/music_dark_heavy.mp3": "22e7f286cf48",
  "./assets/sounds/music_dark_boss.mp3": "019295f92b1a",
  "./assets/sounds/music_dark_last.mp3": "3ef8dc0ba755",
  "./assets/sounds/music_venge_calm.mp3": "233551b006f1",
  "./assets/sounds/music_venge_fight.mp3": "97379f4b4ce9",
  "./assets/sounds/music_venge_heavy.mp3": "3f0164ac8094",
  "./assets/sounds/music_venge_boss.mp3": "5be3c4178f40",
  "./assets/sounds/music_venge_last.mp3": "55885a8e96b2",
  "./assets/sounds/music_road_calm.mp3": "f4468bf54061",
  "./assets/sounds/music_road_fight.mp3": "60f6eb1e9b3d",
  "./assets/sounds/music_road_heavy.mp3": "0a3ec5ebd0a5",
  "./assets/sounds/music_road_boss.mp3": "0fcae4dcd09b",
  "./assets/sounds/music_road_last.mp3": "eeddf6de14fb",
  "./assets/sounds/music_fleet_calm.mp3": "6722b39288d8",
  "./assets/sounds/music_fleet_fight.mp3": "c731a59244cb",
  "./assets/sounds/music_fleet_heavy.mp3": "6e6559b900ab",
  "./assets/sounds/music_fleet_boss.mp3": "c2d7bbd1e79a",
  "./assets/sounds/music_fleet_last.mp3": "1446b5637699",
  "./assets/sounds/music_throat_calm.mp3": "72a02256bb37",
  "./assets/sounds/music_throat_fight.mp3": "d7feb711446a",
  "./assets/sounds/music_throat_heavy.mp3": "cc7ad4998e2b",
  "./assets/sounds/music_throat_boss.mp3": "76542442d96d",
  "./assets/sounds/music_throat_last.mp3": "fad128ca6860",
  "./assets/sounds/music_film_brief.mp3": "dfcae41823f6",
  "./assets/sounds/music_film_grief.mp3": "d751bae09a74",
};

// An update used to download everything again, 32 MB, also when only a few scripts were different. Now a file the player already has is kept if it still is what it should be:
// its fingerprint is the one above, and the server's copy has the same size (in case somebody changed a file and forgot the fingerprints).
const hex = (b) => Array.from(new Uint8Array(b)).map(v => v.toString(16).padStart(2, "0")).join("").slice(0, 12);
async function kept(url) {
  if (!PRINTS[url] || !self.crypto || !crypto.subtle) return null;
  const r = await caches.match(new Request(url)); if (!r || !r.ok) return null;
  const b = await r.clone().arrayBuffer(); if (hex(await crypto.subtle.digest("SHA-256", b)) !== PRINTS[url]) return null;
  try { const h = await fetch(url, { method: "HEAD", cache: "no-store" }), n = h.ok && !h.headers.get("content-encoding") && h.headers.get("content-length"); if (n && +n !== b.byteLength) return null; } catch (e) {}
  return r;
}
async function store(c, url) {
  try {
    const old = await kept(url); if (old) { await c.put(url, old); return; }
    if (PRINTS[url] && self.navigator.connection && self.navigator.connection.saveData) return;      // the phone is saving data: it gets this one when the game needs it
    await c.add(new Request(url, { cache: "no-cache" }));      // always asks the server if it changed, so nothing stale is stored, but what the page just loaded (the film) does not come twice
  } catch (err) { console.warn("Failed to cache:", url, err); }
}
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => { const q = ASSETS.slice(), one = async () => { while (q.length) await store(c, q.shift()); }; const again = (await caches.keys()).length > 1; await Promise.all((again ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2]).map(one)); }));      // a first visit: two at a time, the player is playing
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  clients.claim();
});
 
// Code (html/js/css/json) is network-first so a deploy reaches phones on the next
// load even if the CACHE constant above was not bumped. Binary assets stay
// cache-first because they are large and effectively immutable.
const CODE_RE = /\.(html|js|css|json)$/i;

self.addEventListener("fetch", e => {
  // Skip cross-origin requests (API calls to Cloudflare worker) — let browser handle CORS normally
  if (!e.request.url.startsWith(self.location.origin)) return;
  if (e.request.method !== "GET") return;

  const range = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get("range") || "");
  if (range) {                                             // video: browsers ask for a piece at a time, and the cache only knows whole files
    e.respondWith(caches.match(e.request.url).then(r => r ? r.arrayBuffer().then(b => { const from = +range[1], to = range[2] ? Math.min(+range[2], b.byteLength - 1) : b.byteLength - 1; if (from >= b.byteLength) return new Response("", { status: 416, headers: { "Content-Range": "bytes */" + b.byteLength } }); return new Response(b.slice(from, to + 1), { status: 206, headers: { "Content-Type": r.headers.get("Content-Type") || "video/mp4", "Content-Length": String(to - from + 1), "Content-Range": "bytes " + from + "-" + to + "/" + b.byteLength, "Accept-Ranges": "bytes" } }); }) : fetch(e.request)).catch(() => new Response("Offline", { status: 503 })));
    return;
  }

  const url = new URL(e.request.url);
  const isNav = e.request.mode === "navigate";
  const isCode = isNav || CODE_RE.test(url.pathname);

  if (isCode) {
    e.respondWith(
      // no-cache: always ask the server if the file changed. Without it a host that sends max-age
      // (GitHub Pages does, 10 minutes) can hand back the OLD file even though this is "network-first".
      fetch(isNav ? e.request.url : e.request, { cache: "no-cache" })
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(e.request)
            .then(r => r || caches.match("./index.html"))
            .then(r => r || new Response("Offline", { status: 503 }))
        )
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(r =>
      r || fetch(e.request)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => new Response("Offline", { status: 503 }))
    )
  );
});



/*
Versions:
-V1 - Release (3/3/2026) [D,M,Y]
-V1.0.1 - QOL updates and sizes changed.
-V1.0.2 - Fixed sizes
-V1.0.3 - Fixed sizes again
-V1.0.4 - Tried fixing sizes and added Version counter in menu HUD
-V1.0.5 - Final Size fixes hopefully
-V1.0.6 - Seeing if version changing works
-V1.0.7 - Trying to fix version changing
-V1.0.8 - Still trying to fix version changing + Audio errors
-V1.0.9 - Fixing install issues
-V1.0.10 - Final fixings for a lot of stuff hopefully 
-V1.1.0 - "The framing Rework" Rework of hitboxes and frames for identification
-V1.2.0 - "The ally update" Formation system, per ship upgrades, and others... (4/3/2026)
-V1.2.1 - Fixing shop issues and ai movement wobble.
-V1.2.2 - Swapped missile and boost buttons and added the formation button in mobile.
-V1.2.3 - Trying to fix mobile update issues
-V1.2.4 - Fixed ally speeds and ally slots
-V1.2.5 - Fixed ally tab on shop
-V1.3.0 - "The Combat Rework Pt1" Added ship specials, Formation bonuses, and command ping. (5/3/2026)
-V1.4.0 - "The Combat Rework Pt2" Fixed ship specials and buttons on mobile, added directional armor and shields, added different cluster kinds, added new enemy archetypes, added reinforcements, added medic ally, added mobile aim assist and button fade. Basically part 2 of the V1.3.0
-V1.4.1 - "The ghost update" Nothing cuz i messed up the numbering of Versions.
-V1.4.2 - Fixed comma in data.js preventing waves mode.
-V1.4.3 - Forgot to change the number displayed on index.html so i had to make a new version. 
-V1.4.4 - Added Shadow Comet boss wave 12, fixed shield faces, added Vengeance secret ship.
-V1.4.5 - Fixed shields and other stuff 
-V1.4.6 - Changed aim assist on mobile
-V1.4.7 - Removed aim assist because it was attrociously bugged
-V1.4.8 - Atrocious bug persisted so tried removing again.
-V1.4.9 - Trying to fix "Favicon" error, whatever the hell that is
-V1.4.10 - Major fixes: Shadow Comet rework, shield face direction fix, distortion stun fix, pack hunter rework, dodge for all ships, enemy healer, weapon/missile/turret upgrades, new weapon buy UI, inventory tab, wave confirmation, ally full upgrades, enemy turret side penalty, Bulwark/Leviathan turret in SC wave, railgun wave clear fix, medic ally fix. (6/3/2026)
-V1.4.11 - Fixed money, nukes, missile choosing, ship upgrade prices, removed shop when entering waves.
-V1.4.12 - Fixed syntax error in shop.js
-V1.4.13 - reverted changes in 1.4.11 because it broke everything.
-V1.4.14 - Fixed money, nukes, missile choosing, ship upgrade prices, removed shop when entering waves, for real this time.
-V1.4.15 - Fixed missile equipping, upgrade prices, pack huners.
-V1.4.16 - Fixed missile equipping again, removed pack hunters. (7/3/2026)
-V1.4.17 - Fixed missile restock and added option to cycle missile types
-V1.4.18 - Fixed missile cycle
-V1.4.19 - Fixing missile cycle again
-V1.5.0 - Arena Evolution part 1 update: Extra waves to wave 30, Shadow Vengeance bossfight, Retribution, Dreadnaught hp phases, Anti wobble.
-V1.5.1 - Fixed Waves 20-30, Shadow Vengeance bossfight fixed. (3/8/2026)
-V1.5.2 - Fixed swarm wave and shadow vengeance not spawning bugs.
-V1.5.3 - Fixed weapon buying and Prometheus ability.
-V1.5.4 - Fixed Prometheus ability, reinforcements, and shields
-V1.5.5 - Added some extra ally stuff and fixed retribution gaining.
-V1.5.6 - Fixed Ally tab on shop
-V1.5.7 - Arena Evolution part 2 update: Capital ship gameplay
-V1.5.8 - Fixed Capital deployments and fixed Prometheus gun (9/3/2026)
-V1.5.9 - Fixed capital deployments again
-V1.5.10 - Fixing ally issues 
-V1.5.11 - Fixed ally and capship issues
-V1.5.12 - Reworked ally slots
-V1.5.13 - Forgot index changing Version num
-V1.5.14 - Arena Evolution part 3 update: Enemy capital ship ai
-V1.5.15 - Fixed ally slots
-V1.6.0 - Arena Finale Update.
-V1.6.1 - pushing leaderboard stuff
-V1.6.2 - Fixing a lot of stuff (10/3/2026)
-V1.6.3 - Pushing leaderboard live
-V1.6.4 - Removing special weapons from store
-V1.6.5 - Fixing special weapons in store
-V1.6.6 - Adding command center tab
-V1.6.7 - SIXSEVEN WOOO (Made starter money 0)
-V1.6.8 - Trying to fix mobile not updating
-V1.6.9 - Trying to fix account stuff.
-V1.6.10 - Arena Finale Update part 2.
-V1.6.11 - Fixed some stuff
-V1.6.12 - Fixed bespoke weapon stuff
-V1.6.13 - Fixing saves and Dominion boost
-V1.6.14 - Fixing ghost accounts
-V1.6.15 - Fixed screen resolution and rendering problems and improved background
-V1.6.16 - Fixed error in game.js
-V1.6.17 - Fixing?
-V1.6.18 - fixing resolution
-V1.6.19 - Fixing money
-V1.6.20 - Fixing everythig about accounts again
-V1.6.21 - Fixing some save stuff and menu stuff idk
-V1.7.0 - The Assets update: Adding the original assets for all ships. (15/3/2026)
-V1.7.1 - Fixing assets
-V1.7.2 - Fixig asset quality and size and Dominion orentaition
-V1.7.3 - Fixed sw.js asset cache list to match actual asset filenames
-V1.7.4 - Added Prometheus, EnemyBulwark, EnemyPrometheus, EnemyDominion, Sprite assets
-V1.7.5 - All original assets complete: EnemyMedic, Dreadnaught (animated), EldritchComet (animated), EldritchVengeance (animated)
-V1.8.0 - Universe Mode foundation: Menu restructure (Account/Arena/Universe top level), universe_data.js (data schema), universe_saves.js (seed-based save system), universe_menu.js (world creation/select/delete). No gameplay yet — Phase 0.5 next. (16/3/2026)
-V1.8.1 - Moved Account/Admin from Command Center to top-level Account panel. Stripped all emojis from game UI.
-V1.8.2 - Added the first vertical slice playable form of Universe
-V1.8.3 - Added universe.js to sw.js
-V1.8.4 - Fixed menu, movement, and other stuff on universe mode
-V1.8.5 - Ghost update
-V1.8.6 - added parallax dots and cam fixes
-V1.8.7 - Map fixes and others
-V1.8.8 - Fixed some stuff
-V1.8.9 - Fixes and more fixes
-V1.8.10 - Fixes mc.fixface from fixlandia
-V1.8.11 - Fixes of not being able to buy/sell
-V1.8.12 - Vertical slice for adding missions, wormhole jumping, more ships.
-V1.8.13 - Jump fixes, mission fixes, ship shop
-V1.8.14 - Fixes to travel and mobile
-V1.8.15 - Fixing map markers and mobile map
-V1.8.16 - Fixing some missions, markers, and exiting
-V1.8.17 - Wreckage updates and hud updates
-V1.8.18 - Wreckage and exit fixes
-V1.8.19 - Fixed saves and other stuff that broke the game
-V1.8.20 - Fixed some other other stuff
-V.8.21 - Fixed more stuff
-V1.8.22 - Is it finally fixed?
-V1.8.23 - Fixing world stuff
-V1.8.24 - More fixes
-V1.8.25 - Combat mission fixes
-V1.8.26 - Combat mission fixes 2 electric bogaloo
-V1.8.27 - Fixed some stuff and added station assets
-V1.8.28 - Fixed exploration missions and added warden stations
-V1.8.29 - Fixed mobile loading for stations (No, i didnt)
-V1.8.30 - Fixed mobile loading for stations for real now
-V1.8.31 - Fixing img loading everywhere again
-V1.8.32 - Theres no V1.8.32 in ba sing se
-V1.8.33 - Updated sw.js to correctly include the station images
-V1.9.0 - Into the War update: Overhauled prices, added trading spread, mining and salvage minigames, passive NPC ships that flee and drop loot, faction reputation that actually affects patrols and prices, and a living NPC war system that shifts faction control between systems every few jumps. (19/3/2026)
-V1.9.1 - Salvage fixes and New systems
-V1.9.2 - Fixed economy stuff
-V1.9.3 - Fixing issues
-V1.9.4 - Fixed salvage stuff
-V1.9.5 - Fixed qt jump rendering
-V1.9.6 - Fixed qt jump rendering 2 electric yea whatever
-V1.9.7 - Fixing qt jump cutscene, system layout, wars, and other fixes
-V1.9.8 - Fixed qt cutscene and other stuff (20/3/2026)
-V1.9.9 - Private mines with guard detection cones, a hacking minigame to crack locked asteroids, alarms, ship loss and recovery, faction hold bars on the starmap, NPC wars with real battles, a redesigned system map, fixed quantum jump effects, and a mountain of bug fixes.
-V1.9.10 - Private mines fixes
-V1.9.11 - Fixed Arena Ship Shop / Loadout opening to a blank screen (universe_menu.js was redefining openShopFromMenu/openLoadout over shop.js). Menus now fit phone screens. Service worker is network-first for code so updates land. (18/8/2026)
-V1.9.12 - Fixed the arena ship shop again
-V1.10.0 - Arena V2 Update 1: Now ships have a set turn rate, no longer do they instantly follow mouse/phone joystick. This balances the larger ships while offers advantages on smaller ships.
-V1.10.1 - Arena V2 Update 2: Now phone has more aiming options, as well as oscillation for allies/enemies has been fixed, and finally PDC's no longer destroy every enemy bullet.
-V1.10.2 - Arena V2 Update 3: Enemy ships telegraph and shoot in randomized bursts. Shield faces tech deepened. Random chance of destroyed ship dropping Debris, which serves as temporary cover. 
-V1.10.3 - Arena V2 Update 4: Fixes to Vengeance, new fire modes and fixed them.
-V1.10.4 - Arena V2 Update 5: Weapon heat, pilot scope, affixes, asymmetric shields, active reload.
-V1.10.5 - Arena V2 Update 6: Retribution changes, Dodges, Cards, and partial builldings and card's full function.
-V1.10.6 - Arena V2 Update 7: Rouguelike final changes.
-V1.10.7 - Descent into the Horrors Part 1: Foundation for Descent mode
-V1.10.8 - Descent fixes
-V1.10.9 - Descent fixes 2... yeah. Im doing it again. I dont care. I like doing it. Its MY thing. ELECTRIC BOGALOO
-V1.10.10 - One 10/10 update with multiple new descent level mechanics variations and screen shake. Yes,i said one 10/10, 1.10.10, i know its not funny for you, it is for me.
-V1.10.11 - Descent fixes... 3. More work for me. Yeah thats the best i got. Dont really have a LOT. Eh? IT RHIMES. Its funny right?
-V1.10.12 - Descent fixes 4! Surely there wont be more!
-V1.11.0 - The big overhaul starts here, and this is the cleanup before it. Security: the admin key lives on the server now and leaderboard submits need a real account. Sprites went on a diet (43MB -> 11MB, about 500MB less RAM) and drawing is faster. Game speed is locked to 60Hz so 144Hz screens stop running in fast forward. Reload is V now and F is only missiles, fire doesnt get stuck anymore, no missile while reloading, browser shortcuts work, touch laptops get keyboard+mouse. HUD and mobile controls scale, hit and shield rings actually draw, the death report doesnt sit on top of Game Over, Clear All missiles works. Descent bosses and spawns use the whole map now and Descent stops leaking into Arena. Surely there wont be more bugs! (there will be, thats what V1.11.1 is for)
-V1.11.1 - Bug sweep and safety net, step 1 of the overhaul. If the game throws an error mid-frame it now keeps running instead of freezing for good. Descent aiming finally points where your mouse is when you are far from the corner. The two card conditions that were free (no shield face down, no damage near debris) are real now. Deleted 7 functions nobody ever called. F3 shows a debug overlay with FPS, enemy counts and the error counter. Version label on the main menu and the service worker now match, so you can tell the update landed. Probably.
-V1.11.2 - Pause finally exists. Esc or P (or the Pause button up top) freezes everything, and the game pauses by itself if you switch tabs or windows. The card timer conditions (clear in under 25s) run on game time now, so pausing cant cheat them, and they start when the wave starts instead of when the last one ended. New Settings screen (main menu and pause menu): volume, mute, graphics quality low/medium/high, and aim mode on phones. Every state change goes through one function now. Universe cant be paused yet, it is abandoned anyway. Next up: V1.11.3 controls.
-V1.11.3 - Controls and ship handling, step 3. Every input (keyboard, touch, controller) goes through one action map now, new file input.js, and the key bindings are data so rebinding can come in step 8. Controllers work: left stick moves, right stick aims, RT fires, LT missile, A boost, B reload, X special, Y ping, LB missile type, RB formation, Back deploy, Start pause, and the D-pad and A/B walk through the menus. Boost and special remember a press for 0.2s so hitting them a hair early still works. Ships handle by class now (light snappy, heavy and capitals floaty, Comet/Vengeance/Retribution fastest of all), numbers live in data.js per ship. Medium ships feel exactly like before. Hotkeys no longer fire while paused. A deployed hull can aim and shoot now (it was spawning with no turn speed, so it could never fire), and leaving a run asks with an in-game box a controller can answer. Next up: V1.11.4 game feel.
-V1.11.4 - Game feel and effects, step 4. New file fx.js and the game finally FEELS like something. Heavy guns kick the camera, shields break with a burst, boosting and missiles and overheating all shake the screen, and big kills freeze the game for a split second (boss kills go slow-mo too, hell yeah). Muzzle flashes on your guns, damage numbers (Settings: Off, Big hits, All hits), a red chromatic flash when something really hurts you, and a pulsing red warning plus a beep when your hull gets low. Every special has its OWN effect now (all 15, none look alike), dodges leave a ghost and a streak, and thrusters grow a trail the faster you go. Descent shows red arrows at the edge for enemies you cant see yet. Settings got a screen shake slider and Reduce flashes. Quality Low turns all of it off so phones dont suffer. Next up: V1.11.5 combat depth.
-V1.11.4.1 - Mobile controls fix. The sticks moved in from the corners to the middle of the free space on each side, and the trackpad is way bigger now and sits in the middle of its side instead of squished on the edge. BOOST rides on top of the trackpad when you use it.
-V1.11.4.2 - Trackpad is back to its ORIGINAL size (I made it huge, my bad), it just sits in the middle of its side now. And updates reach the app way more reliably: the cache no longer hands back old files, the app checks for a new version every time you open it and every 15 min, and reloads itself on the menu (or shows a banner mid-run).
-V1.11.4.3 - Trackpad is wider (fills the space between the edge and the middle buttons with an even gap each side), a bit taller and sits higher, right under BOOST, which didnt move.
-V1.11.4.4 - Mobile buttons: PING and SPECIAL swapped places, MISSILE and its swap button moved out to the left edge, BOOST moved out to the right edge.
-V1.11.5 - Combat depth, step 5. New file combat.js. You can SEE what your shots do now: grey flecks while armor soaks the hit, ARMOR STRIPPED when it pops, and the hull bar flashes white when you get through. Enemies get status effects (burn, slow, disable, mark, corrosion, bastion) with little icons over them, and PING now marks its target: +20% damage and its hit zones light up. Big ships have parts, drawn on the real sprites: Prometheus, Bulwark, Healer, Dominion and Dreadnaught have a weak point (x1.6 damage once the shield face over it is down), engines (kill one and the ship slows down), gun mounts (kill one and its guns go quiet) and special systems (siege lens, bastion projector, healer emitter, beam arrays: kill it and the ability stops, it comes back at half health after 15 to 20 seconds). Telegraphs: the Dominion beam draws a line and locks its aim just before firing, Prometheus has a siege shell with a laser sight, the Dreadnaught drops a ring of mines under half health with a warning, and EVERY gun on slow firers and the Dreadnaught shows a little square closing in before it shoots (before only the first gun warned). Mines and shrapnel are a thing: Corsairs lay them, you can shoot them to lure enemies into them. From wave 2 a risk/reward cache shows up ringed by mines: grab it for credits, score and a damage overcharge. Every enemy got ONE behaviour: Raptors do strafing runs, Sprites lunge as a pack, Rouges back off when their shield is down, Corsairs lay mines, Bulwarks raise a damage-cutting bastion, Healers pulse the most hurt ally, Prometheus fires a siege shell. Skill pays: precision hits and subsystem kills stack up to +20% damage for 6 seconds, mine kills and subsystem kills give bonus credits, and the wave summary shows a Skill score. Time-to-kill table for every enemy and weapon is in the code for balancing. Next up: V1.11.6 Wave Director.
-V1.12.1 - THE REWORK STARTS. Galactic Horizons is becoming a Story Mode game in the style of ULTRAKILL, and this is step 1: scale, camera and movement. The main menu now says Story Mode, Account and Settings. Arena, Universe and Base are hidden but still in the code (add ?legacy=1 to the address to bring the buttons back, they wont be kept up). Pick Comet, Vengeance or Retribution and you drop into a big empty sector with a few enemies and a +ENEMY button to spawn more. Everything is much bigger now: Comet is 32 long on a screen thats 420 tall, a Corsair is about 5 Comets, and the Dominion is so tall it barely fits on screen. The Dreadnaught is bigger than the screen. The crosshair is the only way to aim. Push it toward a screen edge and the camera leans that way and zooms out a bit, but your ship never gets stuck in a corner, not even at the edge of the map. New moves: DASH (Shift, B on a pad) is a quick burst with a short window where nothing can hit you, you get 3 charges (Comet 4) that come back one by one. BOOST is a toggle now (C, LB on a pad) with a fuel tank and its weaker than before. Ships drift now, Comet the least and Retribution the most. A MOMENTUM number builds while you stay fast, dashing and landing hits while moving feed it, stopping or getting hit drains it, and your engine flame changes colour as it climbs. On a phone the layout is new: fire button top right for your right index finger, an aim pad for the right thumb, DASH next to it, the stick and BOOST on the left. Vibration on dashes, boosts and hits (Android and controllers, switch it off in Settings). No ammo and reloading in Story Mode for now, the new rotary gun comes in the next step. Next up: V1.12.2, the rotary gun with swappable modes and the parry.
-V1.12.2 - THE GUN. Story Mode gets its real weapon, the rotary gun, and the parry. First the camera: the view is a bit more zoomed out now (480 tall) and the crosshair pulls the camera harder, your ship sits about 28% in from the edge when you aim all the way out, and the big ships got scaled up to match so a capital ship still barely fits. The gun has four modes and you cycle them with one button (Q, mouse wheel, Y on a pad, or the SWAP button on a phone) or pick directly with 1 to 4. Every mode has a primary (fire) and an alt (right click, X, LT, or the new ALT button). PRECISION is a hitscan shot, the alt is a charged piercing beam, and it runs on heat. BURST is a shotgun with a blast alt, it has 6 shells and reloads by itself when empty, tap fire in the green zone while it reloads for a perfect reload and +20% damage, tap outside it and you eat a longer reload. MISSILE locks onto what your crosshair is closest to and the alt is a 5 mini cluster, missiles come back one by one. UTILITY is a fast light stream, its alt is a hook placeholder until V1.12.6. Each mode keeps its own cooldown so a miss in one doesnt block the others, and overheating can be escaped by swapping. PARRY (E, RB, or the PARRY button) opens a short window, shots coming at you inside the arc in front of the crosshair are reflected back at double damage and double speed, a catch gives you momentum and cools your gun, whiffing it costs you a longer recovery, and shots that hit you from the side while you were parrying hurt a bit more. The weak points on big ships now show up when your crosshair gets near them, in any mode, ping is gone from Story Mode. The four modes and their numbers are placeholders, I know you dont love them, theyre all in one data table in guns.js so swapping them out is easy. The old heat bar and ammo counter are hidden in Story Mode, the new gauges sit under the dash pips. Next up: V1.12.3, modular ships, starting with the Dominion.
-V1.12.2.1 - Phone controls fix, you had too many buttons for two hands. The BOOST button is gone: tap DASH to dash, keep holding it for about a third of a second and it also toggles boost. The ALT button is gone too: press FIRE and hold for the normal shot, or press it twice quickly and hold the second press for the alt (so charged shots still work). Parry and swap stay as buttons. Next up: V1.12.3, modular ships, starting with the Dominion.
-V1.12.3 - MODULAR SHIPS. The Dominion is rebuilt out of parts in Story Mode, traced from your art into vector shapes so it looks the same but every piece is its own thing now. It has 15 parts: two wings, the ribcage, the tail block, the engine, the beam bracket, six pods, the nose, plus the hull and the dark core underneath. Shots now hit the exact outline of whatever is under them, not a circle. The shield still soaks first, then the part you hit takes the damage and breaks off at 0 HP. Broken parts become debris like the arena kind, they drift a bit, then sit there blocking shots until you shoot them or they fade after 30s. Lose a pod and its gun goes with it. The heart hides under the ribcage, shoot the ribs off or thread shots between them, and killing the heart kills the ship. The guns are different too: the front pods throw fans of shells with one lane left open, the rear pods sweep crossing laser streams, the nose charges a railgun along a locked line, and the old beam still gets its warning line. One attack at a time, always a visible wind-up (the gun glows), a clear burst, then a gap. Hard, but never random bullet hell. The more guns you shoot off, the faster it gets with the rest. The arena, Universe and Base still use the old flat Dominion. Dominion parts flash red when you hit them, and it turns way slower now (and stops turning once it locks its aim, so you can get around it). Oh and the Dominion now sits out in the Story playground from the start, so you can actually find it. Next up: V1.12.4, style, ranks and checkpoints.
-V1.12.4 - STYLE, RANKS AND CHECKPOINTS. Story Mode now has a real level, the survival test: six groups of ships arrive over three minutes, then the Dominion, and killing it ends the level. If the field is empty the clock skips ahead so a fast player really does finish sooner. Clear a group and you get a checkpoint. Die and you go back to the last one: the ships since then are gone and come back, kills and style roll back, the clock keeps running, the death is counted and P rank is lost. It is harsh on purpose: the checkpoint is used up (die again and you go one further back) and you lose your style meter and momentum. When the Dominion dies you get an end screen grading TIME, KILLS and STYLE from D to S, an overall rank, and a P if it is S in all three with no deaths. The style meter is new: ranks D, C, B, A, S, SS, SSS and G. Swapping modes (more for one you have not used lately), clean parries, shooting parts off, kills, combos (an alt lands, then a different mode hits) and dodging an overload all feed it. Repeating yourself pays less, getting hit and standing still drain it, and it decays all the time, faster the higher you are. Holding a rank gives boosts: damage, reload and cooling speed, momentum gain and dash recharge. Guns: the old shotgun is gone, Burst now fires each hero's own old cannon (Comet one shell, Vengeance a red double, Retribution a double), Vengeance fires red in every mode and those shots heal it. Missiles are slower. Rapid fire does two thirds of the damage, pierces less and heats up faster, and if you keep holding fire after it overheats, your ship flashes red three times and blows up. Dash as it goes off and you take nothing and the blast hits hard. Combos do not have real effects yet, that is V1.12.4.1. Next up: V1.12.4.1, the combo system: armor layers, electric, sticky balls and orbiting missiles.
-V1.12.4.1 - THE COMBO SYSTEM. Your weapons finally do things to each other. ARMOR is physical now: every breakable part of the Dominion wears a plate over a stripped frame underneath. Shots wear the plate down, you can see holes open up in it and the bare frame (ribs, a few glowing bits) show through, and when it is gone the part is bare. The Charge shot (Precision alt) strips plates 5 times faster. Rapid fire can only hurt a bare part now (it still chews shields, and it does nothing to anything that still has armor), and the plain armor bar on other ships works the same way. A Healer slowly puts plates back on, so the Dominion fight now comes with a Healer, and killing it first matters. ELECTRIC is the Cluster missiles (Missile alt): where they land the shield goes dark for a few seconds, shots go straight to the hull, then the shield comes back as it was. Comet 5 seconds, the others 3.5. The BLAST (Burst alt) is a ball now: it flies a short way and stays, glowing, for 8 seconds (Comet), 6 (Vengeance) or 5 (Retribution), 3 at a time, and anything that touches it sets it off. Shoot a Precision hitscan or Charge through a ball like a coin: the shot bends to the next ball or the nearest enemy and hits 50% harder for every ball it used (Retribution 75%, Vengeance heals 2% of its hull per ball). Missiles that come near a ball circle it, and a shot through the ball sends them all onto the target. Overload with a missile near the ship goes off huge: 1.6 times as wide and double damage. Chains, armor strips and shields going down all feed the style meter. Grapple-hook combos wait for the hook in V1.12.6. Next up: V1.12.4.2, a weapon wheel, then V1.12.5, the level format and the first real level.
-V1.12.4.2 - WEAPON WHEEL. Switching guns is a wheel now. Hold Q (or the swap button on a phone, or Y on a pad) and a little wheel opens where your pointer is, with an icon for each gun: scope for Precision (up), shell for Burst (right), missile for Missile (down), chevrons for Utility (left). While you hold, drag toward the one you want, hover shows its name in the middle, let go and you switch. Drag nowhere and let go and you stay on what you have. A quick tap still jumps to the next gun, and the number keys and mouse wheel work like before. Next up: V1.12.4.3, the guns' alts get proper triggers and the controls get customizable.
-V1.12.4.3 - ALTS AND CONTROLS. Every gun's alt works differently now. PRECISION: just hold fire, after a beat it starts charging, let go and the charged shot goes out (the alt key still works too). A quick tap shot is electric now as well, about a third as strong as the charged one, and charged shots still do the coin thing. BURST: the ball got its own button (B, or the BALL button on a phone, only shows on Burst), and there's no cooldown anymore, you can only have 3 out and the oldest vanishes. MISSILE: tap an enemy to mark it, every missile and ball homes on it and a marked enemy counts as a coin for the hitscan chains, tap again to set off everything of yours that explodes. UTILITY: tap an enemy, a broken off part, debris or a missile and the hook shoots out super fast, grabs, and keeps the length it grabbed at. Lighter ones get yanked and subdued, heavier ones pull you, and you can swing around them and get faster. A hooked missile tows you where it was pointed. Swing an enemy into another one for crash damage. Tap again, dash, or wait 25 seconds to let go. Missiles are bigger and look like missiles now, and blasts reach the edge of big ships instead of only their middle. CONTROLS: Settings has a new Controls and button layout screen. Rebind keys and pad buttons, drag and resize the touch buttons, change their opacity, left-handed mode mirrors everything. Next up: V1.12.5, the level format and the first real level.
-V1.12.5 - THE FIRST REAL LEVEL. Levels are data files now (levels/l01.js): world size, where you start, the exit gate, parallax nebulae and planets, asteroid fields, the encounters with every ship placed by hand, and the rank thresholds. THE BROKEN BELT is a 12000 wide run with five encounters, PICKETS, PATROL, GUNSHIPS, BULWARK LINE and then the DOMINION with its Healer. Ships only exist once you fly into an encounter's trigger, clearing one drops a checkpoint, and when everything is dead the gate opens and you fly into it to finish. An arrow on the edge of the screen points at whatever you should do next. Asteroids block bullets (yours too, so hide behind them) and scrape off your momentum if you hit them hard. Dying still sends you to the last checkpoint and uses it up. Story saves are version 3 now and start clean: each level remembers your best rank, time, kills and style, and ranks pay out P-points (D 0, C 1, B 2, A 4, S 7, P 12, only the improvement counts). The survival test is still in the menu. Next up: V1.12.6, the hook gets its full R6 pass, plus healing.
-V1.12.6 - HEAL, SWING AND A NEW SOUND. The old pew laser sound is gone, I made a new one: a short dry chunk with a low thump and a crack, no zap sweep (the old file was almost 2 seconds long and played on every shot, which is probably why it was so bad). The dash doesn't let go of the hook anymore. The hook crash really works now: a stunned ship on the rope didn't keep any momentum before so it could never swing, now it does, it swings round you when you turn, and if you let go while it's swinging it gets thrown and still crashes into whatever it hits. Killing a ship with a crash gives you 10% hull back. HEALING: hold MEND (H, X on pad, or the MEND button) to burn momentum into hull, 100 momentum is about 40%. A clean parry heals 3%. PERFECT PARRY: hit it in the first 5 frames of the window and the shot comes back 4x damage and much faster, gives double the momentum and heals 7%. SURGE (Z, R3, or the SURGE button): costs 40 momentum, reloads, vents all the heat and gives you a dash charge back. Next up: V1.12.7, the missiles and the balls get reworked.
-V1.12.7 - MISSILES AND BALLS, PART 1. The third ball in a chain was a ghost, it never got used up. Fixed, the last ball in a chain goes too and the shot carries straight on. Balls: a stuck ball doesn't hurt anything on its own anymore, you have to detonate it (Mark tap, a burst shell through it, a parry launch). One ball every 0.2 seconds, always. Utility bullets that fly past a ball circle it tight, up to ten. Hook the ball and it follows your crosshair on the rope: with three or more bullets round it and moving it's a WRECKING BALL that hits everything it touches, and a hitscan through it sends every bullet out in all directions. Parry a ball up close and you knock it away along your aim, overcharged, and everything round it goes off when it lands. MISSILES: one that isn't fired at a lock circles the nearest enemy now (eight per enemy, each in its own spot). Utility bullets overcharge them (up to three times), a hitscan or a burst shell sets one off and the ones next to it, and if you hook a ship with missiles circling it and crash it, the whole swarm goes off as one with a bonus. A perfect parry of an enemy missile gives you an overcharged one. A hooked missile follows your crosshair. MEND now slows you to a crawl and you can't do anything but move: no gun, parry, dash, boost, hook, surge or weapon swap. Next up: V1.12.8, the Beacon gun and the Drill, and the six-slot weapon wheel.
-V1.12.8 - BEACON, DRILL AND THE SIX-SLOT WHEEL. The weapon wheel is a lot bigger now and has six slices (two top, two bottom, one on each side), keys 5 and 6 pick the new guns. A hooked missile can't be outrun anymore: it matches your speed and pushes you along when you speed up, and missiles fired at a ball you're holding fly to it and circle it. BEACON: the bolt is a thick purple laser at medium speed that does next to nothing to shields. Alt fires a device a ship's length out, two loose ones join with a beam that ticks whatever crosses it (six slots, three pairs, ten seconds). Shoot a device right into an enemy and it sticks, takes two slots, lasts twenty seconds and fires its own laser out from the ship's centre through the device. A hitscan through a device overcharges the pair: wider, blue, slows enemies. Hook a device and the whole pair follows your crosshair. Things through a beam get stronger: Beacon bolts hit shields hard, utility bullets are boosted, balls get bigger, pull enemies a little and make a hitscan deadlier, and a missile through three beams turns into a slow nuke that locks the biggest ship (one at a time). DRILL: one drill at a time, slow and short range, it sticks to a ship, mines through armor, spews bullets out of its back and heals you slowly. Burst shells push it deeper. Alt blows it up and fills a nearby ball with bullets. Hook a drilled ship and boost away to tear parts off (they stay hooked so you can crash them), crash a drilled ship into another and the drill goes into the one it hit. Touch it to take it back, it stays ten seconds if its ship dies, and a device shot into it makes it red hot for ten seconds. A loose drill can be hooked and follows your crosshair. Next up: your playtest notes on the new guns, then the next roadmap step.
-V1.12.9 - RIDING, PERMANENT BALLS, 20 SECOND DEVICES. A hooked missile used to die after about two seconds because it ran out of range, so riding it never lasted. Now it never runs out while the rope holds and it leads, you follow. Stuck balls are permanent now, no more timeout: they stay until a shot, a detonation, a parry or a fourth ball uses them up. Loose devices last 20 seconds like the stuck ones. An overcharged wrecking ball hits a lot harder. Next up: your playtest notes on the new guns, then the next roadmap step.
-V1.12.10 - PC FIX. On some PCs the game thought it was a phone: touchscreen laptops, 2-in-1s, or a PC with a touch screen as the main display. Then it turned the mouse off, never listened to the keyboard properly and showed the phone buttons, so nothing worked. Fixed three ways. A mouse or trackpad on the machine now always counts as a PC. If the game still guesses wrong, the first real mouse move or click switches it to mouse and keyboard and hides the touch buttons. And adding ?pc=1 to the address forces PC mode. Keys: WASD or arrows move, mouse aims, left click fires, right click or X is the alt, 1 to 6 pick a gun, Q or the mouse wheel swaps, E parries, Shift dashes, C toggles boost, B throws a ball, H mends, Z surges, F fires a missile, V reloads, Esc or P pauses. Next up: your playtest notes, then the next roadmap step.
-V1.12.11 - CROSSHAIR AND CONTROLLERS. If the PC had a joystick, HOTAS, wheel or virtual controller plugged in or running (Steam Input and similar count), and its aim stick rested a little off center, the game thought you were aiming with the controller every single frame, so the crosshair ignored the mouse. Fixed: the mouse keeps the aim until the stick really moves, and moving the mouse takes it back. Adding ?nopad=1 to the address ignores all controllers if you ever need that. Next up: your playtest notes, then the next roadmap step.
-V1.13.0 - FLOW. This one is about never having to stop. 1) Every gun's alt works from ANY gun now, on its own key: F ball, R or middle click hook, G beacon device, V mark and detonate, T blade. So a combo is two presses, not three trips through the wheel. Q tap flips to your last gun, Q hold is the wheel and time slows while it's open, and right click on a slice casts that gun's alt without swapping. Swapping costs 2 frames instead of 8, pressing fire a bit early still counts, and the guns never wait for the ship to turn. 2) Aim help: at full speed stuff slides across the screen at like 540 px a second, that's why you had to stop to hit anything. Shots bend a bit onto what you point near, more the faster you fly. Off, low or high in settings. 3) PRIME AND POP: any gun fills the ring around a ship, and when it's full a hit from a DIFFERENT gun pops it, and each gun pops differently (ARC, SHATTER, SWARM, SIPHON, SHORT, REND). No ball needed. 4) The Drill is gone. The sixth gun is the RIPSAW: you throw a blade, it cuts through stuff and comes back by itself. Shoot it and the shot splits, kick it with a burst shell and it explodes on every cut, feed it bullets or missiles, hook it, parry it back out and it gets hotter each time. 5) Beacon's fire is a beam that grabs what you point at and stays on it while you fly around. Point it at your ball and it's a tesla coil, at your blade and there's a cutting beam between you. 6) New phone controls: the stick shows up wherever your left thumb lands, aim anywhere on the right side, the crosshair holds on to ships, and you change guns by SLIDING on the fire button without letting go. ALT works the same way. Two taps on the left is a dash. 7) It looks way better: new backgrounds, engine flames, real shots instead of red rectangles, way fewer circles and bars, sharp on every screen, and it draws several times faster. Slow phones no longer play in slow motion. 8) New sounds for all the new stuff. Next up: the heroes feeling different from each other, and allies.
-V1.13.1 - HEROES AND ALLIES. The three heroes finally play differently. COMET has SLIPSTREAM: right after a dash your guns hit 35% harder and fire faster, and shots that barely miss you give momentum. VENGEANCE has RAGE: the lower your hull the harder you hit, the red bullets heal more, and kills give hull back. RETRIBUTION's dash is a RAM: it smashes through ships and throws the small ones, and its hangar repairs any ally close to it. (It still uses the Comet drawing because there's no Retribution art yet, so I recolored it to steel and ember for now.) And the old ships are back as ALLIES. Nobody gives orders: each one looks at the fight and decides. Fighters do passes, gunships circle, big ones hold range, they all go for whatever you mark, they cover you when your hull is low, they back off when theirs is, and the Medic follows whoever needs it most. Enemies shoot at them too. Some big ships are sitting empty: stay inside the ring for a moment and YOU fly it, with its hull and its turrets, and if it blows up you get thrown out in your own ship and the blast hits everything around. Boost gives the ship back. There's a Nemesis to try in the playground and a Wasp waiting for you in the Belt. Next up: a real UI, an armory with weapon variants, and stuff to spend P-points on.
-V1.13.2 - Every screen is new. Pick hero, pick level, Launch. There is a How to play page now with every combo in it, open it from the pause menu whenever.
The HUD got redone: hull and style on the left, dash and momentum right above the guns, and your gun's heat, shells and reload window are on the crosshair so you never have to look away. Arrows at the edge show ships you can't see, white means it is about to shoot.
New ARMORY. Every gun has two other versions you buy with P-points, so ranks finally pay for something. Twin Rail, Longbow, Scatter, Mortar, Hornets, Torpedo, Needler, Scorch, Lance, Storm, Buzzsaw and Shurikens.
Planets are real planets now and asteroids look like rocks and not like grey stop signs. Settings are in tabs, there is a music slider (music comes later). Arrow keys, Enter and Esc work in every menu.
Balance: burst shells hit 60% harder, the Ripsaw and missiles hit less, they were doing three times everything else.
Fixed: the controller losing its place in a menu after pressing something, and the guest message saying story progress isn't saved. It is.
Next up: enemies that come apart, and the rest of the Kestrel system.
-V1.13.3 - ENEMIES COME APART NOW. All your ships are cut into parts: wings, pods, noses, engines, claws, arms. Shoot a part enough and it breaks off, and whatever it did stops. No pods, no missiles. No arms, no healing. When something dies it falls into its actual pieces. Hook a loose part and boost and you rip it off.
Every enemy has its own brain. Drones throw themselves at you (parry them, they turn into your bullet). Raptors do passes. Rouges fire shells and missiles you can shoot down or parry. The Corsair has a lance, when the line stops moving get out of it. The Bulwark's front eats everything so go around, or break the plates. Medics tie themselves to whoever is hurt. Prometheus launches drones and has claws if you get close. The Dreadnaught is a real boss with three phases.
They warn before everything, nobody shoots from off screen, and only a few attack at the same time.
FOUR NEW LEVELS: Red Tide, Glass Reef, Long Shadow and Bone Throne. Names are placeholders. New toys in them: rocks full of fuel, crystals that bend your precision shot like a ball does, rocks that move. Rocks block straight shots now, and you can hook any rock and swing around it.
New explosions, enemy sounds come from where the enemy is, the camera steps back for the Dreadnaught.
Balance: Vengeance hit 3.5 times harder than the Comet and Retribution 8 times, so nothing survived long enough to do anything. Now it is 1.4 and 1.9. The Ripsaw bites less every cut into the same ship until you throw it again.
Next up: a level inside a planet's atmosphere and one inside a megastructure.
-V1.13.4 - Two new kinds of map.
LOW SKY is inside a planet's atmosphere: you fly low over the ground, ships throw shadows on it, clouds go over and under you. Jet streams carry you and build momentum. There is a storm, the circles are where lightning lands, and it hits them too so drag people into it. New enemy: the turret. It can't move. You can rip it off.
THE LONG HALL is inside a megastructure. Walls stop everything, doors shut behind you until the room is clear, and you bounce. Blades bounce off the walls and come out hotter. You can hook the walls and swing.
They are levels 4 and 5, so the Kestrel system has seven now.
Next up: scripted events, so things can happen in the middle of a level.
-V1.13.5 - Things can happen in the middle of a level now. This is the framework, the story is yours: every line in the game right now is a placeholder that says so.
A level can have events: when you get somewhere, when a fight starts or ends, when a boss is at half hull, after some time. An event can show a line (as radio while you play, or in a cutscene with black bars that waits for you), move the camera, bring ships in, fly them somewhere, take them away, shake, flash, change the music, and remember things for later levels.
Tap to go on, hold to skip. The clock stops in a cutscene.
The Dreadnaught has an entrance (only the first time) and two Falcons show up in its last phase, so you can see how it works.
Fixed: drones and falling shells staying around after you die.
Next up: music.
-V1.13.6 - MUSIC. It follows the fight, and it always changes on the beat: quiet while you fly alone, drums when something is near, a heavy part for crowds or when your style is high, a boss part, and one more for when the boss is almost dead. It comes down only at the start of a bar after things have been calm for a bit. Pause, dying and the weapon wheel put it under water.
Every level has its own song. The songs are placeholders made in code, the engine under them is the real part, so real tracks can go in later.
There is a music slider in Settings, Sound.
How to play now covers taking ships apart and everything the levels can do.
Fixed: Enter and Space did nothing on menu buttons, the kill count going over the total after dying, the story screen on very small phones, and the guest message covering the Launch button.
That was the last step of the rework list.
-V1.13.7 - THE FLAGSHIP UPDATE. The Retribution has its own ship now, drawn for it, and it is the only hero made of parts: two jaws, two thrusters, two wings, two engines. Each one does something. Jaws take the edge off hits from the front and make the ram hurt, thrusters are a dash each, every wing has a gun that picks its own targets, engines are speed. Take enough hull damage in one place and that part is torn off and floats away. HOOK IT and it reels in, snaps back on and heals you 10%. Flying into it works too, for less. Leave it and the hangar slowly builds a new one. There is a small ship next to your hull bar that shows what is loose.
It also reaches 25% further with everything, sees further, and two wingmen always fly with it: from the start, at every checkpoint and after every death.
Balance: all three heroes hit about the same now. The Retribution was doing two to four times the damage of the Comet. The Comet hits harder, stops and turns when you say so, and its dash bonus is what puts it on top. Bigger ships only get a little more of the rest.
Ripsaw: the blades hang for a moment at the end and then come home fast. Parry one and it shoots back out ON FIRE: twice the damage, twice as deep.
Blue ships are allies, no exceptions. The little blue enemy is now a harvester drone, and the Nemesis is gone from Story Mode (the empty ship to take over is a Tempest).
New opening film, no words in it, the story is still to come. Any key or tap skips it, after the first time only the logo plays, and Settings can show it all again. New login screen, new logo, new icon with the Comet.
Fixed: the login said guests have no save, they do. The app description said arena game.
-V1.13.8 - REAL MUSIC. The Broken Belt plays its own track now, breakbeat metal, in five layers that follow the fight: calm bells while you fly alone, the break and the bass when something shows up, the full riff for a crowd, machines and a choir on top for the boss, and everything wide open when it is almost dead. They all run at the same time, so it always changes on the beat.
GALIANT'S THEME. Get your style to S or better, in any level, and his theme takes over from the next bar. Drop below S and you have two bars to get it back.
Settings, Sound has Music style: Metal or Arcade. Arcade is the old synth music everywhere, it is not going anywhere.
Music starts in the menus now, not only after the first launch, and the tracks load there so they are ready when you launch.
Fixed: LOW SKY had asteroids floating over the ground. They are rock towers now, standing on the planet, with grass on top. You still hit the top, not the sides.
-V1.14.0 - ACT 1. Badger flies with you now. Same Comet as you but with white stripes, in all seven Kestrel levels. He talks, he shoots, he shouts at you when you hit S, and he can't die, he just drops back, patches up and comes back mad. All the lines are in levels/act1_lines.js and they're a DRAFT, change whatever you want.
The act is toned down in ships and turned up in danger. No Dominion in level 1 anymore, there's THE TOLLKEEPER, a Bulwark that blocks the way out. Red Tide ends with THE BUTCHER, a Corsair somebody kept welding armor onto, instead of a Prometheus. The Dominion is the big kill of level 6. Hits cost more the deeper you go, and the ships busy with Badger don't hold back the ones that want you.
Something passes under you in the Glass Reef. Then in Bone Throne it finds you. You don't fight the Dreadnaught, you RUN. Nothing hurts it, it eats rocks and its own ships, and if it catches you it throws you forward and takes a chunk of your ship.
Halfway there are four haulers with people on them, and Command says to leave them. Hold the line or follow orders. Hold, and you have 60 seconds to keep them alive, the ones that make it are remembered by name in your save. Go, and Badger turns around without you. Either way he gets hurt, and either way he lets you have it at the gate.
Two Ascendant ships, straight from Franco's drawings, only in the Playground for now: GHOST, a small fighter that flickers, turns its colors inside out and shows up behind you, and SPECTRE, as big as a Dominion. When the Spectre is inverted, HOLD YOUR FIRE, it eats every shot and gives them all back.
First flight of every Act 1 level is in the Comet, after you clear it you can take any ship. A frame that breaks halfway can't slow the game down anymore either.
-V1.14.1 - S IS A MOMENT NOW. The second you hit S rank your ship lights up in pale blue, right along the hull, and for 5 seconds you hit 25% harder, reload 30% faster, get your dashes back 60% faster and fly 12% faster. Nothing can take the rank from you while it lasts, and when it ends you keep some meter to spare, so one hit doesn't throw you back to A.
The music doesn't get interrupted anymore. Galiant's theme fades in over the level's track, on the same chord, and fades out the same way, and next time it goes on from where it stopped. Going from the menu to a level and back blends too.
The arcade song is gone unless you pick it in Settings. The menu and every level fly the Broken Belt track now, each one in its own key and speed (Bone Throne is the fastest), until they get their own.
-V1.14.2 - MORE MACHINES. The Harvester factory sound used to play only on top of a boss. It has its own layer now, in every fight: you hear it far away for eight bars, then it takes over for eight, hammers, chains and a press on the one, while the guitars and drums step back. It keeps clanging under Galiant's theme too, just quieter.
-V1.14.3 - Wrong metal, sorry. The part you meant is the RIFF, the rough guitars that come in at 0:22 of The Broken Belt. It only played against crowds and bosses. Now every fight has it: four bars of drums and bass, then the guitars crash in and stay for twelve. The factory layer from V1.14.2 is out again, bosses keep the machines they had.
-V1.15.0 - THE LEVELS THAT MATTER HAVE THEIR OWN SONG. Bone Throne is a fast one: it starts warm, Galiant's half of the tune and Badger's half answering each other, then together. When the Dreadnaught shows up it turns into a gallop with the thing's steps under it, holding the line puts a horn as big as a ship on top, and on the run for the gate the brass asks Galiant's half again and again and nobody answers. The argument has its own music too.
Long Shadow, where the Dominion waits, is slow and heavy, half the speed and twice the weight, with five notes hidden everywhere that you'll hear again much later. When the Dominion is breaking, everything doubles its speed.
The normal levels keep The Broken Belt. Galiant's theme joins every song in its own key.
-V1.16.0 - THE SHIPS FIT THE WORLD NOW. Every one of Franco's drawings is still exactly the same file, but the game lights them while they fly. The sun stays in one place, so the light slides over a ship as it turns, and every panel has an edge and a belly.
The yellow veins of the Harvesters, the blue strips of the Wardens, crystals and drives are lamps, with a pulse running through them from the drive to the nose. It gets faster and brighter right before something shoots at you.
Every engine has its own flame, ships lean into their turns, and a hurt ship gets scorched and cracked with embers in the cracks. That goes for you too. The Dreadnaught is... yeah. Go look.
-V1.16.1 - THE SHIPS MOVE. The Dreadnaught's arms reach, its hands close and its jaw opens. The Prometheus spreads its claws before it shoots, drones flap their fins, the Medic squeezes its prongs, Raptors flex their wings and Rouges turn their engine pods into a turn. Your Comet folds its wings back when you boost, and the Vengeance closes its blades.
The opening film and the home screen use the same ships as the game now: same light, same glow, same flames, same moving parts.
Every ship paints its light every few frames instead of all of them, and if your device still struggles they simplify themselves.
-V1.17.0 - The Comet and Badger are 3D models now! Well, photos of a 3D model: every lean, every wing position and six directions of light, taken beforehand, so nothing 3D runs in the game and they actually draw faster than the old ones. The wings fold in when you boost and move when you lean, Badger has his white streaks, and your gun is a real part: it kicks when you shoot, spins on rapid fire, and changing modes pulls one in and pushes the next one out. Also on the home screen, the ship menu and the opening.
-V1.18.0 - Vengeance and Retribution are 3D now too, and all three heroes are a size bigger so you can actually see them (what can be hit stayed the same size, so it is not harder). They lean a lot more when you turn. Vengeance's struts pull on its wings and its turret turns to whatever it is shooting. Retribution really comes apart: tear a wing off and you see the frame and the pipes underneath, and the piece that floats away is the 3D one. The guns stick out bigger too. Badger grew with the Comet.
-V1.19.0 - The enemy ships keep their drawings, but what matters on them is 3D now. Rouges, Corsairs, Bulwarks, Medics, Prometheus and the Dominion have real turrets that turn to you and kick when they fire, and they go when you break the part they sit on. The Dreadnaught carries missile launchers on its ribs. It also has eyes. So does Prometheus. They follow you. Everything that was still old got remade too: all the missiles (yours, theirs, the nuke), mines, beacons, the hook claw, the gold crates, the gun towers, and the gate at the end of a level is an actual gate you fly into.
-V1.20.0 - THE OPENING IS A REAL CUTSCENE NOW. Shot in 3D with the actual ship models, from real camera angles: sunrise over a quiet world, the Dreadnaught goes right over your head teeth first, its eyes light up, and the Comet, Vengeance and Retribution go for it. The Dreadnaught got a real body for this, every bone in the drawing is round now (only in the film, in the game it is still the drawing). It plays in full once for everybody, and you can watch it again from the settings. New sounds for it too.
-V1.21.0 - CHEMISTRY. The prime and pop ring is gone. Instead ships are made of things, and things react the same way everywhere, like the fuel rocks and the crystals. ARMOR: Burst, missiles, blades and anything you throw crack it, and plates of it fly off. Bullets ricochet, with a sound. INSIDES: under the plates there is machinery you can see, and now Utility, Precision and the Beacon do the work: sparks jump on to the next ship, bullets feed you momentum and hull, and once enough went in the core blows and takes a bite out of everything near. CHARGED: a turret that is winding up looks like your ball. Precision blows it up. The hook rips it off, and it is still charged. EXPLOSIVE: missile pods and mortars go up from Burst and missiles, and if you cut or tear one off it is a bomb. LOOSE: anything that came off weighs nothing on the hook. Swing it, or let go and it flies at what you are aiming at. Explosions set off whatever else can go off, so one thing leads to the next. The Bulwark and the Corsair have the whole set, pods and mortars work on everyone who has them. The wrong gun does 75%, and the same gun over and over fades on a big ship until you use another one (on the really big ones Galiant says so). THEY LEARN: every level has its own fixed strength, none in the first and more in each one after, and what they learn is whatever you lean on: they step out of the way of shells and blades, drop flares for missiles, jink when you hold your aim on them, or saw through your rope. It tells you when they have, and mixing it up makes them forget. TEST LAB, under Practice: ships that come back, a list of what is new to try that ticks itself off, and switches. It changes with every update. PHONE: the weapon wheel slows time now like on PC, it is a lot bigger, sits in the middle of the screen where your thumb does not cover it, and a shaky thumb no longer flickers between two guns.
-V1.22.0 - THE DREADNAUGHT IS A REAL BOSS NOW. One trick per phase, all of it out of the same rules as last time. PHASE 1, THE HANDS: its slam sends a hand out on a chain of bone, and it gets stuck where it lands. Hook it, fly away, and the whole arm comes off. Now you have its arm. Hit it with it. PHASE 2, THE MOUTH: the bone grows back, and it starts breathing in. You, the wreckage, your balls, its own drones, everything goes. Feed it something that explodes and it chokes, wide open. Go in yourself and it chews. If nobody feeds it, it spits. PHASE 3, THE HEART: its bones come home (hook one on the way and it stays yours), you can see its heart, and it winds up. Precision and the Beacon burst it. If you let it finish it goes through everything. The EYES charge before they fire like any other turret, so Precision blows them up and the hook pulls them out, still charged. It has armor and meat under it now, no phase can be skipped however hard you hit, the trick of each phase comes up often, and the bar at the top tells you what is going on. In Bone Throne it is still the thing you can't hurt. The TEST LAB is about this now: pick the phase you want to start at, and if you can die. Also: giants take a lot less memory.
-V1.23.0 - THE STORM EYE. The Prometheus at the end of Low Sky is a real boss now too, and her tricks are all electricity. PHASE 1, THE FENCE: she sends out four live drones that fly round her with lightning between them, and while they do she is POWERED and barely feels you. They are all on one wire, so one Precision shot into any of them takes the whole fence down and she gets the shock. Or hook one out of the ring and throw it back, it is a live bomb. PHASE 2, THE CLAWS: she comes for you. PARRY it and a claw snaps off right onto your rope, and now you have a bone blade: let go and it cuts through her and flies back to you. Miss the parry and she holds you in front of her cannon. Dash out. PHASE 3, THE STORM: her eye opens and drinks lightning, and the lightning goes where YOU are. So be over the eye when it is aimed and be gone when it lands. Three and the eye bursts. A Beacon device works as a lightning rod. If nobody does anything the eye fires all the way round. Low Sky gives you 25 more seconds for every grade because of her. She also has armor and insides now, her bays explode, and her skull cannon charges like any other turret. Big ships shove scrap out of the way instead of getting stuck on it. The TEST LAB is about her, with the list in the corner so you can see her.
-V1.24.0 - THE DOMINION. The last boss of Act 1 that was still just a big ship. PHASE 1, THE BROADSIDE: its front pods swell up before they fire three walls of shells. A swollen pod is charged, so Precision or enough Burst blows it up, and the hook takes it right off the ship. Then it is your rocket: let go and it flies home. PHASE 2, THE TOWLINE: it has a hook too. It reels you into its ram. Throw a blade down the line to cut it and the end whips back, or boost away as hard as you can until its nose comes off. PHASE 3, THE RAY: its heart fires one enormous line, and you know what a ball does to light. Put one in the way and the ray goes back where it came from. Rocks are cover. No phase can be skipped, and the heart can't be sniped through the ribs before the end anymore. This is only the boss of Long Shadow (and of the survival test), any other Dominion fights like it always did. The TEST LAB is about it.
-V1.25.0 - THE SMALL ONES. The ships you meet the most have reactions now too. RAPTOR: kill one with Burst, a missile, a blade or something you threw and it doesn't fall apart, it spins out and keeps going, on fire, into whoever is ahead of it. Line them up. It never hurts you. ROUGE: its missile pods are charged while they wind up, you can see it. Precision blows one. The hook takes it off with the missiles still in it, and when you let go they fly at whatever you're aiming at. HEALER: that green beam is a wire. A Precision shot into the Healer or across the beam runs down it and burns the patient. A blade cuts it. And if you're hurt, fly into it, the medicine is yours and the patient gets nothing. TEST LAB: a whole squad to try it on.
-V1.26.0 - story mode has a real menu now. "Play" on the title, then story or practice. Story has 3 save slots (your old save is slot 1, nothing lost)
and between missions there is a map of Kestrel: who controls what, the route, little news. New first mission: the SIMULATOR. Old ship, old arena, two guns, a few lessons
and Badger's name at the top of the board. New stories start with an opening, and there are cutscenes with rooms and people (black shapes for now). You can hold to skip
and watch them again from the map. Raiders in Bone Throne go for the haulers now, until you hit them. Then they want you. Test lab has that to try.
-V1.27.0 - two new missions, so act 1 has its ten. FIRST FLIGHT: the comet for real. Fly the rings, get the missiles and the hook, and then somebody shows up and wants to race
you. LANTERN: a patrol around a warden post, the beacon and the blades, and then a station calls for help. Six boats leave one by one and they can die. Their names are saved,
it will matter later. New stations and civilian ships (made in 3D), a hangar for the scenes, and the end of Lantern changes with who you saved. Test lab: boats and a race.
-V1.27.1 - fixes from playing it. The battle music stops when a cutscene starts (and stays off on the card after it), the move stick no longer gets stuck after a level, and the
opening waits until everything has loaded and then plays from the start, every time you open the game (tap to skip).
-V1.28.0 - there is something on the map that is not on any list. It shows up next to the academy once you have finished the simulator and three more missions. SIMULATOR 5: Galiant
built it when he was fifteen, and it flies like whoever flies it. So it flies like YOU: your guns, your distance, your dashes, your parries, counted from how you really play. It reads what you
always do, so change guns. Your last six seconds come back as a ghost and shoot again (and they hurt it too). You can rally shots back and forth. Every time you beat it there is a new version.
After it you get a flight report about yourself. Test lab has it too.
-V1.28.1 - the ship in SIMULATOR 5 looked broken: it was one flat red blob that came apart every time you hit it. Now it is your ship in red, with every plate, its gun (it changes and
kicks like yours) and wings that only fold when it dashes. The shots of your echo warn you a bit longer.
-V1.29.0 - you and Badger fly TOGETHER now. There is a ring next to your guns (a new button on the phone, X on the keyboard, Back on a pad). It fills when you shoot what he shoots and finish what he
started. Half full: CROSSFIRE, you both cut straight through the target. All full and something big in front of you: you go round it, on opposite sides, with everything. And without the button: a ball
near him gets passed on to the closest enemy, sometimes he throws you one, hook him and he swings you round and lets you go like a stone, and once in a mission he takes the shot that would have killed
you (that costs you the P). When he is hurt or gone, all of that is gone too. It works in every mission he is in, old ones included. Alt fire on the keyboard moved from X to N (right click is the same).
Simulator 5: no more cheese. It cuts the rope, it stops throwing blades you send back, and any trick works well once and worse every time after. Test lab is about flying with Badger.
-V1.30.0 - every mission of Act 1 has a scene now, and the act has an END. Why the belt matters (soup), the lockers nobody opens, the paint on Badger's ship, who is under the clouds of Low Sky, the plan made
of cans, one line for a name, and a boat. After Bone Throne you see what is left, and then the camera goes back, and back, until you see all of it. It depends on what you did at Haven. You can watch
them all from the map (missions you finished) or in the test lab. Low Sky does not stutter anymore: it was painting its mountains while you flew past them. Its ground is sharper too, with real town
lights. The Dreadnaught, the medic and the boats are ready before a mission starts, so nothing hangs when they show up. And the scenes have
music of their own: two strings when the two of you are together, one when somebody is alone, and a piece for the end that I timed to the picture.
-V1.31.0 - there is something hidden in every mission from Lantern on. Four test pilots flew these ships before you two and nobody says what happened to them. Their flight recorders are still out there, next to
what is left of their Comets, far away from the way through. There is no arrow. You get a SIGNAL: bars and a beep, and it goes faster the closer you are. Fly into the box and it is yours for good, even
if you die after. Eight of them, two of each pilot. The map plays them again and tells you where one is still missing. If you have all eight (and Act 1 done) there is one more scene. I am not going to
say what the other thing is. The news on the phone map do not sit on top of the buttons anymore. And the phone has less
to paint: the coloured clouds of the open missions cost almost nothing now (The Broken Belt paints 40% less every frame) and look the same.
-V1.31.1 - a night of looking for trouble. The game kept every damaged version of every ship in memory, so a long session on a phone ended in a crash: it needs less than half now and does not grow anymore. Beating Simulator 5
with its own echo broke a frame. On the iPhone the sound came back dead after a call or a locked screen, and on Android the music went on playing after you left the app. The buttons on the map are big
enough for a thumb, and Bone Throne has its whole name again.
-V1.31.2 - the result card tells you if there was a signal in the mission and you did not find it, and How to play explains it. The small letters in the scenes are not squeezed on the iPhone anymore. For the first time every mission was flown on
the engine that iPhones use, without one error.
-V1.32.0 - Lights out. This one is only in the test lab, it's an idea and not a mission yet: what if there's a place where the sun is gone? You get a headlight, and that's it. Everything else you only see when something lights it up: your shots, explosions, a ship that's about to fire. A ball you throw hangs there like a lantern and beacon devices light up the wall between them. And what you don't see looks at you, you always see the eyes. There's a switch for the light and one for the headlight, try it without. The rest of the game has its lights on like always.
-V1.32.1 - You can take your story with you now. If you play on a PC and on a phone those were two separate stories, and if you cleared your browser it was all gone. Now every story has a little "To another device" button: point your phone at the picture on the screen, or send yourself the link, and your ranks, points, guns, recorders and what you decided at Haven are all there. You pick which of the three saves it goes in and it asks before it replaces one. It's a copy, so they don't update each other. It also works as a backup, just keep the link somewhere. Badger's "WITH BADGER" sign finally shuts up: it stayed in the middle of the screen the whole mission if you never used the move, now it shows for seven seconds, not while somebody is talking on a phone, and he says his line once. And Low Sky is lighter to draw, the clouds cost half of what they did and look the same.
-V1.32.2 - The dark in the test lab is a real thing to play with now: light is what they see. Drones go for the brightest thing around, so throw a ball and they gather around it and start chewing on it, and the light gets smaller until they bite it out. Or you shoot it while they're all on it. The other ships see you as long as you shine: headlight, shooting, boosting. Turn the headlight off (L), don't shoot for a second and keep moving, and they only know where you were. Look at the eyes: orange means they have you, pale means they're looking. And if you hit one with pale eyes it never saw it coming and it's stunned. Missiles fall for a ball too. Still only in the lab, still just an idea.
-V1.32.3 - Starting the game, especially on a phone. If you'd never opened it before it downloaded the whole game for offline play while it was trying to show you the opening, so on a slow connection you were looking at LOADING for 13 seconds and then got the old opening instead of the 3D one. Now the opening comes first, then the first mission loads while you watch it, and the offline stuff waits until you're in. On the same slow connection the film starts after 7 seconds and all the ships are there when the mission starts. And updates: every new version made you download everything again, 32 MB, even if only a few lines were different. Now your phone keeps what it already has and only gets what changed, usually about 2 MB. This is the first update that does it.
-V1.32.4 - The Pause button works on phones. It never did! The invisible part of the screen where you aim was lying on top of it, so a finger never got to it, and nobody noticed because on a computer it's fine. It's a bit bigger now too. Leaving a mission doesn't say anymore that all your progress will be lost, because it isn't, and the test lab just lets you go. The lab's switches fold into one button on a phone, they were covering your health and Pause. And if your phone is saving battery it only shows 30 frames whatever the game does, and the game thought it was too slow and made itself blurry for nothing. Now it notices that and stays sharp.
-V1.32.5 - Two things for phones. In the browser on Android the game goes full screen when you start a mission and holds the phone sideways, so the address bar doesn't eat the little space there is. If you leave full screen it stays that way, and there's a switch in Settings, Screen. (An iPhone doesn't let websites do that, put the game on your home screen and it's the same.) And the screen stays on while you fly. If you played with a controller nobody was touching the phone, so it went dark after half a minute.
-V1.32.6 - If your phone has a notch or a camera hole, nothing hides under it anymore. SURGE and a piece of the stick were exactly there on an iPhone held sideways. The buttons, Pause, your health and your rank move in a bit, but your thumbs can still start right at the edge of the glass. No notch, nothing changes.
-V1.32.7 - Full screen by itself only happens on Android now. An iPad could do it too, but it puts an X on top of your health bar and leaves again every time you swipe down, so there you switch it on yourself if you want it. And if something throws you out of full screen in the middle of a fight, the game pauses.
-V1.33.0 - THE DARK SUN. Lights Out is a real mission now, and it's a first look at act 2. Finish Bone Throne and there's a black sun at the bottom of the map. Somebody put it out, and it's still there. The Snuffer is a machine with a mouth full of ribs and a long bone tail, and it only sees light. You fly alone, in the Vengeance, with a headlight (L, a button on phones, or Back on a controller, change it if you want). Three old lamps give the gate power. Stay next to one until it burns, and then get out of there, because now it knows where to eat. Go dark and it loses you, but not if you're right next to it. Throw a ball and it'd rather have that. Nothing you shoot gets through it from outside, so in the last fight you feed it a ball and shoot the ball in its throat. Six times, and it gets angrier. It puts your headlight out, and near the end it's so full that it leaks. Two new scenes, its own song. The test lab has just the last fight, as often as you like.
-V1.33.1 - The Dark Sun is flown in the Comet the first time, in the scenes too. The Vengeance has to wait for its moment in the story. After you clear it you can take any ship, like always.
-V1.34.0 - ACT 2, the first half. The map has a second page now and there are five new missions on it, with The Dark Sun in the middle. QUIET PATROL: across the border and nobody on the radio. The posts out there look around, stay in their light too long and they call everybody. Do it quietly and it's worth style. TWO FRONTS: a battle with two sides and you can only be at one, Badger has the other. Either line can fall. LAST CALL: his signal gets weaker the closer you get. SHADOW BADGER: he flies like you, he has a Crossfire of his own, and he's got his own song, it's his half of the tune. You can parry that Crossfire, you know that one. The button with the crossed ships is grey the whole act. Keep an eye on it. MADE OF TWO: the Vengeance flies for the first time and it isn't finished. If you saved people at Haven, that matters here. Also the ships are progress again, the Vengeance hits harder than the Comet and the Retribution harder than both, and the Retribution is a bit faster.
-V1.35.0 - ACT 2 IS DONE, all ten missions. THE BONE ROAD: convoys full of stolen sunlight, they run and you have to catch them. Blow one up and it takes the next one with it, park a fight next to one and see what happens. The one that gets away is gone. Then the last three are one long mission against a Sun Eater, and it's huge. THE SUN EATER: every ship the Wardens have, three anchors holding up its shield. It fires across the whole battle and it doesn't care whose ships are in the way, so stand where you want it to shoot. THE THROAT: inside it, halls that fill with sunlight and cores that open to breathe. When the heart goes, run. THE LAST ONE OUT: everybody jumps, except you. A true Dreadnaught, one you can actually hurt, alone. The test lab has a tanker, an anchor, a core and the lance to play with.
-V1.35.1 - New opening film, all of it seen from straight above now, like the game. A world at night with its cities lit, then a shadow comes over and the lights go out under it, and you get to see what it was. Then the three ships, the fight, and the Comet going along the Dreadnaught from its teeth to its tail. Same length as before, and any key or tap still skips it.
-V1.36.0 - Hits have weight now. Before this, unless you killed something huge, nothing in the game reacted to anything you did. Now a hard hit stops the picture for a moment, the ship turns white and shivers, and then it gets thrown back, turned by where you hit it, with bits of plating flying off the way the shot was going. Small ones really get pushed. Kills stop it longer the bigger the ship is, and you see it go white before it blows up. Parries stop it, perfect ones stop it more and slow time for a moment. Your guns kick your own ship back, dashes stretch it, the hook tugs both ends. When you're the one who gets hit it stops too, and the side it came from goes red. New deep thumps under the hit sounds. None of it costs time on the clock, and small hits stop asking for freezes when there are too many, so big fights keep moving. There's an Impact slider in Settings if it's too much, and the test lab has it on a switch so you can feel the difference.
-V1.36.1 - Act 2, mission 5 is told again from the start. It used to give the whole thing away in the title and throw you straight into the fight. Now you're sent to find out what happened to three patrols, and that's all anybody tells you. You get there in the dark with a headlight, and you work out who did it before you see him. No spoilers in here either. The walk is only told once: after that, and after every death, you start at the fight, and the clock only counts the fight.
-V1.36.2 - The Dreadnaught at the end of Act 2 fights with everything it has now. Its arms and skull used to fall off after a few good shots to the face, and that's where you shoot, so most people never saw the hands or the jaw. Shots don't take those off anymore until the last phase. The only way to lose it an arm is to hook the hand when it gets stuck and pull. Every phase opens with its own trick, and the words that tell you what to do aren't hidden behind Galiant's lines anymore.
-V1.37.0 - Everything looks and sounds different. The game doesn't stutter anymore: on fast screens it draws the in-between frames, and it stopped making pictures in the middle of a fight. Every scene got remade in real rooms, built in 3D: the bay, the mess, the briefing room, the lockers, the sim room, a rooftop, a town, a cockpit, and more. The people move like people now, they have hands, the camera cuts to whoever talks, and there are new scenes after the Belt, the Long Hall and Quiet Patrol. The lines tell you more about the war, why the Harvesters take suns, and what Command knew. Eleven missions have their own song now, briefings and sad scenes have their own music, and nothing plays over a scene that doesn't belong there. All the planets are new and huge, the asteroids look like asteroids, the ground in Low Sky is a real country with farms and towns, and the Long Hall and the Throat are made of real metal and real bone. The map got the same treatment. The words that pop up don't pile up on each other, and SHIELDS DOWN stays on your ship instead of on top of the dialogue. The test lab has every scene and every new song in it.
-V1.38.0 - Four missions stopped being just fight after fight. In the Belt a courier runs with your position and you have to catch it (the hook helps a lot). In Red Tide you sit next to three dead station guns until they wake up, and then they shoot for you. On the way out of the Reef a moon is falling apart and you fly through the pieces. In Low Sky three bombers go for a town and you count how many you stopped. Galiant also keeps notes now: one page for each mission you finish, with a picture, on the map. Shots, beams, blasts, engines and the dash got repainted: shots have tails that fade, beams have soft sides, your dash leaves your actual ship behind instead of grey arrows, and when you blow a plate off something big you see the furnace inside. Where something is about to land you see it properly. People wait for each other to finish talking, and nobody explains something that is already over. The line at the top tells you how many are left. The test lab lets you play the courier, the guns and the bombers.
-V1.39.0 - The climb to the Dominion finally shows you how it steals a sun: three lines of light go across the way, held by a gun on each end. Take out a gun (or hook it and rip it off) and the whole line whips away and burns whoever was close, and every line you cut makes it brighter. The deck in the Long Hall has real glass now. Shoot it and everything small gets pulled out into space until the shutter closes, and that includes you if you fly too close. Missions start at once: the rocks are made next to the game while you look at the map instead of freezing it when you press Launch, and trying again makes nothing twice. The save cards show a picture of where you were. A few things that still looked old got repainted: hit marks, rings, missiles that blow up. A recorder you find speaks right away. The test lab has the lines and the glass to play with.
-V1.40.0 - The first flight of the Vengeance has a new middle: you left without half of your ship, so the dock throws the parts after you and you catch them, by flying into them or with the hook. If one gets away they throw another one. The people in the scenes look a lot better: their arms belong to them now, light falls on cloth instead of plastic, and the soup cans, the painting of the boat and the tape on the lockers look like real things. When the Sun Eater dies it really comes apart in pieces. Every mission tells you its name when it starts. The big choice at Haven shows you what you are choosing between, the card at the end has a picture of that mission, and pausing reminds you what you were doing. The end of the map is a wall of red light that shows you the way back instead of a thin line. The test lab lets you catch things.
-V1.41.0 - Badger left a list. There is one dare on it for every mission, and it changes how you fly the ones you already know: cross the border without waking anybody up, crash five of them into something, get all six boats out, no missiles because he got the bill. They are on the map, in the pause menu and at the end of a mission, they pay three points each, and with ten of them you may paint his white streaks on your own Comet. The scenes have new camera angles: you look over people's shoulders now, you see them from behind at the window, and there is a cockpit seen from the front, with the thing he is looking at mirrored in the glass. The Account page is a pilot's record now, with every mission and rank on it. Everything that aims at you shows it the same way, a band with arrows that goes white when it is locked. The simulator looks like a simulator, the practice arenas have a sky, and a mission starts out of the jump instead of out of nowhere.
-V1.42.0 - Every ship is modelled in 3D now, all 20 of them, theirs and ours. Same drawings, same shapes, but the light is real: turn a Raptor and the sun moves over its wings, and it is the same sun that lights the asteroid next to it. The Dominion is modelled in its fifteen pieces, so you can shoot the armor off and there is a frame under it with fires burning inside, and when the ribcage goes you see the heart in its socket. The Dreadnaught got the most work: teeth, a spine, finger bones, veins that light up and go out again. They are all sharp on a big screen, and the small ones cost half of what they did. Haulers and all the friends too. In the test lab you can move the sun around, put the flat drawings back to compare, and wake the Dreadnaught up. The moon over the practice arenas was squashed, that is fixed.
-V1.42.1 - Went round every mission with the new ships and cleaned up. Flames start inside the nozzle instead of at a straight line, and the Dreadnaught burns out of all five of its engines. Its flesh is raw meat now and not glass. The chase at Haven has it ready before it shows up, so no hitch when it does. The WITH BADGER tip comes twice in a mission at most.
-V1.42.2 - The scenes were really laggy, and that was the people in them: each one got painted from scratch in 25 layers, 30 times a second, almost as big as the screen. Now they are painted smaller and less often, never two in the same frame, and the fight behind a scene is not drawn anymore. If a scene still runs slow it turns itself down.
-V1.43.0 - EVERYBODY HAS A FACE. The black shapes in the scenes are gone. Galiant, Badger, Command, the Instructor, Marigold's captain, Gran and the kid are 3D people now, PS2 style, standing in the real rooms with the light of the room on them. They look at whoever is talking, they blink, they move their mouths, and every line has a face for the one who says it and one for the one who hears it. The two on the roof are eight years old, and the people you save at Lantern really stand there. The recordings are video now, so you finally meet Tova, Rin, Milo (yes, in the jacket) and Osk. The camera goes closer because now there is something to look at. There is also a loading screen with my ships and some tips on it, but it only shows up when something is really not ready. And all of this is lighter than the black shapes were. The lab has it all: scenes, recordings, and a switch to put the shapes back.
-V1.43.1 - THE SCENES, AT THE RIGHT SIZE. Everybody walks where their feet point now, no more crab walking. The cockpit is one cockpit: from the side and from the front you see the same seat, the same sticks and the same screens, and the pilot fits in it. The ships in the hangar are real size, twelve meters of Comet over your head instead of a toy on a stand, and the hangar got bigger so they fit. People are as tall as they should be next to doors and counters, and when two of them talk they look each other in the eyes. And the empty Tempest in Long Shadow is gone. It was too easy to win in it, so now you climb that one in your own ship.
-V1.44.0 - THE SUN LOOKED BACK. Act 3 has started. Five new missions in a new system, Vesper, and most of them are under the clouds, because above the clouds they hear you coming. The Eldritch have their own ships now: Husks that get up again as long as something tells them to, Leeches that hold on to you, Weepers with acid that burns, Graspers with very long arms, Choirs you should really parry, and nests with a yolk. One planet is a war between them and the Harvesters, and one Harvester carrier has a very bad minute. One is a storm with somebody in it who paints two white lines. One is a race against a morning that is nine hundred degrees. And then there is the ninth Sun Eater, next to a red sun. I am not going to say anything about that one. You get a bigger ship. Also four new songs with a lot of guitar in them, five scenes, five pages in the notes, five things on Badger's list, and the test area is about the Eldritch.
-V1.44.1 - THE ROOT, ALONE. No more little guys in the Root fight. It is you and the big thing with the arms, and anybody who followed you there is gone when it wakes up.
-V1.44.2 - FURTHER BACK. In the sun fight the camera is a lot further away, so you see the whole thing and what is coming at you. The SuperNova is faster, because there is more room now, and its guns reach across all of it.
*/
