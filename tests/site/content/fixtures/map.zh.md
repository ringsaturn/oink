---
title: 地图
description: map 数据围栏的回归样例：地点列表、已配置站点上的交互地图、路线、单个地点与区域。
outputs: [HTML, print, markdown]
weight: 63
---

## 带路线的地点 {#route}

```map {caption="京都三日" route=true}
- name: 金阁寺
  lat: 35.0394
  lng: 135.7292
  text: 刚开门时最安静。
  image: media/content-primitives-global.png
  link: "#single"
- name: 清水寺
  lat: 34.9949
  lng: 135.785
- name: 伏见稻荷大社
  lat: 34.9671
  lng: 135.7727
  text: 千本鸟居要走两个小时。
```

## 单个地点 {#single}

```map {zoom=15 height="18rem"}
[{"name": "东京站", "lat": 35.6812, "lng": 139.7671}]
```

## 区域 {#areas}

```map {caption="关西调查范围"}
- name: 调查范围
  box: {south: 34.6, west: 135.4, north: 35.1, east: 135.9}
  text: 整个研究区域。
- name: 琵琶湖南湖
  polygon: [[35.2, 135.87], [35.1, 135.9], [34.98, 135.9], [35.05, 135.95], [35.2, 135.95]]
- name: 日界线范围
  box: {south: -10, west: 170, north: 10, east: -170}
- name: 京都站
  lat: 34.9858
  lng: 135.7588
```
