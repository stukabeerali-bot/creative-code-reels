export const SIGNPOST_HUB = { x: 0, z: 14 }

export const GARDEN_DISTRICTS = [
  {
    key: 'redRose',
    title: 'Red Rose Garden',
    signTitle: 'RED ROSE GARDEN',
    x: -23, z: 20, width: 18, depth: 20,
    direction: 'left', color: '#963847', text: '#fff8f3',
  },
  {
    key: 'blackRose',
    title: 'Black Rose Garden',
    signTitle: 'BLACK ROSE GARDEN',
    x: 23, z: -5, width: 18, depth: 20,
    direction: 'right', color: '#39303d', text: '#fff8f3',
  },
  {
    key: 'pinkRose',
    title: 'Pink Rose Garden',
    signTitle: 'PINK ROSE GARDEN',
    x: -23, z: -25, width: 18, depth: 20,
    direction: 'left', color: '#b95778', text: '#fff8f7',
  },
  {
    key: 'whiteTulip',
    title: 'White Tulip Garden',
    signTitle: 'WHITE TULIP GARDEN',
    x: 23, z: -55, width: 18, depth: 20,
    direction: 'right', color: '#e9dfcf', text: '#4a3740',
  },
  {
    key: 'pinkTulip',
    title: 'Pink Tulip Garden',
    signTitle: 'PINK TULIP GARDEN',
    x: -23, z: -82, width: 18, depth: 20,
    direction: 'left', color: '#bd7294', text: '#fff8fa',
  },
]

export function districtDistance(district) {
  return Math.round(Math.hypot(district.x - SIGNPOST_HUB.x, district.z - SIGNPOST_HUB.z))
}
