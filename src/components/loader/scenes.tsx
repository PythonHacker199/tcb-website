import type { CSSProperties, ReactElement } from "react";

/**
 * Hand-drawn SVG scenes for the intro loader (viewBox 480 × 270). Everything is plain
 * shapes animated with the `ld-*` CSS keyframes in globals.css, so there is no video to
 * download and it stays sharp at any size.
 *
 * Note: an element animated with a CSS transform loses its `transform` attribute, so every
 * animated group sits inside a separate positioned group.
 */

const FLOOR = 228;
const INK = "#1b1b22";
const SKIN = { light: "#f1c9a5", tan: "#d9a27e", brown: "#b97a56", deep: "#8d5a3b" };
const C = {
  cyan: "#3b7be3",
  gold: "#b3a4db",
  red: "#d6453d",
  navy: "#1b2a55",
  f1red: "#c8102e",
  paper: "#f3f5f7",
  steel: "#c3ccd6",
  screen: "#0e1a27",
  deepText: "#06222a",
};

/* ------------------------------------------------------------------ characters */

type Hair = "short" | "bun" | "long" | "cap" | "curly";
type Item = "phone" | "clipboard" | "pen" | "stylus" | "brush" | "tablet" | "palette" | "flag";
/** a = angle in degrees (0 hangs down; the left arm lifts outward with +, the right with −). */
type Arm = { a: number; item?: Item; wave?: number; speed?: number };

function HeldItem({ item }: { item: Item }) {
  switch (item) {
    case "phone":
      return (
        <g>
          <rect x={-5} y={-17} width={10} height={18} rx={2.2} fill="#151a22" />
          <rect x={-3.8} y={-15.5} width={7.6} height={13.5} rx={1.2} fill={C.cyan} opacity={0.85} />
        </g>
      );
    case "clipboard":
      return (
        <g transform="translate(2,-6)">
          <rect x={-11} y={-14} width={20} height={26} rx={2.5} fill="#a27b4f" />
          <rect x={-9} y={-11} width={16} height={21} rx={1} fill={C.paper} />
          <rect x={-4.5} y={-16} width={7} height={4.5} rx={1.2} fill="#6b7585" />
          <rect x={-7} y={-6} width={11} height={1.6} fill="#9aa7b5" />
          <rect x={-7} y={-2} width={9} height={1.6} fill="#9aa7b5" />
          <rect x={-7} y={2} width={12} height={1.6} fill="#9aa7b5" />
        </g>
      );
    case "pen":
      return (
        <g transform="rotate(-30)">
          <rect x={-1.8} y={-22} width={3.6} height={18} rx={1.4} fill={C.gold} />
          <rect x={-1.8} y={-12} width={3.6} height={1.6} fill="#8c6f3d" />
          <path d="M-1.8,-4 L1.8,-4 L0,2 Z" fill="#2a2f3a" />
        </g>
      );
    case "stylus":
      return (
        <g transform="rotate(-25)">
          <rect x={-1.3} y={-22} width={2.6} height={20} rx={1.2} fill="#e9edf2" />
          <path d="M-1.3,-2 L1.3,-2 L0,3 Z" fill={C.cyan} />
        </g>
      );
    case "brush":
      return (
        <g transform="rotate(-20)">
          <rect x={-1.5} y={-24} width={3} height={20} rx={1.2} fill="#8a6a4a" />
          <rect x={-1.8} y={-4} width={3.6} height={3} fill={C.steel} />
          <path d="M-1.8,-1 L1.8,-1 L0,5 Z" fill={C.red} />
        </g>
      );
    case "tablet":
      return (
        <g transform="translate(0,-4)">
          <rect x={-14} y={-10} width={28} height={19} rx={2.5} fill="#151a22" />
          <rect x={-12} y={-8} width={24} height={15} rx={1} fill="#24476f" />
          <path d="M-9,3 C-5,-6 0,6 9,-5" stroke={C.cyan} strokeWidth={1.4} fill="none" />
        </g>
      );
    case "palette":
      return (
        <g transform="translate(0,-2)">
          <ellipse rx={13} ry={9} fill="#d8c3a0" />
          <circle cx={-6} cy={-3} r={2.4} fill={C.cyan} />
          <circle cx={0} cy={-5} r={2.4} fill={C.gold} />
          <circle cx={6} cy={-2} r={2.4} fill={C.red} />
          <circle cx={4} cy={4} r={2.6} fill="#a98c62" />
        </g>
      );
    default:
      return null;
  }
}

/** Chequered flag on a pole; follows the arm (not kept upright) so it swings with the wave. */
function Flag() {
  const cells: ReactElement[] = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++)
      cells.push(<rect key={`${r}-${c}`} x={c * 6} y={r * 5} width={6} height={5} fill={(r + c) % 2 ? C.paper : "#151a22"} />);
  return (
    <g>
      <line x1={0} y1={-6} x2={0} y2={52} stroke={C.steel} strokeWidth={2.4} strokeLinecap="round" />
      <g transform="translate(0,31)">
        <g className="ld-flag">{cells}</g>
      </g>
    </g>
  );
}

function ArmShape({ side, arm, top, skin }: { side: -1 | 1; arm: Arm; top: string; skin: string }) {
  const style = {
    "--a": `${arm.a}deg`,
    "--w": `${arm.wave ?? 0}deg`,
    "--wd": `${arm.speed ?? 0.7}s`,
    transform: `rotate(${arm.a}deg)`,
  } as CSSProperties;
  return (
    <g transform={`translate(${side * 13.5},-84)`}>
      <g className={arm.wave ? "ld-wave" : undefined} style={style}>
        <rect x={-4.5} y={-3} width={9} height={21} rx={4.5} fill={top} />
        <rect x={-3.6} y={14} width={7.2} height={19} rx={3.6} fill={skin} />
        <g transform="translate(0,34)">
          {arm.item === "flag" ? (
            <Flag />
          ) : arm.item ? (
            // Undo the arm's angle so held things stay upright.
            <g transform={`rotate(${-arm.a})`}>
              <HeldItem item={arm.item} />
            </g>
          ) : null}
          <circle r={4.4} fill={skin} />
        </g>
      </g>
    </g>
  );
}

function HairTop({ hair, color }: { hair: Hair; color: string }) {
  const crown = "M-13,-104 C-14,-121 14,-121 13,-104 C9,-111 -3,-113 -13,-104 Z";
  switch (hair) {
    case "bun":
      return (
        <g fill={color}>
          <circle cx={0} cy={-121} r={6} />
          <path d={crown} />
        </g>
      );
    case "long":
      return <path d="M-13,-103 C-14,-121 14,-121 13,-103 C6,-112 -6,-112 -13,-103 Z" fill={color} />;
    case "cap":
      return (
        <g fill={color}>
          <path d="M-13,-106 C-12,-122 12,-122 13,-106 Z" />
          <rect x={4} y={-108.5} width={15} height={3.6} rx={1.8} />
        </g>
      );
    case "curly":
      return (
        <g fill={color}>
          <circle cx={-9} cy={-110} r={5.5} />
          <circle cx={-3} cy={-115} r={6} />
          <circle cx={5} cy={-115} r={6} />
          <circle cx={10.5} cy={-109} r={5} />
        </g>
      );
    default:
      return <path d={crown} fill={color} />;
  }
}

type PersonProps = {
  x: number;
  y?: number;
  s?: number;
  flip?: boolean;
  skin?: string;
  hair: Hair;
  hairColor?: string;
  top: string;
  bottom: string;
  armL?: Arm;
  armR?: Arm;
};

/** A flat, front-facing person standing with their feet at (x, y). */
function Person({
  x,
  y = FLOOR,
  s = 1,
  flip = false,
  skin = SKIN.light,
  hair,
  hairColor = "#2a1f1b",
  top,
  bottom,
  armL = { a: 8 },
  armR = { a: -8 },
}: PersonProps) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -s : s},${s})`}>
      <ellipse cx={0} cy={1} rx={20} ry={3.5} fill="#000" opacity={0.28} />
      {hair === "long" && (
        <path d="M-13.5,-106 C-15,-123 15,-123 13.5,-106 L15,-84 C8,-80 -8,-80 -15,-84 Z" fill={hairColor} />
      )}
      <rect x={-11} y={-50} width={9.5} height={48} rx={4} fill={bottom} />
      <rect x={1.5} y={-50} width={9.5} height={48} rx={4} fill={bottom} />
      <ellipse cx={-7} cy={-2} rx={7} ry={3.4} fill="#151a22" />
      <ellipse cx={7} cy={-2} rx={7} ry={3.4} fill="#151a22" />
      <rect x={-3.6} y={-96} width={7.2} height={10} fill={skin} />
      <rect x={-15} y={-90} width={30} height={46} rx={10} fill={top} />
      <path d="M-6,-90 L0,-83 L6,-90" fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={1.4} />
      <ArmShape side={-1} arm={armL} top={top} skin={skin} />
      <ArmShape side={1} arm={armR} top={top} skin={skin} />
      <circle cx={0} cy={-105} r={12.5} fill={skin} />
      <HairTop hair={hair} color={hairColor} />
      <circle cx={-4.2} cy={-104} r={1.5} fill={INK} />
      <circle cx={4.2} cy={-104} r={1.5} fill={INK} />
      <path d="M-3.5,-99.5 Q0,-96.5 3.5,-99.5" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
    </g>
  );
}

function Floor() {
  return (
    <line x1={40} x2={440} y1={FLOOR + 1} y2={FLOOR + 1} stroke="#fff" strokeOpacity={0.1} strokeWidth={1.5} strokeLinecap="round" />
  );
}

/** A small rounded speech/label bubble that pops in, then floats gently. */
function Bubble({ x, y, delay, children }: { x: number; y: number; delay: number; children: ReactElement }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g className="ld-bob">
        <g className="ld-pop" style={{ animationDelay: `${delay}s` }}>
          {children}
        </g>
      </g>
    </g>
  );
}

/* ---------------------------------------------------------------------- scenes */

function TechScene() {
  const lines: [number, number, string][] = [
    [0, 46, C.cyan],
    [10, 64, "#8fb0c9"],
    [10, 38, C.gold],
    [20, 52, "#8fb0c9"],
    [20, 30, C.cyan],
    [10, 22, "#c48a8a"],
    [0, 16, "#8fb0c9"],
  ];
  return (
    <g>
      <Floor />
      <g transform="translate(-26,0)">
      <rect x={205} y={178} width={225} height={7} rx={2} fill="#3a4658" />
      <rect x={216} y={185} width={6} height={43} fill="#2c3646" />
      <rect x={414} y={185} width={6} height={43} fill="#2c3646" />
      {/* desktop computer */}
      <path d="M302,160 L332,160 L338,178 L296,178 Z" fill="#aeb8c4" />
      <rect x={247} y={68} width={140} height={94} rx={7} fill="#dfe6ee" />
      <rect x={253} y={74} width={128} height={72} rx={2.5} fill={C.screen} />
      <circle cx={317} cy={154} r={2.2} fill="#aeb8c4" />
      {lines.map(([indent, w, col], i) => (
        <rect
          key={i}
          className="ld-type"
          style={{ animationDelay: `${0.15 + i * 0.1}s` }}
          x={262 + indent}
          y={82 + i * 8.6}
          width={w}
          height={4}
          rx={2}
          fill={col}
        />
      ))}
      <rect className="ld-blink" x={281} y={81.5 + 6 * 8.6} width={2} height={5.5} fill="#e9edf2" />
      <rect x={288} y={173} width={58} height={5} rx={1.5} fill={C.steel} />
      <rect x={398} y={162} width={12} height={16} rx={2.5} fill={C.gold} />
      <path d="M410,166 q6,0 6,5 q0,5 -6,5" stroke={C.gold} strokeWidth={2} fill="none" />
      <Bubble x={372} y={50} delay={0.5}>
        <g>
          <rect x={-22} y={-14} width={44} height={26} rx={9} fill={C.cyan} />
          <path d="M-5,11 L0,18 L5,11 Z" fill={C.cyan} />
          <text x={0} y={4.5} textAnchor="middle" className="font-mono" fontSize={13} fontWeight={700} fill={C.deepText}>
            {"</>"}
          </text>
        </g>
      </Bubble>
      <Person
        x={178}
        hair="short"
        hairColor="#1b1b22"
        skin={SKIN.tan}
        top="#2b4a6f"
        bottom="#1d2633"
        armL={{ a: 10 }}
        armR={{ a: -110, wave: 10, speed: 0.8 }}
      />
      </g>
    </g>
  );
}

function GraphicsScene() {
  return (
    <g>
      <Floor />
      {/* easel and canvas */}
      <line x1={290} y1={92} x2={252} y2={228} stroke="#8a6a4a" strokeWidth={4} strokeLinecap="round" />
      <line x1={290} y1={92} x2={328} y2={228} stroke="#8a6a4a" strokeWidth={4} strokeLinecap="round" />
      <line x1={290} y1={150} x2={290} y2={228} stroke="#6f553b" strokeWidth={3.5} strokeLinecap="round" />
      <rect x={236} y={86} width={108} height={84} rx={2.5} fill="#f4f1ea" />
      <rect x={230} y={170} width={120} height={5} rx={1.5} fill="#8a6a4a" />
      {/* a bezier curve with its handles, being drawn */}
      <line x1={252} y1={156} x2={268} y2={102} stroke="#6b7585" strokeWidth={1} />
      <line x1={328} y1={104} x2={308} y2={158} stroke="#6b7585" strokeWidth={1} />
      <path className="ld-draw" d="M252,156 C268,102 308,158 328,104" fill="none" stroke={C.cyan} strokeWidth={3} strokeLinecap="round" />
      <rect x={248.5} y={152.5} width={7} height={7} fill="#fff" stroke="#1d2633" strokeWidth={1.2} />
      <rect x={324.5} y={100.5} width={7} height={7} fill="#fff" stroke="#1d2633" strokeWidth={1.2} />
      <circle cx={268} cy={102} r={3} fill="#1d2633" />
      <circle cx={308} cy={158} r={3} fill="#1d2633" />
      {[C.cyan, C.gold, C.red].map((c, i) => (
        <g key={c} transform={`translate(${262 + i * 18},70)`}>
          <g className="ld-pop" style={{ animationDelay: `${0.35 + i * 0.12}s` }}>
            <rect x={-7} y={-7} width={14} height={14} rx={4} fill={c} />
          </g>
        </g>
      ))}
      <Person
        x={150}
        hair="bun"
        hairColor="#2a1f1b"
        top={C.gold}
        bottom="#24323f"
        armL={{ a: -10, item: "tablet" }}
        armR={{ a: 25, item: "stylus", wave: 10, speed: 0.4 }}
      />
      <Person
        x={392}
        hair="cap"
        hairColor={C.red}
        skin={SKIN.brown}
        top="#e9edf2"
        bottom="#3a4658"
        armL={{ a: 105, item: "brush", wave: -14, speed: 0.5 }}
        armR={{ a: -20, item: "palette" }}
      />
    </g>
  );
}

function ContentScene() {
  const rows = [70, 62, 74, 50, 66, 40];
  return (
    <g>
      <Floor />
      <g transform="translate(235,56)">
        <path d="M-52,0 H38 L52,14 V150 H-52 Z" fill={C.paper} />
        <path d="M38,0 V14 H52 Z" fill={C.steel} />
        <rect x={-40} y={16} width={56} height={8} rx={2} fill="#1d2633" />
        <rect x={-40} y={32} width={80} height={34} rx={3} fill={C.cyan} opacity={0.25} />
        {rows.map((w, i) => (
          <rect
            key={i}
            className="ld-type"
            style={{ animationDelay: `${0.2 + i * 0.1}s` }}
            x={-40}
            y={76 + i * 11}
            width={w}
            height={4.5}
            rx={2}
            fill="#9aa7b5"
          />
        ))}
      </g>
      <Bubble x={296} y={50} delay={0.55}>
        <g>
          <rect x={-24} y={-17} width={48} height={32} rx={11} fill={C.cyan} />
          <path d="M-12,14 L-17,23 L-3,14 Z" fill={C.cyan} />
          {/* quote marks */}
          <g fill={C.deepText}>
            <circle cx={-6} cy={-4} r={4.2} />
            <path d="M-2,-4 Q-2,5 -10,7 Q-6,3 -6,0 Z" />
            <circle cx={7} cy={-4} r={4.2} />
            <path d="M11,-4 Q11,5 3,7 Q7,3 7,0 Z" />
          </g>
        </g>
      </Bubble>
      <Person
        x={118}
        hair="long"
        hairColor="#2a1f1b"
        top={C.red}
        bottom="#1d2633"
        armL={{ a: 12 }}
        armR={{ a: -40, item: "clipboard" }}
      />
      <Person
        x={345}
        hair="short"
        hairColor="#1b1b22"
        skin={SKIN.deep}
        top="#24476f"
        bottom="#1d2633"
        armL={{ a: 80, item: "pen", wave: 10, speed: 0.35 }}
        armR={{ a: -10 }}
      />
    </g>
  );
}

function F1Car() {
  return (
    <g>
      <ellipse cx={0} cy={2} rx={84} ry={5} fill="#000" opacity={0.35} />
      {/* rear wing */}
      <rect x={52} y={-46} width={22} height={6} rx={1.5} fill={C.navy} />
      <rect x={64} y={-46} width={5} height={26} fill={C.navy} />
      {/* body, red stripe, front wing */}
      <path d="M-82,-10 L-70,-16 L-30,-20 L-14,-24 L-4,-34 L22,-34 L34,-26 L70,-24 L74,-12 L-82,-6 Z" fill={C.navy} />
      <path d="M-70,-14 L-30,-18 L60,-20 L62,-16 L-30,-14 Z" fill={C.f1red} />
      <rect x={-86} y={-9} width={24} height={5} rx={1.5} fill={C.f1red} />
      <rect x={-20} y={-22} width={14} height={3} rx={1} fill={C.gold} />
      {/* driver + halo */}
      <circle cx={8} cy={-37} r={6} fill="#e9edf2" />
      <rect x={6} y={-39} width={8} height={3} rx={1.2} fill="#151a22" />
      <path d="M-6,-33 Q8,-46 22,-33" stroke="#0d1424" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {/* wheels with gold rims */}
      {[
        [-50, -12, 13],
        [48, -13, 14],
      ].map(([wx, wy, r]) => (
        <g key={wx} transform={`translate(${wx},${wy})`}>
          <circle r={r} fill="#0d1117" />
          <g className="ld-spin">
            <circle r={r * 0.52} fill={C.gold} />
            <path d={`M${-r * 0.52},0 H${r * 0.52} M0,${-r * 0.52} V${r * 0.52}`} stroke="#8c6f3d" strokeWidth={2} />
          </g>
          <circle r={2.2} fill="#151a22" />
        </g>
      ))}
    </g>
  );
}

const ROAD = 200;

function Road() {
  return (
    <g>
      <rect x={0} y={ROAD} width={480} height={270 - ROAD} fill="#18202b" />
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x={i * 16} y={ROAD - 6} width={16} height={6} fill={i % 2 ? C.paper : C.f1red} />
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={10 + i * 50} y={ROAD + 12} width={26} height={3} rx={1.5} fill={C.paper} opacity={0.3} />
      ))}
    </g>
  );
}

const flagMarshal = (x: number, y: number) => (
  <Person
    x={x}
    y={y}
    s={0.9}
    hair="short"
    hairColor="#1b1b22"
    skin={SKIN.tan}
    top="#e9edf2"
    bottom="#1d2633"
    armL={{ a: 10 }}
    armR={{ a: -155, item: "flag", wave: 22, speed: 0.38 }}
  />
);

function EventsScene() {
  return (
    <g>
      <Road />
      <Person
        x={70}
        y={ROAD - 6}
        s={0.9}
        hair="long"
        hairColor="#2a1f1b"
        top={C.red}
        bottom="#1d2633"
        armL={{ a: 125, item: "phone" }}
        armR={{ a: -30, item: "clipboard" }}
      />
      {/* speed streaks behind the car */}
      <g transform="translate(340,232)">
        <g className="ld-streak" stroke={C.paper} strokeLinecap="round" strokeOpacity={0.5} strokeWidth={2}>
          <line x1={0} y1={0} x2={60} y2={0} />
          <line x1={14} y1={10} x2={64} y2={10} />
          <line x1={6} y1={-10} x2={44} y2={-10} />
        </g>
      </g>
      <g transform={`translate(248,${ROAD + 57}) scale(1.3)`}>
        <g className="ld-drive">
          <F1Car />
        </g>
      </g>
      {flagMarshal(400, ROAD - 6)}
    </g>
  );
}

function SocialsScene() {
  const bubbles = [
    { x: 226, d: 0, fill: C.red },
    { x: 256, d: 0.45, fill: C.cyan },
    { x: 286, d: 0.9, fill: C.gold },
  ];
  return (
    <g>
      <Floor />
      {/* a post card, its reactions floating up */}
      <g transform="translate(256,150)">
        <g className="ld-pop" style={{ animationDelay: "0.1s" }}>
          <rect x={-44} y={-60} width={88} height={112} rx={12} fill={C.paper} />
          <circle cx={-30} cy={-44} r={7} fill={C.cyan} />
          <rect x={-19} y={-48} width={34} height={4} rx={2} fill="#1d2633" />
          <rect x={-19} y={-41} width={22} height={3} rx={1.5} fill="#9aa7b5" />
          <rect x={-36} y={-30} width={72} height={50} rx={6} fill="#24476f" />
          <path d="M-36,12 L-14,-8 L2,8 L14,-2 L36,16 L36,14 Q36,20 30,20 L-30,20 Q-36,20 -36,14 Z" fill={C.cyan} opacity={0.55} />
          <circle cx={20} cy={-18} r={6} fill={C.gold} />
          <path d="M-30,38 C-34,34 -33,29 -30,31.5 C-27,29 -26,34 -30,38 Z" fill={C.red} />
          <rect x={-22} y={31} width={20} height={4} rx={2} fill="#9aa7b5" />
          <rect x={14} y={31} width={22} height={4} rx={2} fill="#c3ccd6" />
        </g>
      </g>
      {bubbles.map((b, i) => (
        <g key={i} transform={`translate(${b.x},100)`}>
          <g className="ld-rise" style={{ animationDelay: `${b.d}s` }}>
            <circle r={13} fill={b.fill} />
            {i === 0 && <path d="M0,5 C-9,-1 -7,-9 0,-4.5 C7,-9 9,-1 0,5 Z" fill="#fff" />}
            {i === 1 && (
              <text y={5} textAnchor="middle" className="font-mono" fontSize={14} fontWeight={700} fill={C.deepText}>
                @
              </text>
            )}
            {i === 2 && (
              <text y={4.5} textAnchor="middle" className="font-mono" fontSize={12} fontWeight={700} fill={C.deepText}>
                +1
              </text>
            )}
          </g>
        </g>
      ))}
      <Person
        x={136}
        hair="long"
        hairColor="#2a1f1b"
        top={C.red}
        bottom="#1d2633"
        armL={{ a: 10 }}
        armR={{ a: -150, item: "phone" }}
      />
      {flagMarshal(380, FLOOR)}
    </g>
  );
}

/** Byte, the club's mascot (a cat in a cyan space helmet and </TCB> hoodie), waving hello. */
function ByteScene() {
  const teal = "#2bb3c0";
  const ring = "#1b6f8a";
  const navy = "#10263a";
  return (
    <g>
      <Floor />
      <g transform={`translate(240,${FLOOR})`}>
        <ellipse cx={0} cy={1} rx={40} ry={5} fill="#000" opacity={0.3} />
        <g className="ld-bob">
          {/* boots + legs */}
          <rect x={-17} y={-34} width={12} height={24} rx={5} fill={ring} />
          <rect x={5} y={-34} width={12} height={24} rx={5} fill={ring} />
          <rect x={-23} y={-15} width={20} height={15} rx={6} fill="#d5dbe2" />
          <rect x={3} y={-15} width={20} height={15} rx={6} fill="#d5dbe2" />
          {/* hoodie */}
          <rect x={-32} y={-88} width={64} height={58} rx={20} fill={teal} />
          <rect x={-24} y={-36} width={48} height={7} rx={3.5} fill={ring} />
          <text x={0} y={-58} textAnchor="middle" className="font-mono" fontSize={10.5} fontWeight={700} fill="#e9f7f8">
            {"</TCB>"}
          </text>
          {[-12, -6, 0, 6, 12].map((cx, i) => (
            <rect key={cx} className="ld-blink" style={{ animationDelay: `${i * 0.18}s` }} x={cx - 2.2} y={-51} width={4.4} height={4.4} rx={1} fill="#9ff3f4" />
          ))}
          {/* arms: left resting, right waving */}
          <g transform="translate(-30,-78)">
            <g style={{ transform: "rotate(16deg)" }}>
              <rect x={-6.5} y={0} width={13} height={30} rx={6.5} fill={teal} />
              <circle cy={33} r={7.5} fill={navy} />
            </g>
          </g>
          <g transform="translate(30,-78)">
            <g className="ld-wave" style={{ "--a": "-125deg", "--w": "26deg", "--wd": "0.45s", transform: "rotate(-125deg)" } as CSSProperties}>
              <rect x={-6.5} y={0} width={13} height={30} rx={6.5} fill={teal} />
              <circle cy={33} r={7.5} fill={navy} />
            </g>
          </g>
          {/* helmet head */}
          <g transform="translate(0,-128)">
            <path d="M-38,-26 L-30,-56 L-12,-40 Z" fill={teal} />
            <path d="M38,-26 L30,-56 L12,-40 Z" fill={teal} />
            <path d="M-31,-34 L-28,-48 L-19,-40 Z" fill="#f3a9c0" />
            <path d="M31,-34 L28,-48 L19,-40 Z" fill="#f3a9c0" />
            <circle r={46} fill={ring} />
            <circle r={42} fill={teal} />
            <circle r={36} fill="#0f2a3d" />
            <ellipse cx={0} cy={8} rx={30} ry={24} fill="#f4f0ea" />
            <path d="M-26,-14 A30,30 0 0 1 -6,-31" stroke="#fff" strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" fill="none" />
            <g className="ld-eyes">
              <circle cx={-13} cy={3} r={8} fill="#10141c" />
              <circle cx={13} cy={3} r={8} fill="#10141c" />
              <circle cx={-15.5} cy={0} r={2.8} fill="#fff" />
              <circle cx={10.5} cy={0} r={2.8} fill="#fff" />
              <circle cx={-10.5} cy={6} r={1.3} fill="#fff" />
              <circle cx={15.5} cy={6} r={1.3} fill="#fff" />
            </g>
            <ellipse cx={-23} cy={14} rx={5} ry={3.5} fill="#f3a6b8" opacity={0.85} />
            <ellipse cx={23} cy={14} rx={5} ry={3.5} fill="#f3a6b8" opacity={0.85} />
            <circle cx={0} cy={11} r={1.8} fill="#e98aa6" />
            <path d="M-5,15 Q-2.5,19 0,15 Q2.5,19 5,15" stroke="#10141c" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          </g>
        </g>
      </g>
      <Bubble x={322} y={68} delay={0.35}>
        <g>
          <rect x={-26} y={-18} width={52} height={34} rx={13} fill={C.paper} />
          <path d="M-16,14 L-25,26 L-4,15 Z" fill={C.paper} />
          <text x={0} y={6} textAnchor="middle" className="font-display" fontSize={17} fontWeight={700} fill={C.screen}>
            Hi!
          </text>
        </g>
      </Bubble>
    </g>
  );
}

export type LoaderScene = { key: string; label: string; caption: string; art: ReactElement };

export const SCENES: LoaderScene[] = [
  { key: "tech", label: "Tech", caption: "Booting up the dev machines", art: <TechScene /> },
  { key: "graphics", label: "Graphics", caption: "Sketching the visuals", art: <GraphicsScene /> },
  { key: "content", label: "Content", caption: "Writing the story", art: <ContentScene /> },
  { key: "events", label: "Events", caption: "Lights out on race day", art: <EventsScene /> },
  { key: "socials", label: "Socials", caption: "Spreading the word", art: <SocialsScene /> },
  { key: "byte", label: "Byte", caption: "Byte says hi", art: <ByteScene /> },
];
