  // Landmarks rebuilt in Blender (true metres, free walking) replace their atlas walk. Each is
  // fetched on first visit and kept; the atlas pin and its stamps stay as they are.
  // Pin id -> the Blender world it opens and where it lands. Neighbouring pins share a world.
export const WORLDS={zhongshan:{world:'zhongshan',spawn:'axis'},
    jiming:{world:'north',spawn:'jiming',weather:'morning'},xuanwu:{world:'north',spawn:'xuanwu',weather:'morning'},
    // The old south city is best at dusk, when the lanterns and windows glow.
    qinhuai:{world:'oldsouth',spawn:'qinhuai',weather:'sunset'},zhonghua:{world:'oldsouth',spawn:'zhonghua',weather:'sunset'},
    mendong:{world:'oldsouth',spawn:'mendong',weather:'sunset'},
    palace:{world:'palace',spawn:'palace',weather:'morning'},
    // The bridge at dusk: the magnolia lamps lit, the city's towers glowing downriver.
    bridge:{world:'bridge',spawn:'bridge',weather:'sunset'},
    niushou:{world:'niushou',spawn:'niushou',weather:'morning'},
    // Qixia is an autumn world: red maples in low gold light.
    qixia:{world:'qixia',spawn:'qixia',weather:'sunset'},
    // Tiny Nanjing, the continuous city from Xinjiekou to the Yangtze (pilot): in at Gulou below Zifeng.
    zifeng:{world:'core',spawn:'gulou',weather:'sunset'},
    // Mufu Mountain merged into Tiny Nanjing at its real place, in at the hike's start. The menu's
    // "Detailed Mufu walk" keeps the original morning walk with its photographs.
    mufu:{world:'core',spawn:'mufu',weather:'morning'},
    // Places the city or Zhongshan world already holds, landed at points of their own (x, z in the world's
    // frame): Yuejiang Tower from the open hillside east of it, Mochou Lake's willowed shore, Purple
    // Mountain's Toutuo Ridge from above its cable-car station (blender/core_landmarks.py), Ming Xiaoling. The Nanjing Eye and the Third Yangtze Bridge
    // lie beyond every world and stay views from the air.
    yuejiang:{world:'core',spawn:{at:[-3880,-6009],look:[-4008,-6009]},weather:'morning'},
    mochou:{world:'core',spawn:{at:[-2578,134],look:[-2500,400]},weather:'morning'},
    zijin:{world:'core',spawn:{at:[5048,-3376],look:[5038,-3410]},weather:'morning'},
    xiaoling:{world:'zhongshan',spawn:'xiaoling',weather:'morning'}};
