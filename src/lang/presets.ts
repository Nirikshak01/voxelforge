import { PresetDefinition } from '../types';

export const PRESETS: PresetDefinition[] = [
  {
    id: 'neo-kyoto-shrine',
    name: 'Neo-Kyoto Shrine',
    tagline: 'Lacquer Torii gate, glowing paper lanterns, glass koi pond & sakura tree',
    code: `Scene("Neo-Kyoto Shrine", "twilight", true)
Palette(stone, "#5A606B", stone)
Palette(slate, "#3B404A", stone)
Palette(moss, "#4A7C59", matte)
Palette(water, "#38BDF8", glass)
Palette(koi, "#FF6B35", emissive)
Palette(lacquer, "#D92626", wood)
Palette(bark, "#4A3222", wood)
Palette(roof, "#1E222B", metal)
Palette(gold, "#EAB308", metal)
Palette(lantern, "#FFB84D", emissive)
Palette(sakura, "#F9A8D4", matte)
Palette(blossom, "#FCE7F3", matte)
Palette(shoji, "#FFF3C4", emissive)

# Tiered Stone Courtyard & Koi Pond Basin
Box(-10, 0, -10, 10, 0, 10, slate)
Box(-9, 1, -9, 9, 1, 9, stone)
Box(-8, 1, 2, 8, 1, 8, water)
Box(-9, 1, 2, -9, 1, 8, moss)
Box(9, 1, 2, 9, 1, 8, moss)
Voxel(-4, 1, 5, koi)
Voxel(-3, 1, 5, koi)
Voxel(3, 1, 6, koi)
Voxel(4, 1, 7, koi)

# Stepping Stones & Raised Shrine Deck
Box(-2, 1, 2, 2, 1, 8, stone)
Box(-2, 2, -9, 2, 2, 1, stone)
Box(-7, 2, -9, 7, 2, -2, slate)
Box(-6, 3, -8, 6, 3, -3, bark)

# Lacquered Torii Gate
Mirror(x)
Cylinder(4, 2, 1, 0.9, 11, lacquer)
Box(3, 2, 0, 5, 3, 2, slate)
Box(3, 12, 0, 5, 12, 2, gold)
Mirror(none)
Box(-6, 10, 1, 6, 10, 1, lacquer)
Box(-8, 13, 0, 8, 13, 2, lacquer)
Box(-9, 14, 0, 9, 14, 2, roof)
Voxel(-9, 15, 1, roof)
Voxel(9, 15, 1, roof)
Box(-1, 11, 1, 1, 12, 1, gold)

# Stone Toro Lanterns
Mirror(x)
Box(6, 2, 5, 7, 2, 6, stone)
Box(6, 3, 5, 6, 5, 5, stone)
Box(6, 6, 5, 6, 7, 5, lantern)
Box(5, 8, 4, 7, 8, 6, slate)
Voxel(6, 9, 5, gold)
Mirror(none)

# Sanctuary Pavilion Behind Gate
Box(-4, 4, -8, 4, 9, -4, bark, hollow)
Box(-2, 5, -4, 2, 8, -4, shoji)
Box(-5, 9, -9, 5, 9, -3, roof)
Box(-4, 10, -8, 4, 10, -4, roof)
Box(-2, 11, -7, 2, 11, -5, roof)
Box(-2, 12, -6, 2, 12, -6, gold)

# Gnarled Cherry Blossom Tree
Line(-7, 2, -1, -7, 7, -1, bark)
Line(-7, 7, -1, -9, 10, 0, bark)
Line(-7, 7, -1, -5, 10, -2, bark)
Line(-7, 6, -1, -8, 9, -4, bark)
Sphere(-8, 11, 0, 2.7, sakura)
Sphere(-5, 11, -2, 2.5, blossom)
Sphere(-8, 10, -4, 2.3, sakura)
Sphere(-7, 13, -1, 2.2, blossom)
Voxel(-6, 2, 3, sakura)
Voxel(-4, 2, 4, blossom)
Voxel(-7, 2, 6, sakura)`,
  },
  {
    id: 'aegis-09-mecha',
    name: 'Aegis-09 Mecha',
    tagline: 'Symmetric titanium bipedal mech with cyan reactor core & shoulder thrusters',
    code: `Scene("Aegis-09 Mecha", "hangar", true)
Palette(white, "#ECEEF2", matte)
Palette(slate, "#2E3440", metal)
Palette(titanium, "#8B95A5", metal)
Palette(crimson, "#E63946", matte)
Palette(gold, "#F59E0B", metal)
Palette(cyan, "#00F0FF", emissive)
Palette(thruster, "#FF6B00", emissive)
Palette(visor, "#67E8F9", glass)

# Armored Hangar Platform
Box(-8, 0, -6, 8, 0, 6, slate)
Box(-6, 0, -5, 6, 0, 5, titanium)
Box(-4, 0, 5, 4, 0, 5, gold)

# Symmetric Bipedal Mech Chassis
Mirror(x)

# Heavy Mecha Feet & Ankle Actuators
Box(2, 1, -2, 5, 2, 3, slate)
Box(2, 1, 3, 5, 1, 4, crimson)
Box(3, 3, -1, 4, 4, 1, titanium)

# Armored Lower Legs & Knee Guards
Box(2, 4, -2, 5, 9, 2, white)
Box(3, 8, 2, 4, 10, 3, crimson)
Box(3, 5, -3, 4, 7, -3, slate)
Voxel(3, 6, -3, thruster)

# Upper Thighs & Hip Pistons
Box(2, 10, -1, 4, 13, 1, titanium)
Box(3, 11, -2, 5, 13, 2, white)
Box(1, 13, -1, 2, 14, 1, slate)

# Waist, Torso Armor & Shoulder Pauldrons
Box(0, 14, -2, 3, 15, 2, slate)
Box(0, 16, -3, 4, 21, 3, white)
Box(1, 17, 3, 3, 20, 3, crimson)
Box(5, 19, -3, 8, 22, 3, white)
Box(5, 22, -2, 8, 23, 2, crimson)
Box(6, 20, -4, 7, 21, -4, titanium)
Voxel(6, 20, -4, thruster)
Voxel(7, 20, -4, thruster)

# Articulated Arms
Box(6, 15, -1, 7, 18, 1, titanium)
Box(6, 11, -1, 8, 14, 2, white)
Box(6, 10, 0, 7, 10, 1, slate)

# Wing-Pack Thruster Boosters
Box(2, 17, -5, 4, 22, -4, slate)
Line(3, 21, -5, 7, 25, -7, titanium)
Line(3, 20, -5, 7, 24, -7, white)
Voxel(3, 16, -5, thruster)
Voxel(2, 16, -5, thruster)

# Head Crest & V-Fin
Box(0, 22, -2, 2, 25, 2, white)
Line(1, 25, 2, 4, 27, 2, gold)
Mirror(none)

# Arc Reactor Chest Core & Glass Lens
Box(-1, 18, 3, 1, 19, 3, cyan)
Box(-1, 18, 4, 1, 19, 4, visor)
Voxel(0, 22, 2, slate)
Box(-2, 23, 2, 2, 23, 2, cyan)
Box(-2, 24, 2, 2, 24, 2, visor)
Voxel(0, 25, 2, crimson)

# Asymmetric Rail Cannon (Right Arm) & Energy Shield (Left Arm)
Box(6, 11, 2, 8, 13, 8, slate)
Box(7, 12, 8, 7, 12, 11, titanium)
Line(7, 13, 3, 7, 13, 10, cyan)
Box(-9, 9, -2, -9, 17, 3, visor)
Box(-9, 10, -1, -9, 16, 2, cyan)
Box(-9, 12, 0, -9, 14, 1, titanium)`,
  },
  {
    id: 'floating-bonsai-citadel',
    name: 'Floating Bonsai Citadel',
    tagline: 'Layered stone sky-island, gnarled bonsai, miniature pagoda & cascading glass waterfall',
    code: `Scene("Floating Bonsai Citadel", "zen", true)
Palette(basalt, "#373D48", stone)
Palette(rock, "#626B78", stone)
Palette(moss, "#3D7A52", matte)
Palette(grass, "#5E9E64", matte)
Palette(trunk, "#593A28", wood)
Palette(timber, "#8C4A2F", wood)
Palette(leafDark, "#1F6F50", matte)
Palette(leafBright, "#34D399", matte)
Palette(water, "#38BDF8", glass)
Palette(foam, "#BAE6FD", emissive)
Palette(roof, "#232B38", metal)
Palette(gold, "#FBBF24", metal)
Palette(lamp, "#FDE047", emissive)

# Mist Pool Beneath Floating Island
Cylinder(0, 0, 0, 6, 1, water)
Voxel(3, 1, 4, foam)
Voxel(4, 1, 5, foam)
Voxel(2, 1, 5, foam)

# Tapered Inverted Stone Sky-Island
Cylinder(0, 7, 0, 2.2, 2, basalt)
Cylinder(0, 9, 0, 4.2, 2, basalt)
Cylinder(0, 11, 0, 6.4, 2, rock)
Cylinder(0, 13, 0, 8.2, 2, rock)
Cylinder(0, 15, 0, 8.5, 1, moss)
Cylinder(-1, 16, -1, 6.2, 1, grass)
Box(-2, 6, -1, 1, 8, 1, basalt)
Voxel(0, 5, 0, basalt)

# Mountain Spring & Cascading Glass Waterfall
Box(1, 15, 1, 5, 15, 6, water)
Box(2, 16, 0, 4, 16, 3, water)
Box(2, 1, 5, 4, 15, 6, water)
Box(3, 1, 6, 3, 14, 7, water)
Voxel(2, 15, 6, foam)
Voxel(3, 15, 6, foam)
Voxel(4, 15, 6, foam)
Voxel(3, 1, 6, foam)
Voxel(3, 2, 6, foam)

# Miniature Pagoda Sanctuary
Box(-6, 16, -6, -1, 20, -1, timber, hollow)
Box(-5, 17, -1, -2, 19, -1, lamp)
Box(-7, 20, -7, 0, 20, 0, roof)
Box(-6, 21, -6, -1, 21, -1, roof)
Box(-5, 22, -5, -2, 24, -2, timber, hollow)
Box(-4, 23, -2, -3, 23, -2, lamp)
Box(-6, 24, -6, -1, 24, -1, roof)
Box(-5, 25, -5, -2, 25, -2, roof)
Cylinder(-3.5, 26, -3.5, 0.6, 3, gold)

# Gnarled Sculptural Bonsai Tree
Line(2, 16, -4, 3, 20, -3, trunk)
Line(3, 20, -3, 6, 22, -1, trunk)
Line(3, 20, -3, 1, 23, -5, trunk)
Line(4, 19, -3, 7, 20, -4, trunk)
Line(2, 16, -3, 1, 18, -2, trunk)

# Tiered Emerald Bonsai Canopies
Sphere(6, 23, -1, 2.7, leafDark)
Sphere(7, 24, 0, 2.0, leafBright)
Sphere(1, 25, -5, 2.5, leafDark)
Sphere(0, 26, -5, 1.9, leafBright)
Sphere(7, 21, -4, 2.1, leafDark)
Sphere(8, 22, -4, 1.5, leafBright)`,
  },
  {
    id: 'orbital-starfighter',
    name: 'Orbital Starfighter',
    tagline: 'Obsidian & titanium delta spacecraft with glass cockpit & blazing twin engines',
    code: `Scene("Orbital Starfighter", "hangar", true)
Palette(obsidian, "#1C1F26", matte)
Palette(titanium, "#94A3B8", metal)
Palette(darkMetal, "#334155", metal)
Palette(stripe, "#EF4444", matte)
Palette(canopy, "#38BDF8", glass)
Palette(hud, "#22D3EE", emissive)
Palette(engine, "#FF5E00", emissive)
Palette(core, "#FDE047", emissive)
Palette(deck, "#252932", stone)

# Landing Struts Resting on Floor (y = 0)
Mirror(x)
Box(4, 0, -4, 4, 2, -2, darkMetal)
Box(3, 0, -4, 5, 0, -2, titanium)
Mirror(none)
Box(0, 0, 6, 0, 2, 7, darkMetal)
Box(-1, 0, 6, 1, 0, 8, titanium)

# Symmetric Starfighter Airframe
Mirror(x)

# Main Fuselage Spine & Nose Cone
Box(0, 3, -8, 2, 5, 6, obsidian)
Box(0, 3, 6, 1, 4, 10, obsidian)
Box(0, 3, 10, 0, 3, 13, titanium)
Box(2, 4, -7, 3, 5, 2, titanium)

# Swept Delta Wings & Leading Edge Strakes
Box(3, 3, -8, 7, 4, -1, obsidian)
Box(7, 3, -9, 11, 3, -4, obsidian)
Box(11, 3, -10, 13, 3, -6, titanium)
Line(2, 4, 5, 12, 3, -6, titanium)
Line(3, 4, 2, 11, 4, -6, stripe)

# Wingtip Vertical Stabilizers & Laser Cannons
Box(12, 3, -10, 12, 7, -7, obsidian)
Box(12, 6, -9, 12, 7, -8, stripe)
Line(13, 3, -6, 13, 3, 2, darkMetal)
Voxel(13, 3, 3, hud)
Line(7, 3, -1, 7, 3, 5, darkMetal)

# Twin Rear Afterburner Engine Pods
Box(3, 2, -10, 5, 5, -5, darkMetal)
Box(3, 3, -11, 5, 4, -11, titanium)
Box(4, 3, -11, 4, 4, -11, engine)
Voxel(4, 3, -12, core)
Voxel(4, 4, -12, engine)

# Rear Dorsal Fin
Line(2, 5, -3, 2, 8, -9, obsidian)
Line(2, 6, -4, 2, 8, -9, stripe)
Mirror(none)

# Cockpit Tub, Emissive HUD & Bubble Glass Canopy
Box(-1, 5, -1, 1, 5, 4, darkMetal)
Voxel(0, 5, 3, hud)
Voxel(0, 6, 2, hud)
Box(-1, 6, -2, 1, 7, 3, canopy)
Box(0, 6, 4, 0, 6, 5, canopy)
Box(-1, 7, -1, 1, 7, 2, canopy)
Box(0, 6, -6, 0, 6, -3, titanium)`,
  },
];
