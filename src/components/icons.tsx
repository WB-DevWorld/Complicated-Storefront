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
  delivery: "M2 6h12v11H2zM14 10h4l4 4v3h-8M7 15.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM17.500 15.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
  payment: "M3 5h18v14H3zM3 10h18M7 15h4",
  returns: "M9 5L4 10l5 5M4 10h10a6 5 0 0 1 0 10h-3",
  quality: "M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6l8-3ZM8.500 12l2.500 2.500 4.500-5",
  help: "M6 3h3l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z",
  whatsapp: "M12 3a9 9 0 0 0-7.700 13.600L3 21l4.500-1.200A9 9 0 1 0 12 3ZM8.800 7.800c-1.200 1-.700 3 1.300 5.100 2.100 2.100 4.200 2.800 5.300 1.600l.500-1-2-1.300-1 1c-1.300-.600-2.200-1.500-2.800-2.800l1-1L9.800 7.300l-1 .500Z",
  bulk: "M8 4h8v7H8zM3 13h8v7H3zM13 13h8v7h-8z",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  brands: "M4 4h8l9 9-8 8-9-9V4ZM8 7.500v.5",
} as const
/** Always beside words or inside something with a label, so readers skip it. */
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>
}
