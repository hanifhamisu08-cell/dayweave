const paths = {
  // In the bottom bar, "a" parts fill in and "b" parts turn dark when the item is chosen.
  home: '<path class="a" d="M4 11l8-7 8 7v7.5a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500z"/><path class="b" d="M9.500 20v-5h5v5"/>',
  week: '<rect class="a" x="4" y="5" width="16" height="15" rx="3.500"/><path class="b" d="M4 10.500h16"/><path d="M8.500 3v4M15.500 3v4"/>',
  list: '<rect class="a" x="4" y="4" width="16" height="16" rx="5"/><path class="b" d="M8.300 12.300l2.600 2.600 5-5.600"/>',
  gear: '<path class="a" d="M10.900 3.600a2.200 2.200 0 0 1 2.200 0l5.300 3a2.200 2.200 0 0 1 1.100 1.900v7a2.200 2.200 0 0 1-1.100 1.900l-5.300 3a2.200 2.200 0 0 1-2.200 0l-5.300-3a2.200 2.200 0 0 1-1.100-1.900v-7a2.200 2.200 0 0 1 1.100-1.900z"/><circle class="b" cx="12" cy="12" r="3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.600 2.250c-.750.400-1.100.900-1.100 1.750M12 16.500v.010"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  user: '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20a7.500 7.500 0 0 1 15 0"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 19.800a2.300 2.300 0 0 0 4 0"/>',
  edit: '<path d="M5 19l.800-3.800L15.600 5.400a1.900 1.900 0 0 1 2.700 0l.300.300a1.900 1.900 0 0 1 0 2.700L8.800 18.200z"/>',
  out: '<path d="M10 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3M14 8l4 4-4 4M18 12h-8"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
  move: '<path d="M4 11V7a2 2 0 0 1 2-2h3.500l2 2.500H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-5M3 16h6M6.500 13L9.500 16l-3 3"/>',
  star: '<path d="M12 4l2.300 5 5.200.600-3.900 3.600 1.100 5.300L12 15.900l-4.700 2.600 1.100-5.300L4.500 9.600 9.700 9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>',
  check: '<path d="M6 12.500l4 4 8-9"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  repeat: '<path d="M19 10a7.500 7.500 0 0 0-13-2.500M5 14a7.500 7.500 0 0 0 13 2.500M5.500 3.500v4h4M18.500 20.500v-4h-4"/>',
  note: '<path d="M4 7h16M4 12h16M4 17h10"/>',
};
export const icon = name =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
