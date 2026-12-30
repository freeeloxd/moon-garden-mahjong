// Home scoring. One honor set counts once, including a pung extended to a kong.
// Only the server awards points. Clients also use this for private previews.
export const isHonor = tile => Number.isInteger(tile) && tile >= 27 && tile < 34

export function honorSets({hand,melds}) {
  const groups=[]
  for(const m of melds) {
    if(isHonor(m.tiles[0]) && (m.kind==='pon'||m.kind==='kan')) {
      groups.push({tile:m.tiles[0],kind:m.kind})
    }
  }
  const copies=Array(7).fill(0)
  for(const t of hand) if(isHonor(t) && ++copies[t-27]===3) {
    groups.push({tile:t,kind:'pon'})
  }
  return groups
}
export const pointsFor = groups => 2 ** groups.length
