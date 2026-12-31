# Tiny Nanjing · City model review

Scope · A present-day, stylized Nanjing with memories of a 2016 visit. The project selects representative routes. Locations, heights and details are approximate. This is a sample review, not a survey, full network validation or historical reconstruction.

## P0 follow-up · Tested changes

| Local Chrome check | Initial review | Updated build |
| --- | --- | --- |
| Zhujiang Road South calls on lines 1, 25 and 34, both directions | 3 per run | 1 per run |
| Stop counts on 1 / 25 / 34 | 13 / 13 / 32 | 11 / 11 / 30 |
| Jinjiang Road pin beyond the playable edge | Directions ended off the grid's walkable surface | Ends on valid ground about 171 m short, with a notice |
| Nearby playable pin and both directions between Xinjiekou and Drum Tower | Valid endpoints | Valid endpoints |

The game keeps 中山路·珠江路南 for this cluster. [Amap](https://www.amap.com/place/BV10416341) lists the longer name and [the line 34 listing](https://findit.city/cn/china/nanjing/transport/bus/34) uses 珠江路南站. Combining these calls is a gameplay approximation. Other stops still need directional review.

Run `node tools/perf/check-directions.mjs <build-directory>` against a production build. Add `--baseline` to record the older build. The updated build passed 198 unit tests, the core transit audit and the atlas and bus chooser browser tests. Bus 34 dropped the rider at Dafangxiang with 0 m rounded error in game coordinates. The road surface and collision grid are unchanged. Check the remaining blocked stretches separately.

## Initial review

196 automated tests passed. The core transit and road audits passed. Bus road proximity measured 100% for lines 1 and 25 and 99.4% for line 34, within the test’s 18 m tolerance. This checks geometry, not stop membership or real timetables. Road sampling used 5 m intervals. No new performance claims are made.

P0 covers navigation and misleading data. P1 covers recognition and street behavior. P2 covers atmosphere. Suggested changes are recommendations only.

## P0 · Bus lines

Bus 1 and 25 intentionally cover the same corridor. Their paths have 74 and 78 points and measure 3,518 and 3,520 m. Both carry the same 13 names. Bus 34 follows an 18.37 km path whose endpoints agree with the scenic area's published guide. All three exports include 珠江路南站;赛百味. The next labels on 1 and 25 are only 34 and 66 m farther along.

Use verified directional stop lists. Proximity in tools/research/transit-prep.py can pick up unrelated stops. Confirm the candidate aliases before merging them, retain separate directions, and label the boundaries of the playable route. Check the timetable, picker and announcements together.

[Bus 1](https://appassets.mvtdev.com/map/30/l/5216/672140.pdf) · [Bus 25](https://moovitapp.com/index/zh-cn/%E5%85%AC%E5%85%B1%E4%BA%A4%E9%80%9A-line-25%E8%B7%AF-Nanjing-5216-1085255-672162-1) · [Official Bus 34 guide](https://zschina.nanjing.gov.cn/fjms/fwzn/jtxx/202303/t20230310_3859255.html)

## P0 · Roads

The core exports 3,025 street ways and 328 junctions. Of 156,235 ground-level samples, 1,330 were blocked. The 0.85% share passes the 1% test, but Jinjiang Road (锦江路, way 96673809) has a 270 m run. The audit omits bridge decks and tunnels.

Replay that stretch in both directions before editing. Check whether a grid boundary, misplaced building or other obstacle explains it. Add a longest-blocked-run check. Inspect painted crossings and physical cycle separation at busy junctions.

[Nanjing traffic management](https://www.nanjing.gov.cn/xxgkn/jytabljggk/2023njytabl/shirddbjy/202312/t20231205_4115258.html)

## P1 · Bus model

The side view reads as a white and green box. The model already includes roof equipment, rows of seats and rails. The street view gives little indication of which route is approaching. Nanjing has introduced multiple batches of electric buses.

Prioritize a legible route number and destination on the front and boarding side. Add separated door panels, wheel arches, dark window surrounds and front lighting. Verify at curb distance before refining the interior.

[Municipal fleet announcement](https://www.nanjing.gov.cn/msxx/202401/t20240119_5125839.html)

## P1 · People

Ten walking characters have animated eyes and hands. The two older figures wear matching tall black hats. The street walkers in src/world-people.js follow paths without waiting or meeting. They feel out of place beside a busy commercial interchange.

Make the hats a rare costume. Give everyday commuters varied hair, outerwear, bags and shoes. Use small groups waiting at crossings, walking together or looking at shops. Avoid adding uniform crowds across the entire map.

[Xinjiekou visitor activity](https://jsnews.jschina.com.cn/nj/a/202406/t20240614_3419672.shtml)

## P1 · Bicycles and e-bikes

The street sample shows a motorized two-wheeler. Leisure cycling is a separate system with 14 ride entries. The rider and handlebars blend into a single shape. The sampled station frontage lacks a recognizable shared-bike parking area.

Separate the rider's wrists, grips, wheels, basket and pedals in side view. Stage shared-bike racks outside the walking path and distinguish them from powered scooters. Do not infer a citywide mode share from the simulation.

[City parking guidance](https://www.nanjing.gov.cn/xxgkn/jytabljggk/2024njytabl/shirddbjy/202411/t20241114_5009330.html)

## P1 · Cars

SUV, saloon, hatchback, MPV, taxi and van are represented. The capture shows very pale glass and hard-edged, similar silhouettes. Blue and green plates already exist. Traffic is deliberately reduced and vehicles do not negotiate every crossing.

Improve windshield contrast, tire contact, mirrors and taxi identification. Check passenger crossings and turns before raising vehicle density. Treat the six body shares as art direction.

[Nanjing statistics](https://tjj.nanjing.gov.cn/bmfw/njsj/202504/t20250401_5108490.html)

## P1 · Metro and subway

The core carries selected sections of lines 1–4, with 43 station entries counting interchanges on each line. Xinjiekou is shared by 1 and 2. The glass pavilion and color band read clearly. The stairs are decorative and the rendered carriage is empty. The simulated ride compresses distance.

Keep the representative network. Verify exit numbers against the specific station before adding them. Prioritize next-stop displays, platform edge doors and riders. Line 4 opened in January 2017, so it does not belong in a literal 2016 reconstruction.

[City transport guide](https://english.nanjing.gov.cn/LINKS/ServiceGuideforForeigners/202405/P020241213555830235764.pdf) · [Line 4 opening](https://tjj.nanjing.gov.cn/tjxx/201703/t20170318_494530.html)

## P1 · Street trees

The shared vegetation file has 331,828 records, including 35,400 lamps and 9,200 lotus entries. Plane, camphor, cedar, willow, ginkgo and other types are present. Counts describe generated placements. The plane and broadleaf silhouettes remain very similar across the street.

Use high spreading forks, mottled bark and overlapping crowns along plane-lined avenues such as Zhongshan East Road. Give willow sprays finer tips and keep camphor evergreen. Check the street view in summer and late autumn. Preserve the existing shadow proxies.

[Nanjing tree plan](https://ylj.nanjing.gov.cn/bsfw/zlxz/202406/P020241119577456132681.pdf) · [Zhongshan East Road](https://jsnews.jschina.com.cn/shms/201704/t20170411_340730.shtml)

## P1 · Buildings

Xinjiekou has detailed ground-floor shops, projecting balconies and repetitive glass bays. Core footprints mix OpenStreetMap and CMAB, with inferred heights and invented shops. Repeated balcony treatments blur the distinction between offices and housing.

Separate retail podiums and reflective office towers from residential balconies. Use courtyard walls and garden setbacks in the Yihe Road area. Keep fictitious storefronts clearly separate from named landmarks.

[Xinjiekou façades](https://zgjssw.jschina.com.cn/shixianchuanzhen/nanjing/202401/t20240115_8191185.shtml) · [Yihe Road](https://glnh.jszwfw.gov.cn/art/2018/6/13/art_156920_3301.html)

## P1 · Rivers

The existing Yangtze views communicate the open horizon, bridge and shipping. The beacon and ships are artistic. The sampled views do not establish accuracy of the Qinhuai banks or hydrology.

Check two distinct scenes. The Yangtze needs wide shipping lanes, working banks and distant haze. The inner Qinhuai needs tight bridge spans, waterfront buildings, excursion craft and localized lantern reflections. Do not apply one water treatment across both.

[City waterfront history](https://www.nanjing.gov.cn/zt/ymsn/202306/t20230625_3944297.html) · [Inner Qinhuai](https://www.njqh.gov.cn/ywdt/tpxw/202608/t20260831_5902303.html)

## P1 · Landmarks

The Sun Yat-sen Mausoleum reference specifies 392 steps and 10 platforms across the approach. blender/build_zhongshan.py specifies 20, 28 and nine flights of 38, totaling 390 on those sections. Its great-stair comment says 339 while the loop produces 342. This is a source discrepancy, not a count of the final mesh.

Check where each flight begins and ends, including thresholds, before changing geometry. Compare the blue roofs and white stone from the approach. Recheck Jiming Temple, Zifeng Tower and the Yangtze bridge separately from matched viewpoints.

[Mausoleum authority](https://zschina.nanjing.gov.cn/fjms/jqjd/zsljq/)

## P2 · Weather

Clear, summer rain and winter snow were rendered at the same intersection. The sky and ground change, but street activity has little visible response. The controls offer selectable moods. The game does not establish the frequency of each condition.

Make early-summer rain recognizable through wet curb edges, subdued distance and umbrellas. Use heat haze and shaded gathering spots in summer. Reserve persistent snow cover for an explicit winter scene. Test day and dusk separately.

[City climate](https://tb.nanjing.gov.cn/njjj/dlgm/202108/t20210826_3112826.html) · [Monsoon seasons](https://chn-qc.samr.gov.cn/2025nj/en/Services/tqxx/index.html)

## Method

Reviewed the core scene exports, runtime code, design/SHAPE-AUDIT.md and research/transit/FACTS.md. Checked the local laterturn build in Chrome at Xinjiekou with the game clock and step controls. Used earlier project captures for the figure, architecture, metro, river, bridge and landmark comparisons. The roof and stair check is based on source and an existing look-development image. No new field measurements.
