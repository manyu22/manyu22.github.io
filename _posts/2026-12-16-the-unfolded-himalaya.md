---
comments: true
categories: [Blog]
tags: [himalaya, maps, satellite data, water, interactive]
title: "The Unfolded Himalaya"
emoticon: mountain_snow
icon: /images/icons/himalaya.jpg
hero: /images/blog_images/unfolded-himalaya.jpg
hero_alt: "A 3D view of the Hindu Kush Himalaya built from satellite elevation data and NASA imagery, from the Hindu Kush in the west past Everest to Namcha Barwa and the hills of Myanmar, with rivers flowing south across the plains of India."
hero_caption: "The explorer’s view of the Hindu Kush Himalaya: Copernicus elevation data and NASA Blue Marble imagery."
image: /images/blog_images/unfolded-himalaya-og.jpg
label: Interactive
featured: true
thumb: /images/blog_images/unfolded-himalaya-thumb.jpg
cta: Open the explorer
kicker: "Interactive · 3D explorer"
description: "If you could iron the Hindu Kush Himalaya flat, how much ground would it cover?"
summary: "I measured every slope of the Hindu Kush Himalaya from satellite data. Ironed flat, its folds hide more ground than all of Italy."
---
I have always been fascinated by the Himalaya. Every map I have seen shows it as a band of brown and white, a few hundred kilometres wide. But a map only shows the shadow a mountain casts. The slopes, the ridges, the walls of the gorges: all of that is real ground, folded up into the sky.

So I asked a simple question. **If you could iron the mountains flat, how much land would they cover?**

<div class="launch">
  <div class="launch-inner">
    <div class="launch-art" aria-hidden="true"><img src="/images/icons/himalaya.jpg" alt="" width="112" height="112"></div>
    <div>
      <h2>Explore it in 3D</h2>
      <p>Turn the real terrain, click any peak or valley, and watch the mountains iron out.</p>
      <div class="launch-btns">
        <a class="btn primary" href="/himalaya/">Open the explorer</a>
      </div>
    </div>
  </div>
</div>

## The answer

I took ICIMOD's official boundary of the **Hindu Kush Himalaya**, the 3,500 km sweep of mountains from Afghanistan to Myanmar, and measured every 30-metre patch of it using the European Space Agency's Copernicus satellite elevation data. That is about five billion measurements.

- **On the map:** 4,195,215 km², which ICIMOD rounds to 4.2 million. That is about 14 Italys side by side.
- **Ironed flat:** 4,570,602 km².
- **Hidden in the folds:** 375,388 km², or 8.9% more ground: about **1.2 more Italys**, roughly the size of Uttar Pradesh, Uttarakhand and Bihar combined.

## What surprised me

**Height is not what folds the land; steepness is.** The Changtang in northern Tibet averages over 5,300 metres, yet ironing it flat adds about 1%. Around Namcha Barwa, where the Yarlung Tsangpo carves its canyon, the land hides about 31% more ground than the map shows. About 40% of the region is gentler than 10° and hides almost nothing; slopes steeper than 30° hold two-thirds of all the hidden ground.

**Even Nepal grows by only a sixth.** From the Terai through the Shivaliks to Everest, Nepal is one of the most folded countries on Earth, and ironing it adds about 15%. A slope simply adds less area than it looks: a 30° hillside is only 15% bigger than its shadow.

**A finer ruler finds more mountain.** Measured at 90 metres, the folds hide 290,326 km²; at 30 metres, 375,388 km². Around K2 alone the hidden ground grows from 23.5% to 28%. It is the coastline puzzle, where a coastline gets longer the closer you measure, so even the 30-metre number is a careful lower bound.

**These mountains are a water tower.** Adding up every river where it finally leaves the mountains, about 61,000 cubic metres of water flow out every second, roughly 24 Olympic swimming pools. That water, from snow, ice and monsoon rain, supports close to 2 billion people across 16 countries.

## How I measured it

For each 30 m pixel, the map area is its footprint on an equal-area Earth. The true area tilts that footprint by the local slope, multiplying it by √(1 + slope²). Add up every pixel inside the boundary and you have both numbers. I checked the method on perfectly tilted test surfaces, where it gives the exact textbook answer, and against a second, independent method. All the code and steps are recorded, and every figure in the explorer comes from that calculation or from the sources below.

A few honest caveats. The satellite data measures the top of the surface, including treetops. River flows are modelled long-term averages, not gauge readings. And comparisons with countries are rounded.

## Sources

- Copernicus DEM GLO-90 and GLO-30 (ESA; © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018)
- ICIMOD (2008), [Outline Boundary of Hindu Kush Himalayan (HKH) Region](https://doi.org/10.26066/RDS.3924), CC BY 4.0
- NASA Earth Observatory, Blue Marble Next Generation
- Lehner & Grill (2013), HydroRIVERS, WWF HydroSHEDS
- CEPF, [Himalaya biodiversity hotspot](https://www.cepf.net/our-work/biodiversity-hotspots/Himalaya)
- ICIMOD (2023), [Water, Ice, Society, and Ecosystems in the Hindu Kush Himalaya](https://lib.icimod.org/record/36322)
- Farinotti et al. (2019), *A consensus estimate for the ice thickness distribution of all glaciers on Earth*, Nature Geoscience
- Natural Earth (outline of Italy)
