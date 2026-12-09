---
title: Maps
description: Regression fixtures for the map data fence — the place list, an interactive map on a configured site, a route, a single place, and areas.
outputs: [HTML, print, markdown]
weight: 63
---

## Places with a route {#route}

```map {caption="Kyoto in three days" route=true}
- name: Kinkaku-ji
  lat: 35.0394
  lng: 135.7292
  text: Quietest right after opening.
  image: media/content-primitives-global.png
  link: "#single"
- name: Kiyomizu-dera
  lat: 34.9949
  lng: 135.785
- name: Fushimi Inari
  lat: 34.9671
  lng: 135.7727
  text: The gates climb for two hours.
```

## A single place {#single}

```map {zoom=15 height="18rem"}
[{"name": "Tokyo Station", "lat": 35.6812, "lng": 139.7671}]
```

## Areas {#areas}

```map {caption="Kansai survey areas"}
- name: Survey box
  box: {south: 34.6, west: 135.4, north: 35.1, east: 135.9}
  text: The whole study region.
- name: Lake Biwa south basin
  polygon: [[35.2, 135.87], [35.1, 135.9], [34.98, 135.9], [35.05, 135.95], [35.2, 135.95]]
- name: Dateline box
  box: {south: -10, west: 170, north: 10, east: -170}
- name: Kyoto Station
  lat: 34.9858
  lng: 135.7588
```
