// Horizontal placement (spec §5.2 step 4): one weighted least-squares problem
// for a whole component, solved jointly, instead of chained correction passes.
//
// Every row is a fixed left-to-right order of items (cards and trunk
// waypoints). We choose each item's left edge x to minimise
//
//     Σ weight · (Σ coef·x + k)²        (all the family rules as soft terms)
//
// subject to x[next] ≥ x[prev] + width[prev] + gap  (no overlap, LAY-05).
//
// The problem is convex, so it has one best answer for a given order, and the
// same input always gives the same output (LAY-07). It is solved in two stages:
// a few hundred steps of accelerated projected gradient guess which gaps are
// tight, then a primal active-set method finishes exactly with small linear
// solves, so lines that can be straight come out exactly straight (GEO-03).

/**
 * @typedef {object} Item
 * @property {number} w    width
 * @property {number} x0   starting x (e.g. from ELK); any value works
 *
 * @typedef {object} Term   weight · (Σ coef[i]·x[vars[i]] + k)²
 * @property {number[]} vars
 * @property {number[]} coef
 * @property {number} k
 * @property {number} weight
 *
 * @param {Item[][]} rows        items per row, in their fixed order
 * @param {(a: Item, b: Item) => number} gapOf  minimum gap between neighbours
 * @param {Term[]} terms         variables are numbered row by row, left to right
 * @returns {{ x: number[], cost: number }}  x per item (numbered the same way, min x = 0) and the objective
 */
export function solvePlacement(rows, gapOf, terms) {
  const items = rows.flat();
  const n = items.length;
  if (n === 0) return { x: [], cost: 0 };

  // Separation constraints only link neighbours in a row: x[j] - x[i] ≥ s.
  const chains = [];
  let base = 0;
  for (const row of rows) {
    const idx = row.map((_, i) => base + i);
    const seps = row.slice(1).map((it, i) => row[i].w + gapOf(row[i], it));
    chains.push({ idx, seps });
    base += row.length;
  }

  const objective = (x) => {
    let f = 0;
    for (const t of terms) {
      let r = t.k;
      for (let i = 0; i < t.vars.length; i++) r += t.coef[i] * x[t.vars[i]];
      f += t.weight * r * r;
    }
    return f;
  };
  const gradient = (x, g) => {
    g.fill(0);
    for (const t of terms) {
      let r = t.k;
      for (let i = 0; i < t.vars.length; i++) r += t.coef[i] * x[t.vars[i]];
      const s = 2 * t.weight * r;
      for (let i = 0; i < t.vars.length; i++) g[t.vars[i]] += s * t.coef[i];
    }
  };

  // Lipschitz bound for the step size (Gershgorin on the Hessian).
  const rowSum = new Float64Array(n);
  for (const t of terms) {
    for (let i = 0; i < t.vars.length; i++) {
      for (let j = 0; j < t.vars.length; j++) rowSum[t.vars[i]] += 2 * t.weight * Math.abs(t.coef[i] * t.coef[j]);
    }
  }
  const L = Math.max(1e-9, ...rowSum);

  // Stage 1: FISTA with adaptive restart; projection is exact (isotonic regression per row).
  let x = Float64Array.from(items, (it) => it.x0);
  project(x, chains);
  let y = Float64Array.from(x);
  let prev = Float64Array.from(x);
  const g = new Float64Array(n);
  let tk = 1;
  for (let iter = 0; iter < 300; iter++) {
    gradient(y, g);
    prev.set(x);
    for (let i = 0; i < n; i++) x[i] = y[i] - g[i] / L;
    project(x, chains);
    let move = 0;
    let dot = 0;
    for (let i = 0; i < n; i++) {
      move = Math.max(move, Math.abs(x[i] - prev[i]));
      dot += g[i] * (x[i] - prev[i]);
    }
    if (move < 1e-3) break;
    if (dot > 0) tk = 1; // restart momentum when it stops helping
    const tNext = (1 + Math.sqrt(1 + 4 * tk * tk)) / 2;
    const beta = (tk - 1) / tNext;
    for (let i = 0; i < n; i++) y[i] = x[i] + beta * (x[i] - prev[i]);
    tk = tNext;
  }

  // Stage 2: primal active-set method from there. Tie the tight gaps into
  // rigid groups, solve that exactly, and add or release ties until the KKT
  // conditions hold. Gives the exact optimum in a few linear solves.
  const best = activeSet(x, chains, terms, n, gradient) ?? x;

  const minX = Math.min(...best);
  return { x: Array.from(best, (v) => v - minX), cost: objective(best) };
}

/** Euclidean projection onto each row's chain of gaps (pool adjacent violators). */
function project(x, chains) {
  for (const { idx, seps } of chains) {
    const m = idx.length;
    if (m < 2) continue;
    // Shift so constraints become "non-decreasing", then isotonic regression.
    const off = new Float64Array(m);
    for (let i = 1; i < m; i++) off[i] = off[i - 1] + seps[i - 1];
    const val = [];
    const cnt = [];
    for (let i = 0; i < m; i++) {
      val.push(x[idx[i]] - off[i]);
      cnt.push(1);
      while (val.length > 1 && val[val.length - 2] > val[val.length - 1]) {
        const v = val.pop();
        const c = cnt.pop();
        const k = val.length - 1;
        val[k] = (val[k] * cnt[k] + v * c) / (cnt[k] + c);
        cnt[k] += c;
      }
    }
    let i = 0;
    for (let b = 0; b < val.length; b++) for (let c = 0; c < cnt[b]; c++, i++) x[idx[i]] = val[b] + off[i];
  }
}

function activeSet(x0, chains, terms, n, gradient) {
  let x = Float64Array.from(x0);
  const tied = chains.map(({ idx, seps }) => seps.map((sep, i) => x[idx[i + 1]] - x[idx[i]] - sep < 1e-3));
  const g = new Float64Array(n);
  for (let iter = 0; iter < 500; iter++) {
    const target = solveTied(x, chains, terms, n, tied);
    if (!target) return null;
    // Walk towards the tied optimum until a loose gap closes.
    let alpha = 1;
    let block = null;
    chains.forEach(({ idx, seps }, c) => {
      seps.forEach((sep, i) => {
        if (tied[c][i]) return;
        const now = x[idx[i + 1]] - x[idx[i]] - sep;
        const then = target[idx[i + 1]] - target[idx[i]] - sep;
        if (then < 0 && now - then > 0) {
          const a = Math.max(0, now / (now - then));
          if (a < alpha) (alpha = a), (block = [c, i]);
        }
      });
    });
    for (let i = 0; i < n; i++) x[i] += alpha * (target[i] - x[i]);
    if (block) {
      tied[block[0]][block[1]] = true;
      continue;
    }
    // At the tied optimum: release the tie that pulls hardest the wrong way.
    gradient(x, g);
    let worst = -1e-9;
    let release = null;
    chains.forEach(({ idx }, c) => {
      let lambda = 0;
      for (let i = 0; i + 1 < idx.length; i++) {
        lambda = tied[c][i] ? lambda - g[idx[i]] : 0;
        if (tied[c][i] && lambda < worst) (worst = lambda), (release = [c, i]);
      }
    });
    if (!release) return x;
    tied[release[0]][release[1]] = false;
  }
  return x;
}

/** Exact minimum with the given gaps held at their minimum (rigid groups). */
function solveTied(x, chains, terms, n, tied) {
  const group = new Int32Array(n);
  const offset = new Float64Array(n);
  let groups = 0;
  chains.forEach(({ idx, seps }, c) => {
    for (let i = 0; i < idx.length; i++) {
      if (i > 0 && tied[c][i - 1]) {
        group[idx[i]] = group[idx[i - 1]];
        offset[idx[i]] = offset[idx[i - 1]] + seps[i - 1];
      } else {
        group[idx[i]] = groups++;
        offset[idx[i]] = 0;
      }
    }
  });
  // Normal equations in group variables, with group 0 pinned (translation is free).
  const m = groups - 1;
  const pinned = x[0] - offset[0];
  const out = new Float64Array(n);
  if (m <= 0) {
    for (let i = 0; i < n; i++) out[i] = pinned + offset[i];
    return out;
  }
  const A = Array.from({ length: m }, () => new Float64Array(m + 1));
  for (const t of terms) {
    const c = new Map();
    let k = t.k;
    for (let i = 0; i < t.vars.length; i++) {
      const v = t.vars[i];
      k += t.coef[i] * offset[v];
      if (group[v] === 0) k += t.coef[i] * pinned;
      else c.set(group[v] - 1, (c.get(group[v] - 1) ?? 0) + t.coef[i]);
    }
    for (const [a, ca] of c) {
      for (const [b, cb] of c) A[a][b] += t.weight * ca * cb;
      A[a][m] -= t.weight * ca * k;
    }
  }
  const sol = gauss(A, m);
  if (!sol) return null;
  for (let i = 0; i < n; i++) out[i] = (group[i] === 0 ? pinned : sol[group[i] - 1]) + offset[i];
  return out;
}

function gauss(A, m) {
  for (let col = 0; col < m; col++) {
    let piv = col;
    for (let r = col + 1; r < m; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (Math.abs(A[piv][col]) < 1e-12) return null;
    [A[col], A[piv]] = [A[piv], A[col]];
    for (let r = 0; r < m; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      if (f === 0) continue;
      for (let c = col; c <= m; c++) A[r][c] -= f * A[col][c];
    }
  }
  return Array.from({ length: m }, (_, i) => A[i][m] / A[i][i]);
}
