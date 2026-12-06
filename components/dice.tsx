import { useId } from "react";
const dice: Record<
  number,
  {
    color: string;
    dark: string;
    edge: string;
    outer: string;
    faces: string;
    cy: number;
  }
> = {
  4: {
    color: "#c18567",
    dark: "#915b45",
    edge: "#efc5a1",
    outer: "32,5 59,53 8,57",
    faces: "M32 5 31 43 8 57M31 43 59 53",
    cy: 33,
  },
  6: {
    color: "#859b83",
    dark: "#4c6a5a",
    edge: "#d0d5b6",
    outer: "32,4 55,16 55,46 31,59 8,45 8,17",
    faces: "M8 17 31 30 55 16M31 30 31 59",
    cy: 41,
  },
  8: {
    color: "#799ca8",
    dark: "#476879",
    edge: "#c4d9d9",
    outer: "32,3 57,27 49,43 31,60 8,32 10,24",
    faces: "M32 3 19 35 44 38 32 3M8 32 19 35 31 60 44 38 57 27",
    cy: 29,
  },
  10: {
    color: "#a392b5",
    dark: "#72627e",
    edge: "#dbd1e4",
    outer: "31,3 53,19 59,35 31,59 9,43 5,28",
    faces:
      "M31 3 21 24 31 44 45 26 31 3M5 28 21 24M45 26 59 35M31 44 31 59M9 43 21 24",
    cy: 31,
  },
  12: {
    color: "#c8a86c",
    dark: "#957345",
    edge: "#f0ddb0",
    outer: "30,3 48,9 59,27 54,46 36,59 17,54 6,36 9,16",
    faces:
      "M30 3 30 12 47 24 41 43 20 44 14 25 30 12M9 16 14 25 6 36M48 9 47 24 59 27M41 43 54 46M20 44 17 54M41 43 36 59",
    cy: 34,
  },
  20: {
    color: "#a25359",
    dark: "#6c293a",
    edge: "#ebc6b0",
    outer: "31,3 53,12 60,37 45,54 27,60 7,46 4,22 17,10",
    faces:
      "M31 3 19 17 46 19 31 3M4 22 19 17 7 46 19 17 32 46 46 19 60 37M53 12 46 19 45 54 32 46 27 60M7 46 32 46",
    cy: 32,
  },
};
export function Die({ n, mono = false }: { n: number; mono?: boolean }) {
  const d = dice[n],
    id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="die-svg">
      <defs>
        <linearGradient
          id={id}
          x2=".8"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor={mono ? "#b76d70" : d.color} />
          <stop offset="1" stopColor={mono ? "#722c3a" : d.dark} />
        </linearGradient>
      </defs>
      <polygon
        points={d.outer}
        stroke={mono ? "#743846" : d.dark}
        strokeWidth="1.7"
        fill={"url(#" + id + ")"}
        strokeLinejoin="round"
      />
      <path
        d={d.faces}
        stroke={d.edge}
        opacity=".82"
        strokeWidth="1.35"
        fill="none"
        strokeLinejoin="round"
      />
      <text
        x={n === 6 ? 42 : 32}
        y={d.cy}
        transform={n === 6 ? "rotate(-24 42 39)" : undefined}
        textAnchor="middle"
        fill="#fff3da"
        fontFamily="Georgia,serif"
        fontWeight="bold"
        fontSize={n === 20 ? 12 : 14}
      >
        {n}
      </text>
    </svg>
  );
}
