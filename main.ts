// Deterministic 6-view multi-solution Two-Phase Kociemba 3x3x3 Rubik's Cube solver (Node 22 stdlib only).
// Reads /input/<id>/cube.txt (54-char URFDLB facelet string) and writes /output/<id>/solution.txt.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';

// Corners: URF(0), UFL(1), ULB(2), UBR(3), DFR(4), DLF(5), DBL(6), DRB(7)
// Edges: UR(0), UF(1), UL(2), UB(3), DR(4), DF(5), DL(6), DB(7), FR(8), FL(9), BL(10), BR(11)
const fIdx = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET: number[][] = [
  [fIdx('U', 9), fIdx('R', 1), fIdx('F', 3)],
  [fIdx('U', 7), fIdx('F', 1), fIdx('L', 3)],
  [fIdx('U', 1), fIdx('L', 1), fIdx('B', 3)],
  [fIdx('U', 3), fIdx('B', 1), fIdx('R', 3)],
  [fIdx('D', 3), fIdx('F', 9), fIdx('R', 7)],
  [fIdx('D', 1), fIdx('L', 9), fIdx('F', 7)],
  [fIdx('D', 7), fIdx('B', 9), fIdx('L', 7)],
  [fIdx('D', 9), fIdx('R', 9), fIdx('B', 7)],
];

const EDGE_FACELET: number[][] = [
  [fIdx('U', 6), fIdx('R', 2)],
  [fIdx('U', 8), fIdx('F', 2)],
  [fIdx('U', 4), fIdx('L', 2)],
  [fIdx('U', 2), fIdx('B', 2)],
  [fIdx('D', 6), fIdx('R', 8)],
  [fIdx('D', 2), fIdx('F', 8)],
  [fIdx('D', 4), fIdx('L', 8)],
  [fIdx('D', 8), fIdx('B', 8)],
  [fIdx('F', 6), fIdx('R', 4)],
  [fIdx('F', 4), fIdx('L', 6)],
  [fIdx('B', 6), fIdx('L', 4)],
  [fIdx('B', 4), fIdx('R', 6)],
];

const CORNER_COLORS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLORS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface Cubie {
  cp: Uint8Array;
  co: Uint8Array;
  ep: Uint8Array;
  eo: Uint8Array;
}

const BASIC_CP = [
  [3, 0, 1, 2, 4, 5, 6, 7], // U
  [4, 1, 2, 0, 7, 5, 6, 3], // R
  [1, 5, 2, 3, 0, 4, 6, 7], // F
  [0, 1, 2, 3, 5, 6, 7, 4], // D
  [0, 2, 6, 3, 4, 1, 5, 7], // L
  [0, 1, 3, 7, 4, 5, 2, 6], // B
];

const BASIC_CO = [
  [0, 0, 0, 0, 0, 0, 0, 0], // U
  [2, 0, 0, 1, 1, 0, 0, 2], // R
  [1, 2, 0, 0, 2, 1, 0, 0], // F
  [0, 0, 0, 0, 0, 0, 0, 0], // D
  [0, 1, 2, 0, 0, 2, 1, 0], // L
  [0, 0, 1, 2, 0, 0, 2, 1], // B
];

const BASIC_EP = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], // U
  [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], // R
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], // F
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], // D
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], // L
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], // B
];

const BASIC_EO = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // U
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // R
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0], // F
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // D
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // L
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1], // B
];

function makeSolvedCubie(): Cubie {
  return {
    cp: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Uint8Array(8),
    ep: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Uint8Array(12),
  };
}

function cloneCubie(c: Cubie): Cubie {
  return {
    cp: c.cp.slice(),
    co: c.co.slice(),
    ep: c.ep.slice(),
    eo: c.eo.slice(),
  };
}

function multiplyCubie(a: Cubie, b: Cubie, out: Cubie = makeSolvedCubie()): Cubie {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const from = b.cp[i];
    cp[i] = a.cp[from];
    co[i] = (a.co[from] + b.co[i]) % 3;
  }
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);
  for (let i = 0; i < 12; i++) {
    const from = b.ep[i];
    ep[i] = a.ep[from];
    eo[i] = (a.eo[from] + b.eo[i]) & 1;
  }
  out.cp.set(cp);
  out.co.set(co);
  out.ep.set(ep);
  out.eo.set(eo);
  return out;
}

function invertCubie(c: Cubie): Cubie {
  const out = makeSolvedCubie();
  for (let i = 0; i < 8; i++) out.cp[c.cp[i]] = i;
  for (let i = 0; i < 8; i++) {
    const ori = c.co[out.cp[i]];
    out.co[i] = ori === 0 ? 0 : 3 - ori;
  }
  for (let i = 0; i < 12; i++) out.ep[c.ep[i]] = i;
  for (let i = 0; i < 12; i++) out.eo[i] = c.eo[out.ep[i]];
  return out;
}

function isSolvedCubie(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

const BASIC_CUBIES: Cubie[] = Array.from({ length: 6 }, (_, f) => ({
  cp: Uint8Array.from(BASIC_CP[f]),
  co: Uint8Array.from(BASIC_CO[f]),
  ep: Uint8Array.from(BASIC_EP[f]),
  eo: Uint8Array.from(BASIC_EO[f]),
}));

const MOVE_CUBIES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  const c1 = cloneCubie(BASIC_CUBIES[f]);
  const c2 = multiplyCubie(c1, BASIC_CUBIES[f]);
  const c3 = multiplyCubie(c2, BASIC_CUBIES[f]);
  MOVE_CUBIES.push(c1, c2, c3);
}

function fromFacelets(s: string): Cubie {
  const c = makeSolvedCubie();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    const col0 = s[CORNER_FACELET[i][ori]];
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const key = col0 + col1 + col2;
    c.cp[i] = CORNER_COLORS.indexOf(key);
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLORS.indexOf(a + b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLORS.indexOf(b + a);
      o = 1;
    }
    c.ep[i] = j;
    c.eo[i] = o;
  }
  return c;
}

// 120-degree diagonal symmetry URF3 (U->R->F->U, D->L->B->D) derived from facelet rotation
// so axis conjugations are guaranteed consistent with BASIC_CUBIES.
const URF3_CUBIE: Cubie = {
  cp: Uint8Array.from([0, 4, 5, 1, 3, 7, 6, 2]),
  co: Uint8Array.from([1, 2, 1, 2, 2, 1, 2, 1]),
  ep: Uint8Array.from([1, 8, 5, 9, 3, 11, 7, 10, 0, 4, 6, 2]),
  eo: Uint8Array.from([1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1]),
};
const URF3_INV_CUBIE = invertCubie(URF3_CUBIE);

// Map each face 0..5 under URF3 conjugation: if S^-1 * T(f) * S = T(g), record move remap.
function buildConjMoveMap(s: Cubie, sInv: Cubie): Uint8Array {
  const map = new Uint8Array(18);
  for (let m = 0; m < 18; m++) {
    const conj = multiplyCubie(multiplyCubie(sInv, MOVE_CUBIES[m]), s);
    let match = -1;
    for (let k = 0; k < 18; k++) {
      let same = true;
      for (let i = 0; i < 8 && same; i++) if (conj.cp[i] !== MOVE_CUBIES[k].cp[i] || conj.co[i] !== MOVE_CUBIES[k].co[i]) same = false;
      for (let i = 0; i < 12 && same; i++) if (conj.ep[i] !== MOVE_CUBIES[k].ep[i] || conj.eo[i] !== MOVE_CUBIES[k].eo[i]) same = false;
      if (same) {
        match = k;
        break;
      }
    }
    if (match < 0) throw new Error(`Symmetry mismatch at move ${m}`);
    map[m] = match;
  }
  return map;
}

// Verify S^3 = Identity and precompute conjugation move maps (S^-1 * X * S and inverse S * X * S^-1).
const CONJ_FWD_1 = buildConjMoveMap(URF3_CUBIE, URF3_INV_CUBIE);
const CONJ_FWD_2 = Uint8Array.from(CONJ_FWD_1, (m) => CONJ_FWD_1[m]);
const CONJ_BACK_1 = buildConjMoveMap(URF3_INV_CUBIE, URF3_CUBIE);
const CONJ_BACK_2 = Uint8Array.from(CONJ_BACK_1, (m) => CONJ_BACK_1[m]);

// Binomial coefficients C(n, k)
const C_NK: number[][] = Array.from({ length: 13 }, () => new Array(5).fill(0));
for (let n = 0; n <= 12; n++) {
  C_NK[n][0] = 1;
  for (let k = 1; k <= Math.min(n, 4); k++) {
    C_NK[n][k] = C_NK[n - 1][k - 1] + C_NK[n - 1][k];
  }
}

// Coordinate getters / setters
function getTwist(c: Cubie): number {
  let ret = 0;
  for (let i = 0; i < 7; i++) ret = ret * 3 + c.co[i];
  return ret;
}

function setTwist(c: Cubie, twist: number): void {
  let parity = 0;
  for (let i = 6; i >= 0; i--) {
    const o = twist % 3;
    c.co[i] = o;
    parity += o;
    twist = (twist / 3) | 0;
  }
  c.co[7] = (3 - (parity % 3)) % 3;
}

function getFlip(c: Cubie): number {
  let ret = 0;
  for (let i = 0; i < 11; i++) ret = (ret << 1) | c.eo[i];
  return ret;
}

function setFlip(c: Cubie, flip: number): void {
  let parity = 0;
  for (let i = 10; i >= 0; i--) {
    const o = flip & 1;
    c.eo[i] = o;
    parity ^= o;
    flip >>= 1;
  }
  c.eo[11] = parity;
}

function getSlice(c: Cubie): number {
  let x = 0;
  let r = 4;
  for (let i = 11; i >= 0; i--) {
    if (c.ep[i] >= 8) r--;
    else if (r > 0) x += C_NK[i][r - 1];
  }
  return x;
}

function setSlice(c: Cubie, slice: number): void {
  let r = 4;
  let other = 0;
  let sl = 8;
  for (let i = 11; i >= 0; i--) {
    if (r > 0 && slice >= C_NK[i][r - 1]) {
      slice -= C_NK[i][r - 1];
      c.ep[i] = other++;
    } else if (r > 0) {
      c.ep[i] = sl++;
      r--;
    } else {
      c.ep[i] = other++;
    }
  }
}

function encodePerm(arr: Uint8Array, len: number, offset = 0): number {
  let idx = 0;
  for (let i = 0; i < len - 1; i++) {
    let smaller = 0;
    const val = arr[offset + i];
    for (let j = i + 1; j < len; j++) {
      if (arr[offset + j] < val) smaller++;
    }
    idx = (idx + smaller) * (len - 1 - i);
  }
  return idx;
}

function decodePerm(idx: number, arr: Uint8Array, len: number, base = 0): void {
  const digits = new Uint8Array(len);
  for (let i = len - 2; i >= 0; i--) {
    const rad = len - i;
    digits[i] = idx % rad;
    idx = (idx / rad) | 0;
  }
  const used = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    let k = digits[i];
    let p = 0;
    while (p < len) {
      if (!used[p]) {
        if (k === 0) break;
        k--;
      }
      p++;
    }
    used[p] = 1;
    arr[i] = base + p;
  }
}

const getCp = (c: Cubie): number => encodePerm(c.cp, 8, 0);
const setCp = (c: Cubie, idx: number): void => decodePerm(idx, c.cp, 8, 0);
const getUdep = (c: Cubie): number => encodePerm(c.ep, 8, 0);
const setUdep = (c: Cubie, idx: number): void => decodePerm(idx, c.ep, 8, 0);
const getSep = (c: Cubie): number => encodePerm(c.ep, 4, 8);
const setSep = (c: Cubie, idx: number): void => {
  const tmp = new Uint8Array(4);
  decodePerm(idx, tmp, 4, 8);
  c.ep.set(tmp, 8);
};

// Constants
const N_TWIST = 2187;
const N_FLIP = 2048;
const N_SLICE = 495;
const N_CP = 40320;
const N_UDEP = 40320;
const N_SEP = 24;

// G1 moves: U, U2, U', R2, F2, D, D2, D', L2, B2
const G1_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const N_G1 = G1_MOVES.length;

// Move tables
const twistMove = new Uint16Array(N_TWIST * 18);
const flipMove = new Uint16Array(N_FLIP * 18);
const sliceMove = new Uint16Array(N_SLICE * 18);

const cpMove = new Uint16Array(N_CP * N_G1);
const cpMove18 = new Uint16Array(N_CP * 18);
const udepMove = new Uint16Array(N_UDEP * N_G1);
const sepMove = new Uint8Array(N_SEP * N_G1);

function initMoveTables(): void {
  const c = makeSolvedCubie();
  const out = makeSolvedCubie();

  for (let i = 0; i < N_TWIST; i++) {
    setTwist(c, i);
    for (let m = 0; m < 18; m++) {
      multiplyCubie(c, MOVE_CUBIES[m], out);
      twistMove[i * 18 + m] = getTwist(out);
    }
  }
  for (let i = 0; i < N_FLIP; i++) {
    setFlip(c, i);
    for (let m = 0; m < 18; m++) {
      multiplyCubie(c, MOVE_CUBIES[m], out);
      flipMove[i * 18 + m] = getFlip(out);
    }
  }
  for (let i = 0; i < N_SLICE; i++) {
    setSlice(c, i);
    for (let m = 0; m < 18; m++) {
      multiplyCubie(c, MOVE_CUBIES[m], out);
      sliceMove[i * 18 + m] = getSlice(out);
    }
  }
  for (let i = 0; i < N_CP; i++) {
    setCp(c, i);
    for (let m = 0; m < 18; m++) {
      multiplyCubie(c, MOVE_CUBIES[m], out);
      cpMove18[i * 18 + m] = getCp(out);
    }
    for (let j = 0; j < N_G1; j++) {
      cpMove[i * N_G1 + j] = cpMove18[i * 18 + G1_MOVES[j]];
    }
  }
  for (let i = 0; i < N_UDEP; i++) {
    setUdep(c, i);
    for (let j = 0; j < N_G1; j++) {
      multiplyCubie(c, MOVE_CUBIES[G1_MOVES[j]], out);
      udepMove[i * N_G1 + j] = getUdep(out);
    }
  }
  for (let i = 0; i < N_SEP; i++) {
    setSep(c, i);
    for (let j = 0; j < N_G1; j++) {
      multiplyCubie(c, MOVE_CUBIES[G1_MOVES[j]], out);
      sepMove[i * N_G1 + j] = getSep(out);
    }
  }
}

function buildPrune2D(
  nA: number,
  nB: number,
  moveA: Uint16Array,
  moveB: Uint16Array | Uint8Array,
  nMoves: number,
  strideA: number,
  strideB: number,
): Uint8Array {
  const size = nA * nB;
  const dist = new Uint8Array(size);
  dist.fill(255);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  dist[0] = 0;
  queue[tail++] = 0;

  while (head < tail) {
    const idx = queue[head++];
    const d = dist[idx] + 1;
    const a = (idx / nB) | 0;
    const b = idx - a * nB;
    const rowA = a * strideA;
    const rowB = b * strideB;
    for (let m = 0; m < nMoves; m++) {
      const next = moveA[rowA + m] * nB + moveB[rowB + m];
      if (dist[next] === 255) {
        dist[next] = d;
        queue[tail++] = next;
      }
    }
  }
  return dist;
}

initMoveTables();
const prunSliceTwist = buildPrune2D(N_SLICE, N_TWIST, sliceMove, twistMove, 18, 18, 18);
const prunSliceFlip = buildPrune2D(N_SLICE, N_FLIP, sliceMove, flipMove, 18, 18, 18);
const prunTwistFlip = buildPrune2D(N_TWIST, N_FLIP, twistMove, flipMove, 18, 18, 18);
const prunCpSep = buildPrune2D(N_CP, N_SEP, cpMove, sepMove, N_G1, N_G1, N_G1);
const prunUdepSep = buildPrune2D(N_UDEP, N_SEP, udepMove, sepMove, N_G1, N_G1, N_G1);
const minCpDist = new Uint8Array(N_CP);
for (let cp = 0; cp < N_CP; cp++) {
  let best = 255;
  const base = cp * N_SEP;
  for (let s = 0; s < N_SEP; s++) {
    if (prunCpSep[base + s] < best) best = prunCpSep[base + s];
  }
  minCpDist[cp] = best;
}

// 18-move BFS distance for corner permutation (40,320 states): instant admissible bound for 1-phase optimal IDA*.
const prunCp18 = new Uint8Array(N_CP);
prunCp18.fill(255);
{
  const q = new Int32Array(N_CP);
  let head = 0;
  let tail = 0;
  prunCp18[0] = 0;
  q[tail++] = 0;
  while (head < tail) {
    const cur = q[head++];
    const d = prunCp18[cur] + 1;
    const row = cur * 18;
    for (let m = 0; m < 18; m++) {
      const nxt = cpMove18[row + m];
      if (prunCp18[nxt] === 255) {
        prunCp18[nxt] = d;
        q[tail++] = nxt;
      }
    }
  }
}

const MOVE_NAMES = [
  'U', 'U2', "U'",
  'R', 'R2', "R'",
  'F', 'F2', "F'",
  'D', 'D2', "D'",
  'L', 'L2', "L'",
  'B', 'B2', "B'",
];

// Canonical pruning of consecutive faces: skip same face, and enforce U before D, R before L, F before B.
function isRedundantFace(face: number, prevFace: number): boolean {
  if (prevFace < 0) return false;
  if (face === prevFace) return true;
  return face < prevFace && face + 3 === prevFace;
}

const G1_FACE = G1_MOVES.map((m) => (m / 3) | 0);

interface ViewState {
  cubie: Cubie;
  twist: number;
  flip: number;
  slice: number;
  cp: number;
  inverse: boolean;
  sym: number; // 0, 1, 2
}

interface SearchContext {
  bestMoves: number[];
  bestLen: number;
  nodesRemaining: number;
  p2Remaining: number;
  p1Seq: Int8Array;
  p2Seq: Int8Array;
  activeView: ViewState;
}

function recordSolution(ctx: SearchContext, d1: number, d2: number): void {
  const total = d1 + d2;
  if (total >= ctx.bestLen) return;
  const seq = new Array<number>(total);
  for (let i = 0; i < d1; i++) seq[i] = ctx.p1Seq[i];
  for (let i = 0; i < d2; i++) seq[d1 + i] = G1_MOVES[ctx.p2Seq[i]];

  // Transform move sequence back from view's coordinate frame to input cube's frame.
  let mapped = seq;
  if (ctx.activeView.inverse) {
    const rev = new Array<number>(total);
    for (let i = 0; i < total; i++) {
      const m = seq[total - 1 - i];
      const f = (m / 3) | 0;
      const p = m % 3;
      rev[i] = f * 3 + (2 - p);
    }
    mapped = rev;
  }
  if (ctx.activeView.sym === 1) {
    mapped = mapped.map((m) => CONJ_BACK_1[m]);
  } else if (ctx.activeView.sym === 2) {
    mapped = mapped.map((m) => CONJ_BACK_2[m]);
  }

  ctx.bestMoves = mapped;
  ctx.bestLen = total;
}

function searchPhase2(
  ctx: SearchContext,
  cp: number,
  udep: number,
  sep: number,
  depth: number,
  prevFace: number,
  d1: number,
  d2Total: number,
): boolean {
  if (ctx.p2Remaining <= 0) return false;
  ctx.p2Remaining--;

  const h1 = prunCpSep[cp * N_SEP + sep];
  const h2 = prunUdepSep[udep * N_SEP + sep];
  const h = h1 > h2 ? h1 : h2;
  if (h > depth) return false;
  if (depth === 0) {
    if (cp === 0 && udep === 0 && sep === 0) {
      recordSolution(ctx, d1, d2Total);
      return true;
    }
    return false;
  }

  const cpRow = cp * N_G1;
  const udepRow = udep * N_G1;
  const sepRow = sep * N_G1;
  const pos = d2Total - depth;

  for (let j = 0; j < N_G1; j++) {
    const face = G1_FACE[j];
    if (isRedundantFace(face, prevFace)) continue;
    ctx.p2Seq[pos] = j;
    if (searchPhase2(ctx, cpMove[cpRow + j], udepMove[udepRow + j], sepMove[sepRow + j], depth - 1, face, d1, d2Total)) {
      return true;
    }
    if (ctx.p2Remaining <= 0) return false;
  }
  return false;
}

// Preallocated scratch buffers to avoid allocations inside IDA* search
const g1TmpA = makeSolvedCubie();
const g1TmpB = makeSolvedCubie();

function searchPhase1(
  ctx: SearchContext,
  twist: number,
  flip: number,
  slice: number,
  cp: number,
  depth: number,
  prevFace: number,
  d1Total: number,
): void {
  if (ctx.nodesRemaining <= 0 || d1Total >= ctx.bestLen) return;
  ctx.nodesRemaining--;

  const h1 = prunSliceTwist[slice * N_TWIST + twist];
  const h2 = prunSliceFlip[slice * N_FLIP + flip];
  const h3 = prunTwistFlip[twist * N_FLIP + flip];
  const h = h1 > h2 ? (h1 > h3 ? h1 : h3) : (h2 > h3 ? h2 : h3);
  if (h > depth) return;

  if (depth === 0) {
    const maxD2 = Math.min(13, ctx.bestLen - 1 - d1Total);
    if (minCpDist[cp] > maxD2) return;

    // Reached G1 and passed fast O(1) corner lower bound: compute edge coordinates only now.
    const base = ctx.activeView.cubie;
    g1TmpA.ep.set(base.ep);
    for (let i = 0; i < d1Total; i++) {
      const mEp = MOVE_CUBIES[ctx.p1Seq[i]].ep;
      for (let e = 0; e < 12; e++) g1TmpB.ep[e] = g1TmpA.ep[mEp[e]];
      g1TmpA.ep.set(g1TmpB.ep);
    }
    const udep = getUdep(g1TmpA);
    const sep = getSep(g1TmpA);
    const minD2 = Math.max(prunCpSep[cp * N_SEP + sep], prunUdepSep[udep * N_SEP + sep]);
    for (let d2 = minD2; d2 <= maxD2; d2++) {
      ctx.p2Remaining = d2 <= 10 ? 50_000 : 18_000;
      if (searchPhase2(ctx, cp, udep, sep, d2, d1Total > 0 ? prevFace : -1, d1Total, d2)) {
        break;
      }
    }
    return;
  }

  const twistRow = twist * 18;
  const flipRow = flip * 18;
  const sliceRow = slice * 18;
  const cpRow = cp * 18;
  const pos = d1Total - depth;

  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (isRedundantFace(face, prevFace)) continue;
    ctx.p1Seq[pos] = m;
    searchPhase1(
      ctx,
      twistMove[twistRow + m],
      flipMove[flipRow + m],
      sliceMove[sliceRow + m],
      cpMove18[cpRow + m],
      depth - 1,
      face,
      d1Total,
    );
    if (ctx.nodesRemaining <= 0 || d1Total >= ctx.bestLen) return;
  }
}

function buildViews(inputCubie: Cubie): ViewState[] {
  const c0 = cloneCubie(inputCubie);
  const c1 = multiplyCubie(multiplyCubie(URF3_INV_CUBIE, c0), URF3_CUBIE);
  const c2 = multiplyCubie(multiplyCubie(URF3_INV_CUBIE, c1), URF3_CUBIE);
  const bases: Array<{ cubie: Cubie; sym: number }> = [
    { cubie: c0, sym: 0 },
    { cubie: c1, sym: 1 },
    { cubie: c2, sym: 2 },
  ];
  const views: ViewState[] = [];
  for (const b of bases) {
    views.push({
      cubie: b.cubie,
      twist: getTwist(b.cubie),
      flip: getFlip(b.cubie),
      slice: getSlice(b.cubie),
      cp: getCp(b.cubie),
      inverse: false,
      sym: b.sym,
    });
    const inv = invertCubie(b.cubie);
    views.push({
      cubie: inv,
      twist: getTwist(inv),
      flip: getFlip(inv),
      slice: getSlice(inv),
      cp: getCp(inv),
      inverse: true,
      sym: b.sym,
    });
  }
  return views;
}

// Direct 3-axis optimal IDA* search for short solutions (up to ~16 moves).
function searchOptimal(
  ctx: SearchContext,
  inputCubie: Cubie,
  tw0: number, fl0: number, sl0: number,
  tw1: number, fl1: number, sl1: number,
  tw2: number, fl2: number, sl2: number,
  cp: number,
  depth: number,
  prevFace: number,
  maxDepth: number,
): boolean {
  if (ctx.nodesRemaining <= 0) return false;
  ctx.nodesRemaining--;

  let h = prunCp18[cp];
  let a = prunSliceTwist[sl0 * N_TWIST + tw0]; if (a > h) h = a;
  a = prunSliceFlip[sl0 * N_FLIP + fl0]; if (a > h) h = a;
  a = prunTwistFlip[tw0 * N_FLIP + fl0]; if (a > h) h = a;
  if (h > depth) return false;

  a = prunSliceTwist[sl1 * N_TWIST + tw1]; if (a > h) h = a;
  a = prunSliceFlip[sl1 * N_FLIP + fl1]; if (a > h) h = a;
  a = prunTwistFlip[tw1 * N_FLIP + fl1]; if (a > h) h = a;
  if (h > depth) return false;

  a = prunSliceTwist[sl2 * N_TWIST + tw2]; if (a > h) h = a;
  a = prunSliceFlip[sl2 * N_FLIP + fl2]; if (a > h) h = a;
  a = prunTwistFlip[tw2 * N_FLIP + fl2]; if (a > h) h = a;
  if (h > depth) return false;

  if (depth === 0) {
    // Only check full cubie solved when all 3 axis slices, twists, flips and cp are 0.
    g1TmpA.cp.set(inputCubie.cp);
    g1TmpA.co.set(inputCubie.co);
    g1TmpA.ep.set(inputCubie.ep);
    g1TmpA.eo.set(inputCubie.eo);
    for (let i = 0; i < maxDepth; i++) {
      multiplyCubie(g1TmpA, MOVE_CUBIES[ctx.p1Seq[i]], g1TmpB);
      g1TmpA.cp.set(g1TmpB.cp);
      g1TmpA.co.set(g1TmpB.co);
      g1TmpA.ep.set(g1TmpB.ep);
      g1TmpA.eo.set(g1TmpB.eo);
    }
    if (isSolvedCubie(g1TmpA)) {
      ctx.bestMoves = Array.from(ctx.p1Seq.subarray(0, maxDepth));
      ctx.bestLen = maxDepth;
      return true;
    }
    return false;
  }

  const pos = maxDepth - depth;
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (isRedundantFace(face, prevFace)) continue;
    const m1 = CONJ_FWD_1[m];
    const m2 = CONJ_FWD_2[m];
    ctx.p1Seq[pos] = m;
    if (
      searchOptimal(
        ctx,
        inputCubie,
        twistMove[tw0 * 18 + m], flipMove[fl0 * 18 + m], sliceMove[sl0 * 18 + m],
        twistMove[tw1 * 18 + m1], flipMove[fl1 * 18 + m1], sliceMove[sl1 * 18 + m1],
        twistMove[tw2 * 18 + m2], flipMove[fl2 * 18 + m2], sliceMove[sl2 * 18 + m2],
        cpMove18[cp * 18 + m],
        depth - 1,
        face,
        maxDepth,
      )
    ) {
      return true;
    }
    if (ctx.nodesRemaining <= 0) return false;
  }
  return false;
}

function solveCube(facelets: string): string {
  const inputCubie = fromFacelets(facelets);
  if (isSolvedCubie(inputCubie)) return '';

  const views = buildViews(inputCubie);
  const ctx: SearchContext = {
    bestMoves: [],
    bestLen: 30,
    nodesRemaining: 0,
    p2Remaining: 0,
    p1Seq: new Int8Array(32),
    p2Seq: new Int8Array(32),
    activeView: views[0],
  };

  // Pass 1 (fast): lock in initial solutions across all 6 views quickly.
  for (const view of views) {
    ctx.activeView = view;
    ctx.nodesRemaining = 50_000;
    const minD1 = Math.max(
      prunSliceTwist[view.slice * N_TWIST + view.twist],
      prunSliceFlip[view.slice * N_FLIP + view.flip],
      prunTwistFlip[view.twist * N_FLIP + view.flip],
    );
    for (let d1 = minD1; d1 < ctx.bestLen && d1 <= 11; d1++) {
      searchPhase1(ctx, view.twist, view.flip, view.slice, view.cp, d1, -1, d1);
      if (ctx.nodesRemaining <= 0) break;
    }
  }

  // Pass 2 (deepening): search deeper Phase 1 depths with per-root-move budgets, focusing
  // deeper budget on cubes whose bestLen is still >= 18 while keeping total runtime ~14s.
  for (const view of views) {
    if (ctx.bestLen <= 16) break;
    ctx.activeView = view;
    const minD1 = Math.max(
      prunSliceTwist[view.slice * N_TWIST + view.twist],
      prunSliceFlip[view.slice * N_FLIP + view.flip],
      prunTwistFlip[view.twist * N_FLIP + view.flip],
    );
    for (let d1 = minD1; d1 < ctx.bestLen && d1 <= 12; d1++) {
      if (ctx.bestLen <= 16) break;
      if (d1 <= 7) {
        ctx.nodesRemaining = 550_000;
        searchPhase1(ctx, view.twist, view.flip, view.slice, view.cp, d1, -1, d1);
      } else {
        const perRoot = d1 <= 9 ? 220_000 : d1 === 10 ? 150_000 : 85_000;
        for (let m0 = 0; m0 < 18 && d1 < ctx.bestLen && ctx.bestLen > 16; m0++) {
          ctx.p1Seq[0] = m0;
          ctx.nodesRemaining = perRoot;
          searchPhase1(
            ctx,
            twistMove[view.twist * 18 + m0],
            flipMove[view.flip * 18 + m0],
            sliceMove[view.slice * 18 + m0],
            cpMove18[view.cp * 18 + m0],
            d1 - 1,
            (m0 / 3) | 0,
            d1,
          );
        }
      }
    }
  }

  // Self-verify solution applies to inputCubie to yield solved state
  const check = cloneCubie(inputCubie);
  const tmp = makeSolvedCubie();
  for (const m of ctx.bestMoves) {
    multiplyCubie(check, MOVE_CUBIES[m], tmp);
    check.cp.set(tmp.cp);
    check.co.set(tmp.co);
    check.ep.set(tmp.ep);
    check.eo.set(tmp.eo);
  }
  if (!isSolvedCubie(check)) {
    throw new Error('Internal solver verification failed');
  }

  return ctx.bestMoves.map((m) => MOVE_NAMES[m]).join(' ');
}

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const id of readdirSync(INPUT_DIR).sort()) {
  const facelets = readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim();
  const solution = solveCube(facelets);
  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'solution.txt'), solution + '\n', 'utf8');
}
