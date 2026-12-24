const paths = {
  menu: "M4 6h16M4 12h16M4 18h16",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5",
  basket: "M3 9h18l-2 11H5L3 9ZM8 9l3-6M16 9l-3-6",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4v-9Z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  close: "M6 6l12 12M18 6L6 18",
  filter: "M4 7h16M7 12h10M10 17h4",
  next: "M9 5l7 7-7 7",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  zoom: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5M11 8v6M8 11h6",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600Z",
  heart: "M12 20.500 4.500 13a5 5 0 0 1 7-7.100l.5.500.500-.500a5 5 0 0 1 7 7.100L12 20.500Z",
  compare: "M8 4 4 8l4 4M4 8h13M16 12l4 4-4 4M20 16H7",
  person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c0-4 3.500-6 8-6s8 2 8 6",
  place: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11ZM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z",
} as const
/** Always beside words or inside something with a label, so readers skip it. */
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>
}
