import * as stylex from "@stylexjs/stylex"

export const colors = stylex.defineVars({
  bg: "#F7F3EC",
  surface: "#FFFDF9",
  raised: "#FFFFFF",
  ink: "#2B2620",
  inkSoft: "#6B6257",
  inkFaint: "#8C8478",
  line: "#ECE5D9",
  accent: "#5E7F64",
  accentInk: "#FFFFFF",
  empty: "#EAE3D6",
  shadow: "0 1px 2px rgba(60, 40, 20, 0.05), 0 8px 24px rgba(60, 40, 20, 0.06)",
  sage: "#6F9277",
  clay: "#C47656",
  sky: "#6A90B6",
  plum: "#977AA6",
  sand: "#C29A4E",
  rose: "#C27A8C"
})

export const shape = stylex.defineVars({
  fontBody: '"Nunito Variable", system-ui, sans-serif',
  fontDisplay: '"Nunito Variable", system-ui, sans-serif',
  displayWeight: "750",
  nameSize: "17px",
  nameWeight: "650",
  rowPadY: "14px",
  rowPadX: "16px",
  tracking: "0",
  radiusCard: "22px",
  radiusRow: "16px",
  radiusMark: "999px",
  radiusControl: "999px"
})
