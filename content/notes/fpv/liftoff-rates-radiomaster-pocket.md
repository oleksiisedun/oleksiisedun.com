---
lang: en
title: Liftoff rates for the RadioMaster Pocket
date: 2026-12-18
tags: [fpv, liftoff, radiomaster-pocket, rates]
description: "Rates, expo and camera angle for calm close-to-obstacles flying in Liftoff on the RadioMaster Pocket, and why they work."
icon: 🎛️
threads: false
---

Until I tuned these rates by trial and error for the RadioMaster Pocket, flying was hard: the drone reacted too sharply to small stick movements. Below are the settings for proximity and cinematic flying. They work well in both Liftoff and Liftoff: Micro Drones.

## Liftoff

| Parameter | Value |
| --- | --- |
| Center Sensitivity | 80 |
| Max Rate Roll/Pitch | 300 |
| Max Rate Yaw | 250 |
| Expo Roll/Pitch | 0.25 |
| Expo Yaw | 0.20 |
| Camera angle | 8° |

## Liftoff: Micro Drones

The same rates and camera angle, plus Throttle Expo:

| Parameter | Value |
| --- | --- |
| Throttle Expo | 0.40 |

Throttle Expo softens the response near center and at low throttle without reducing the maximum throttle travel. Micro drones are twitchier at low throttle than full-size ones, so this gives finer control over altitude and hovering.

## Why these values work

- **Center Sensitivity 80°/s** is well below the Max Rate. Small stick deflections near center produce slow, fine rotation, so micro-adjustments (threading gaps, holding a line past an obstacle) are predictable instead of twitchy.
- **Max Rate 300°/s (Roll/Pitch)** is enough for quick recoveries, but far below racing rates (600–1000°/s and more). Full-stick inputs don't snap the aircraft around, which matters when flying close to obstacles.
- **Max Rate 250°/s (Yaw)** is lower because yaw in this kind of flying is mostly for framing and orientation, not aggressive maneuvers. A lower ceiling reduces the risk of over-rotating during tight corrections.
- **Expo Roll/Pitch 0.25** flattens the curve around center (reinforcing Center Sensitivity) while still reaching the full Max Rate near the stick limits.
- **Expo Yaw 0.20** is slightly lower so yaw stays a bit more direct: its Max Rate is already lower, so the center needs less taming.
- **Camera angle 8°** is a nearly flat mount, suited to hovering and slow, deliberate flying. Steeper angles (20°+) trade precision and visibility for forward speed, which isn't the goal here.

## Summary

A low Center Sensitivity combined with moderate Max Rates and moderate expo gives a curve that is calm and near-linear around center, where most proximity flying happens, while still reaching capable rates at full deflection for recoveries. Precision by default, speed on demand.
