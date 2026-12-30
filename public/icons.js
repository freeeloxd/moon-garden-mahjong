const paths={
  grid:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  undo:'<path d="m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-2"/>',
  book:'<path d="M12 6q-4-3-10-1v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14"/>',
  sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zm5 5 6 6m0-6-6 6"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  reduce:'<path d="M4 8h4V4m8 0v4h4M8 20v-4H4m12 4v-4h4"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  enter:'<path d="M14 4h5q2 0 2 2v12q0 2-2 2h-5M2 12h13m-5-5 5 5-5 5"/>',
  exit:'<path d="M10 4H5Q3 4 3 6v12q0 2 2 2h5m-1-8h13m-5-5 5 5-5 5"/>',
  group:'<circle cx="9" cy="7" r="3.5"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1m0-16q5 3.5 0 7m2 3q4 1 4 6"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4 21q0-7 8-7t8 7"/>',
  bot:'<rect x="3.5" y="7" width="17" height="13" rx="4"/><path d="M12 7V3H9M9 12v2m6-2v2M1 12v3m22-3v3"/>',
  bars:'<path stroke-width="2.6" d="M4 20v-3m5 3v-8m5 8V7"/><path opacity=".36" stroke-width="2.6" d="M19 20V3"/>',
  cap:'<path d="m1 9 11-5 11 5-11 5zM5 11v6q7 5 14 0v-6m3-1v6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5q0-2-3-2H6Q3 3 3 6v7q0 3 2 3"/>',
  link:'<path d="M10 13.5a5 5 0 0 0 7.3 0l3-3a5 5 0 0 0-7.1-7.1l-1.6 1.7M14 10.5a5 5 0 0 0-7.3 0l-3 3a5 5 0 0 0 7.1 7.1l1.6-1.7"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>',
  lotus:'<path d="M24 28Q10 19 24 3q14 16 0 25Zm0 0Q8 28 6 10l10 4m8 14q16 0 18-18l-10 4M9 21l-8-1q6 12 23 8 17 4 23-8l-8 1"/><path d="M24 24q-5-6 0-13 5 7 0 13Z" stroke="none" fill="currentColor"/>'
}
export function icon(name){
  return '<svg aria-hidden="true" class="icon '+name+'" viewBox="0 0 '+(name==='lotus'?'48 34':'24 24')+'" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'
}
