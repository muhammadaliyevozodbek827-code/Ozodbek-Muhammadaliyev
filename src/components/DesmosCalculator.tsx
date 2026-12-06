import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  LineChart,
  Plus,
  RotateCcw,
  Sparkles,
  Table2,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

type CalcTab = 'graph' | 'regression' | 'scientific' | 'formulas';

interface ExprRow {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

interface KeyPoint {
  x: number;
  y: number;
  kind: 'root' | 'yintercept' | 'vertex' | 'intersection';
  label: string;
  color: string;
}

const CURVE_COLORS = ['#6C2BD9', '#0A8F5B', '#D97706', '#DC2626', '#0284C7', '#9333EA'];
const RESERVED_VARS = new Set(['x', 'y', 'e', 'pi', 'sin', 'cos', 'tan', 'sqrt', 'abs', 'log', 'ln']);

/* ---------------- SAFE MATH PARSER (NO EVAL) ---------------- */
type Token =
  | { type: 'num'; val: number }
  | { type: 'id'; val: string }
  | { type: 'op'; val: string }
  | { type: 'lp' }
  | { type: 'rp' }
  | { type: 'abs' };

function tokenize(raw: string): Token[] {
  const s = raw.replace(/\s+/g, '');
  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
        numStr += s[i];
        i += 1;
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) return [];
      tokens.push({ type: 'num', val });
      continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      let id = '';
      while (
        i < s.length &&
        ((s[i] >= 'a' && s[i] <= 'z') || (s[i] >= 'A' && s[i] <= 'Z'))
      ) {
        id += s[i].toLowerCase();
        i += 1;
      }
      // Split single-letter variables like "ax" or "mx" if not a known function/constant
      if (
        id === 'sin' ||
        id === 'cos' ||
        id === 'tan' ||
        id === 'sqrt' ||
        id === 'abs' ||
        id === 'log' ||
        id === 'ln' ||
        id === 'pi' ||
        id === 'ans'
      ) {
        tokens.push({ type: 'id', val: id });
      } else {
        for (const c of id) {
          tokens.push({ type: 'id', val: c });
        }
      }
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lp' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rp' });
      i += 1;
      continue;
    }
    if (ch === '|') {
      tokens.push({ type: 'abs' });
      i += 1;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i += 1;
      continue;
    }
    if (ch === 'π') {
      tokens.push({ type: 'id', val: 'pi' });
      i += 1;
      continue;
    }
    if (ch === '√') {
      tokens.push({ type: 'id', val: 'sqrt' });
      i += 1;
      continue;
    }
    return [];
  }

  // Convert |...| pairs to abs(...)
  const normalized: Token[] = [];
  let absOpen = false;
  for (const t of tokens) {
    if (t.type === 'abs') {
      if (!absOpen) {
        normalized.push({ type: 'id', val: 'abs' });
        normalized.push({ type: 'lp' });
        absOpen = true;
      } else {
        normalized.push({ type: 'rp' });
        absOpen = false;
      }
    } else {
      normalized.push(t);
    }
  }
  if (absOpen) return [];

  // Insert implicit multiplication: e.g. 2x, 2(, )x, )(, x(
  const withMul: Token[] = [];
  const isFn = (t: Token) =>
    t.type === 'id' && ['sin', 'cos', 'tan', 'sqrt', 'abs', 'log', 'ln'].includes(t.val);
  const endsValue = (t: Token) =>
    t.type === 'num' || t.type === 'rp' || (t.type === 'id' && !isFn(t));
  const startsValue = (t: Token) => t.type === 'num' || t.type === 'lp' || t.type === 'id';

  for (let k = 0; k < normalized.length; k += 1) {
    const cur = normalized[k];
    if (k > 0 && endsValue(normalized[k - 1]) && startsValue(cur)) {
      withMul.push({ type: 'op', val: '*' });
    }
    withMul.push(cur);
  }
  return withMul;
}

function evaluateTokens(
  tokens: Token[],
  vars: Record<string, number>,
  degMode = false,
): number | null {
  if (tokens.length === 0) return null;
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (peek()?.type === 'op' && (peek() as { type: 'op'; val: string }).val.match(/^[+-]$/)) {
      const op = (next() as { type: 'op'; val: string }).val;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseUnary();
    if (left === null) return null;
    while (peek()?.type === 'op' && (peek() as { type: 'op'; val: string }).val.match(/^[*/]$/)) {
      const op = (next() as { type: 'op'; val: string }).val;
      const right = parseUnary();
      if (right === null) return null;
      if (op === '/') {
        if (Math.abs(right) < 1e-12) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseUnary(): number | null {
    const t = peek();
    if (t?.type === 'op' && (t.val === '+' || t.val === '-')) {
      next();
      const val = parseUnary();
      if (val === null) return null;
      return t.val === '-' ? -val : val;
    }
    return parsePower();
  }

  function parsePower(): number | null {
    const base = parsePrimary();
    if (base === null) return null;
    const t = peek();
    if (t?.type === 'op' && t.val === '^') {
      next();
      const exp = parseUnary();
      if (exp === null) return null;
      const res = Math.pow(base, exp);
      return Number.isFinite(res) ? res : null;
    }
    return base;
  }

  function parsePrimary(): number | null {
    const t = peek();
    if (!t) return null;
    if (t.type === 'num') {
      next();
      return t.val;
    }
    if (t.type === 'lp') {
      next();
      const val = parseExpr();
      if (val === null || peek()?.type !== 'rp') return null;
      next();
      return val;
    }
    if (t.type === 'id') {
      next();
      if (t.val === 'pi') return Math.PI;
      if (t.val === 'e') return Math.E;
      if (['sin', 'cos', 'tan', 'sqrt', 'abs', 'log', 'ln'].includes(t.val)) {
        if (peek()?.type !== 'lp') return null;
        next();
        const arg = parseExpr();
        if (arg === null || peek()?.type !== 'rp') return null;
        next();
        const angle = degMode ? (arg * Math.PI) / 180 : arg;
        if (t.val === 'sin') return Math.sin(angle);
        if (t.val === 'cos') return Math.cos(angle);
        if (t.val === 'tan') return Math.tan(angle);
        if (t.val === 'sqrt') return arg >= 0 ? Math.sqrt(arg) : null;
        if (t.val === 'abs') return Math.abs(arg);
        if (t.val === 'log') return arg > 0 ? Math.log10(arg) : null;
        if (t.val === 'ln') return arg > 0 ? Math.log(arg) : null;
      }
      return vars[t.val] ?? 1;
    }
    return null;
  }

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
  return result;
}

interface ParsedCurve {
  id: string;
  color: string;
  kind: 'y_of_x' | 'x_const';
  tokens: Token[];
  paramNames: string[];
}

function parseEquationRow(row: ExprRow): ParsedCurve | null {
  const raw = row.expr.trim();
  if (!raw || !row.visible) return null;

  const eqIdx = raw.indexOf('=');
  let rhs = raw;
  let kind: ParsedCurve['kind'] = 'y_of_x';

  if (eqIdx >= 0) {
    const lhs = raw.slice(0, eqIdx).trim().toLowerCase();
    rhs = raw.slice(eqIdx + 1).trim();
    if (!rhs) return null;
    if (lhs === 'x') {
      kind = 'x_const';
    } else if (lhs === 'y' || /^f\s*\(\s*x\s*\)$/.test(lhs) || /^g\s*\(\s*x\s*\)$/.test(lhs)) {
      kind = 'y_of_x';
    } else {
      // Rewrite general A = B as y = (A) - (B) so roots show x-solutions!
      rhs = `(${raw.slice(0, eqIdx).trim()}) - (${rhs})`;
      kind = 'y_of_x';
    }
  }

  const tokens = tokenize(rhs);
  if (tokens.length === 0) return null;

  const paramNames: string[] = [];
  for (const t of tokens) {
    if (t.type === 'id' && !RESERVED_VARS.has(t.val) && !paramNames.includes(t.val)) {
      paramNames.push(t.val);
    }
  }

  return { id: row.id, color: row.color, kind, tokens, paramNames };
}

function formatNum(n: number): string {
  const clean = Math.abs(n) < 1e-6 ? 0 : n;
  return Number(clean.toFixed(3)).toString();
}

interface DesmosCalculatorProps {
  initialExpressions?: string[];
  compact?: boolean;
}

export function DesmosCalculator({
  initialExpressions,
  compact = false,
}: DesmosCalculatorProps) {
  const [tab, setTab] = useState<CalcTab>('graph');
  const [rows, setRows] = useState<ExprRow[]>(() => {
    const seed =
      initialExpressions && initialExpressions.length > 0
        ? initialExpressions
        : ['y = 2x + 1', 'y = x^2 - 4x + 3'];
    return seed.map((expr, idx) => ({
      id: `expr-${idx}-${Date.now()}`,
      expr,
      color: CURVE_COLORS[idx % CURVE_COLORS.length],
      visible: true,
    }));
  });

  const [params, setParams] = useState<Record<string, number>>({
    a: 1,
    b: 0,
    c: 0,
    k: 2,
    m: 1,
  });

  const [viewport, setViewport] = useState({ cx: 0, cy: 0, scale: 34 }); // px per unit
  const [selectedPoint, setSelectedPoint] = useState<KeyPoint | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ dragging: boolean; x: number; y: number; cx: number; cy: number }>({
    dragging: false,
    x: 0,
    y: 0,
    cx: 0,
    cy: 0,
  });

  // Regression table state
  const [tablePoints, setTablePoints] = useState<{ x: string; y: string }[]>([
    { x: '1', y: '3' },
    { x: '2', y: '5' },
    { x: '3', y: '7' },
    { x: '4', y: '9' },
  ]);
  const [regMode, setRegMode] = useState<'linear' | 'quadratic'>('linear');

  // Scientific calculator state
  const [sciInput, setSciInput] = useState('sqrt(144) + 3^2');
  const [sciHistory, setSciHistory] = useState<{ expr: string; result: string }[]>([]);
  const [degMode, setDegMode] = useState(true);
  const [lastAns, setLastAns] = useState(0);

  useEffect(() => {
    if (!initialExpressions || initialExpressions.length === 0) return;
    setRows(
      initialExpressions.map((expr, idx) => ({
        id: `preset-${idx}-${Date.now()}`,
        expr,
        color: CURVE_COLORS[idx % CURVE_COLORS.length],
        visible: true,
      })),
    );
    setSelectedPoint(null);
    setTab('graph');
  }, [initialExpressions]);

  const parsedCurves = useMemo(
    () => rows.map(parseEquationRow).filter((c): c is ParsedCurve => c !== null),
    [rows],
  );

  const activeParamNames = useMemo(() => {
    const names = new Set<string>();
    parsedCurves.forEach((c) => c.paramNames.forEach((p) => names.add(p)));
    return Array.from(names);
  }, [parsedCurves]);

  const validTablePoints = useMemo(() => {
    return tablePoints
      .map((p) => ({ x: Number(p.x), y: Number(p.y) }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  }, [tablePoints]);

  const regressionModel = useMemo(() => {
    const pts = validTablePoints;
    if (pts.length < 2) return null;
    const n = pts.length;
    const sx = pts.reduce((a, p) => a + p.x, 0);
    const sy = pts.reduce((a, p) => a + p.y, 0);
    const sxx = pts.reduce((a, p) => a + p.x * p.x, 0);
    const sxy = pts.reduce((a, p) => a + p.x * p.y, 0);
    const denom = n * sxx - sx * sx;
    if (Math.abs(denom) < 1e-12) return null;

    const m = (n * sxy - sx * sy) / denom;
    const b = (sy - m * sx) / n;
    const meanY = sy / n;
    const ssTot = pts.reduce((a, p) => a + (p.y - meanY) ** 2, 0);
    const ssRes = pts.reduce((a, p) => a + (p.y - (m * p.x + b)) ** 2, 0);
    const r2 = ssTot > 1e-12 ? 1 - ssRes / ssTot : 1;

    // Quadratic regression if >= 3 points
    let quad: { a: number; b: number; c: number; r2: number } | null = null;
    if (pts.length >= 3) {
      const sx2 = sxx;
      const sx3 = pts.reduce((a, p) => a + p.x ** 3, 0);
      const sx4 = pts.reduce((a, p) => a + p.x ** 4, 0);
      const sx2y = pts.reduce((a, p) => a + p.x * p.x * p.y, 0);
      // Solve 3x3 system via Gaussian elimination
      const mat = [
        [sx4, sx3, sx2, sx2y],
        [sx3, sx2, sx, sxy],
        [sx2, sx, n, sy],
      ];
      for (let col = 0; col < 3; col += 1) {
        let pivot = col;
        for (let r = col + 1; r < 3; r += 1) {
          if (Math.abs(mat[r][col]) > Math.abs(mat[pivot][col])) pivot = r;
        }
        [mat[col], mat[pivot]] = [mat[pivot], mat[col]];
        if (Math.abs(mat[col][col]) < 1e-12) break;
        const div = mat[col][col];
        for (let j = col; j < 4; j += 1) mat[col][j] /= div;
        for (let r = 0; r < 3; r += 1) {
          if (r === col) continue;
          const factor = mat[r][col];
          for (let j = col; j < 4; j += 1) mat[r][j] -= factor * mat[col][j];
        }
      }
      const qa = mat[0][3];
      const qb = mat[1][3];
      const qc = mat[2][3];
      if (Number.isFinite(qa) && Number.isFinite(qb) && Number.isFinite(qc)) {
        const qRes = pts.reduce((a, p) => a + (p.y - (qa * p.x * p.x + qb * p.x + qc)) ** 2, 0);
        const qr2 = ssTot > 1e-12 ? 1 - qRes / ssTot : 1;
        quad = { a: qa, b: qb, c: qc, r2: qr2 };
      }
    }

    return { linear: { m, b, r2 }, quad };
  }, [validTablePoints]);

  const evalCurve = useCallback(
    (curve: ParsedCurve, xVal: number): number | null => {
      return evaluateTokens(curve.tokens, { ...params, x: xVal }, false);
    },
    [params],
  );

  // Compute key points (roots, y-intercepts, extrema, intersections) inside visible range
  const keyPoints = useMemo(() => {
    const pts: KeyPoint[] = [];
    const xMin = viewport.cx - 9;
    const xMax = viewport.cx + 9;
    const steps = 180;
    const dx = (xMax - xMin) / steps;

    for (const c of parsedCurves) {
      if (c.kind !== 'y_of_x') continue;
      // Y-intercept
      const y0 = evalCurve(c, 0);
      if (y0 !== null && Math.abs(y0) < 100) {
        pts.push({
          x: 0,
          y: y0,
          kind: 'yintercept',
          label: `Y-kesishish: (0, ${formatNum(y0)})`,
          color: c.color,
        });
      }

      // Roots + local extrema
      let prevX = xMin;
      let prevY = evalCurve(c, prevX);
      let prevSlope: number | null = null;
      for (let i = 1; i <= steps; i += 1) {
        const curX = xMin + i * dx;
        const curY = evalCurve(c, curX);
        if (prevY !== null && curY !== null) {
          if (Math.abs(curY) < 1e-4) {
            pts.push({
              x: curX,
              y: 0,
              kind: 'root',
              label: `Ildiz: (${formatNum(curX)}, 0)`,
              color: c.color,
            });
          } else if (prevY * curY < 0 && Math.abs(curY - prevY) < 25) {
            // Bisection
            let a = prevX;
            let b = curX;
            let fa = prevY;
            for (let k = 0; k < 18; k += 1) {
              const mid = (a + b) / 2;
              const fm = evalCurve(c, mid);
              if (fm === null) break;
              if (fa * fm <= 0) {
                b = mid;
              } else {
                a = mid;
                fa = fm;
              }
            }
            const rx = (a + b) / 2;
            pts.push({
              x: rx,
              y: 0,
              kind: 'root',
              label: `Ildiz: (${formatNum(rx)}, 0)`,
              color: c.color,
            });
          }

          const slope = curY - prevY;
          if (prevSlope !== null && prevSlope * slope < 0 && Math.abs(slope) < 10) {
            const vx = prevX;
            const vy = prevY;
            pts.push({
              x: vx,
              y: vy,
              kind: 'vertex',
              label: `Ekstremum: (${formatNum(vx)}, ${formatNum(vy)})`,
              color: c.color,
            });
          }
          prevSlope = slope;
        }
        prevX = curX;
        prevY = curY;
      }
    }

    // Pairwise intersections
    for (let i = 0; i < parsedCurves.length; i += 1) {
      for (let j = i + 1; j < parsedCurves.length; j += 1) {
        const c1 = parsedCurves[i];
        const c2 = parsedCurves[j];
        if (c1.kind !== 'y_of_x' || c2.kind !== 'y_of_x') continue;
        let prevX = xMin;
        let prevD: number | null = null;
        for (let s = 0; s <= steps; s += 1) {
          const x = xMin + s * dx;
          const y1 = evalCurve(c1, x);
          const y2 = evalCurve(c2, x);
          const d = y1 !== null && y2 !== null ? y1 - y2 : null;
          if (prevD !== null && d !== null && prevD * d <= 0 && Math.abs(d - prevD) < 25) {
            let a = prevX;
            let b = x;
            let fa = prevD;
            for (let k = 0; k < 18; k += 1) {
              const mid = (a + b) / 2;
              const m1 = evalCurve(c1, mid);
              const m2 = evalCurve(c2, mid);
              if (m1 === null || m2 === null) break;
              const fm = m1 - m2;
              if (fa * fm <= 0) {
                b = mid;
              } else {
                a = mid;
                fa = fm;
              }
            }
            const ix = (a + b) / 2;
            const iy = evalCurve(c1, ix);
            if (iy !== null && Math.abs(iy) < 100) {
              pts.push({
                x: ix,
                y: iy,
                kind: 'intersection',
                label: `Kesishish: (${formatNum(ix)}, ${formatNum(iy)})`,
                color: '#150f26',
              });
            }
          }
          prevX = x;
          prevD = d;
        }
      }
    }

    // Deduplicate nearby points
    const unique: KeyPoint[] = [];
    for (const p of pts) {
      if (!unique.some((u) => Math.hypot(u.x - p.x, u.y - p.y) < 0.08)) {
        unique.push(p);
      }
    }
    return unique.slice(0, 30);
  }, [parsedCurves, viewport.cx, evalCurve]);

  // Draw graph on Canvas
  useEffect(() => {
    if (tab !== 'graph' && tab !== 'regression') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(240, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const toScreenX = (x: number) => w / 2 + (x - viewport.cx) * viewport.scale;
    const toScreenY = (y: number) => h / 2 - (y - viewport.cy) * viewport.scale;
    const toWorldX = (sx: number) => viewport.cx + (sx - w / 2) / viewport.scale;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Determine adaptive grid step
    const rawStep = 60 / viewport.scale;
    const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / pow10;
    const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * pow10;

    const startX = Math.floor(toWorldX(0) / step) * step;
    const endX = Math.ceil(toWorldX(w) / step) * step;
    const startY = Math.floor((viewport.cy - h / (2 * viewport.scale)) / step) * step;
    const endY = Math.ceil((viewport.cy + h / (2 * viewport.scale)) / step) * step;

    // Minor grid
    ctx.strokeStyle = '#F1EFF7';
    ctx.lineWidth = 1;
    const minor = step / 4;
    for (let x = startX; x <= endX; x += minor) {
      const sx = toScreenX(x);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
    for (let y = startY; y <= endY; y += minor) {
      const sy = toScreenY(y);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }

    // Major grid
    ctx.strokeStyle = '#DFDAEE';
    ctx.lineWidth = 1;
    for (let x = startX; x <= endX; x += step) {
      const sx = toScreenX(x);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
    for (let y = startY; y <= endY; y += step) {
      const sy = toScreenY(y);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }

    // Axes
    const axX = toScreenX(0);
    const axY = toScreenY(0);
    ctx.strokeStyle = '#332C4A';
    ctx.lineWidth = 1.6;
    if (axX >= 0 && axX <= w) {
      ctx.beginPath();
      ctx.moveTo(axX, 0);
      ctx.lineTo(axX, h);
      ctx.stroke();
    }
    if (axY >= 0 && axY <= h) {
      ctx.beginPath();
      ctx.moveTo(0, axY);
      ctx.lineTo(w, axY);
      ctx.stroke();
    }

    // Axis Labels
    ctx.fillStyle = '#5B5374';
    ctx.font = '600 11px monospace';
    for (let x = startX; x <= endX; x += step) {
      if (Math.abs(x) < 1e-6) continue;
      const sx = toScreenX(x);
      const labelY = Math.min(Math.max(axY + 14, 14), h - 6);
      ctx.fillText(formatNum(x), sx + 3, labelY);
    }
    for (let y = startY; y <= endY; y += step) {
      if (Math.abs(y) < 1e-6) continue;
      const sy = toScreenY(y);
      const labelX = Math.min(Math.max(axX + 6, 6), w - 34);
      ctx.fillText(formatNum(y), labelX, sy - 4);
    }

    if (tab === 'graph') {
      // Plot curves
      for (const curve of parsedCurves) {
        ctx.strokeStyle = curve.color;
        ctx.lineWidth = 2.6;
        if (curve.kind === 'x_const') {
          const xv = evaluateTokens(curve.tokens, params, false);
          if (xv !== null) {
            const sx = toScreenX(xv);
            ctx.beginPath();
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, h);
            ctx.stroke();
          }
          continue;
        }

        ctx.beginPath();
        let penDown = false;
        let prevSy: number | null = null;
        for (let px = 0; px <= w; px += 1.5) {
          const x = toWorldX(px);
          const y = evalCurve(curve, x);
          if (y === null || Math.abs(y) > 1000) {
            penDown = false;
            prevSy = null;
            continue;
          }
          const sy = toScreenY(y);
          if (prevSy !== null && Math.abs(sy - prevSy) > h * 0.9) {
            penDown = false;
          }
          if (!penDown) {
            ctx.moveTo(px, sy);
            penDown = true;
          } else {
            ctx.lineTo(px, sy);
          }
          prevSy = sy;
        }
        ctx.stroke();
      }

      // Draw key points
      for (const pt of keyPoints) {
        const sx = toScreenX(pt.x);
        const sy = toScreenY(pt.y);
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        const isSel =
          selectedPoint &&
          Math.abs(selectedPoint.x - pt.x) < 1e-4 &&
          Math.abs(selectedPoint.y - pt.y) < 1e-4;
        ctx.fillStyle = isSel ? '#6C2BD9' : '#94A3B8';
        ctx.beginPath();
        ctx.arc(sx, sy, isSel ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (tab === 'regression') {
      // Draw regression curve
      if (regressionModel) {
        ctx.strokeStyle = '#6C2BD9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        let pen = false;
        for (let px = 0; px <= w; px += 2) {
          const x = toWorldX(px);
          const y =
            regMode === 'quadratic' && regressionModel.quad
              ? regressionModel.quad.a * x * x +
                regressionModel.quad.b * x +
                regressionModel.quad.c
              : regressionModel.linear.m * x + regressionModel.linear.b;
          const sy = toScreenY(y);
          if (!pen) {
            ctx.moveTo(px, sy);
            pen = true;
          } else {
            ctx.lineTo(px, sy);
          }
        }
        ctx.stroke();
      }

      // Draw scatter points
      for (const pt of validTablePoints) {
        const sx = toScreenX(pt.x);
        const sy = toScreenY(pt.y);
        ctx.fillStyle = '#0A8F5B';
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }, [tab, viewport, parsedCurves, keyPoints, selectedPoint, params, evalCurve, validTablePoints, regressionModel, regMode]);

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (tab !== 'graph') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const w = rect.width;
    const h = rect.height;

    let best: KeyPoint | null = null;
    let bestDist = 18;
    for (const pt of keyPoints) {
      const sx = w / 2 + (pt.x - viewport.cx) * viewport.scale;
      const sy = h / 2 - (pt.y - viewport.cy) * viewport.scale;
      const d = Math.hypot(mx - sx, my - sy);
      if (d < bestDist) {
        bestDist = d;
        best = pt;
      }
    }
    setSelectedPoint(best);
  }

  function applyPreset(exprs: string[]) {
    setRows(
      exprs.map((expr, idx) => ({
        id: `pre-${idx}-${Date.now()}`,
        expr,
        color: CURVE_COLORS[idx % CURVE_COLORS.length],
        visible: true,
      })),
    );
    setSelectedPoint(null);
    setViewport({ cx: 0, cy: 0, scale: 34 });
  }

  function evaluateScientific() {
    const tokens = tokenize(sciInput);
    const val = evaluateTokens(tokens, { ans: lastAns }, degMode);
    if (val === null) {
      setSciHistory((prev) => [{ expr: sciInput, result: 'Xato ifoda' }, ...prev.slice(0, 7)]);
      return;
    }
    setLastAns(val);
    setSciHistory((prev) => [{ expr: sciInput, result: formatNum(val) }, ...prev.slice(0, 7)]);
  }

  return (
    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] overflow-hidden">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--line)] bg-[var(--bg)]">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-[10px] bg-[var(--brand)] text-white grid place-items-center shrink-0">
            <LineChart className="w-4 h-4" />
          </span>
          <div>
            <b className="text-sm block leading-tight">Bluebook Desmos Lab</b>
            <span className="text-[11px] text-[var(--muted)]">
              Grafik · Regressiya · Ilmiy kalkulyator
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--surface)] border border-[var(--line)] rounded-[12px]">
          {(
            [
              ['graph', 'Grafik', LineChart],
              ['regression', 'Jadval & Regressiya', Table2],
              ['scientific', 'Ilmiy', Calculator],
              ['formulas', 'SAT Formulalar', BookOpen],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-bold transition whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-[var(--brand)] text-[var(--on)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* GRAPHING & REGRESSION WORKSPACE */}
      {(tab === 'graph' || tab === 'regression') && (
        <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-[340px_1fr]'}`}>
          {/* Left Panel: Expressions or Regression Table */}
          <div className="border-b lg:border-b-0 lg:border-r border-[var(--line)] p-4 grid gap-3 content-start bg-[var(--surface)]">
            {tab === 'graph' ? (
              <>
                <div className="flex items-center justify-between">
                  <b className="text-xs text-[var(--muted)] uppercase tracking-wider">
                    Funksiyalar va Tenglamalar
                  </b>
                  <button
                    type="button"
                    onClick={() =>
                      setRows((prev) =>
                        prev.length >= 6
                          ? prev
                          : [
                              ...prev,
                              {
                                id: `r-${Date.now()}`,
                                expr: '',
                                color: CURVE_COLORS[prev.length % CURVE_COLORS.length],
                                visible: true,
                              },
                            ],
                      )
                    }
                    className="px-2.5 py-1 rounded-[8px] bg-[var(--tint)] text-[var(--brand)] text-xs font-bold flex items-center gap-1 hover:brightness-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Qo‘shish</span>
                  </button>
                </div>

                <div className="grid gap-2">
                  {rows.map((row, idx) => (
                    <div
                      key={row.id}
                      className="flex items-center gap-2 border border-[var(--line)] rounded-[12px] p-2 bg-[var(--bg)]"
                    >
                      <button
                        type="button"
                        title="Ko‘rsatish/Yashirish"
                        onClick={() =>
                          setRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, visible: !r.visible } : r)),
                          )
                        }
                        className="w-5 h-5 rounded-full shrink-0 border-2 transition"
                        style={{
                          backgroundColor: row.visible ? row.color : 'transparent',
                          borderColor: row.color,
                        }}
                      />
                      <input
                        type="text"
                        value={row.expr}
                        placeholder={`y = ... (${idx + 1})`}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, expr: e.target.value } : r)),
                          )
                        }
                        className="flex-1 min-w-0 bg-transparent text-[var(--ink)] font-mono text-sm font-semibold focus:outline-none"
                      />
                      {rows.length > 1 && (
                        <button
                          type="button"
                          aria-label="O‘chirish"
                          onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                          className="p-1 text-[var(--muted)] hover:text-[var(--err)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Parameter Sliders */}
                {activeParamNames.length > 0 && (
                  <div className="border border-[var(--line)] rounded-[12px] p-3 bg-[var(--bg)] grid gap-2.5">
                    <b className="text-xs text-[var(--brand)]">Parametr slayderlari</b>
                    {activeParamNames.map((name) => {
                      const val = params[name] ?? 1;
                      return (
                        <div key={name} className="grid gap-1">
                          <div className="flex justify-between text-xs font-mono font-bold">
                            <span>{name}</span>
                            <span className="tabular-nums text-[var(--brand)]">{val.toFixed(1)}</span>
                          </div>
                          <input
                            type="range"
                            min={-10}
                            max={10}
                            step={0.5}
                            value={val}
                            onChange={(e) =>
                              setParams((prev) => ({ ...prev, [name]: Number(e.target.value) }))
                            }
                            className="w-full accent-[var(--brand)]"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Quick MasterSAT Presets */}
                <div className="pt-2 border-t border-[var(--line)] grid gap-1.5">
                  <span className="text-[11px] font-bold text-[var(--muted)] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[var(--brand)]" />
                    SAT Desmos misollari
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyPreset(['y = 2x + 1', 'y = -x + 7'])}
                      className="px-2.5 py-1 rounded-[8px] border border-[var(--line)] text-[11px] font-bold hover:bg-[var(--tint)]"
                    >
                      Sistema kesishishi
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(['y = x^2 - 4x + 3'])}
                      className="px-2.5 py-1 rounded-[8px] border border-[var(--line)] text-[11px] font-bold hover:bg-[var(--tint)]"
                    >
                      Parabola &amp; Ildizlar
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(['y = a*x^2 - 4x + 2', 'y = 1'])}
                      className="px-2.5 py-1 rounded-[8px] border border-[var(--line)] text-[11px] font-bold hover:bg-[var(--tint)]"
                    >
                      Parametr (Slider)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(['y = |2x - 4|', 'y = 6'])}
                      className="px-2.5 py-1 rounded-[8px] border border-[var(--line)] text-[11px] font-bold hover:bg-[var(--tint)]"
                    >
                      Modul tenglama
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* REGRESSION TABLE PANEL */
              <>
                <div className="flex items-center justify-between">
                  <b className="text-xs text-[var(--muted)] uppercase tracking-wider">
                    Jadval (x₁, y₁)
                  </b>
                  <button
                    type="button"
                    onClick={() => setTablePoints((prev) => [...prev, { x: '', y: '' }])}
                    className="px-2.5 py-1 rounded-[8px] bg-[var(--tint)] text-[var(--brand)] text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Qator</span>
                  </button>
                </div>

                <div className="grid gap-1.5">
                  <div className="grid grid-cols-[1fr_1fr_28px] gap-2 text-xs font-bold text-[var(--muted)] px-1">
                    <span>x₁</span>
                    <span>y₁</span>
                    <span />
                  </div>
                  {tablePoints.map((pt, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1fr_28px] gap-2 items-center">
                      <input
                        type="number"
                        value={pt.x}
                        onChange={(e) =>
                          setTablePoints((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, x: e.target.value } : row)),
                          )
                        }
                        className="bg-[var(--bg)] border border-[var(--line)] rounded-[8px] px-2.5 py-1.5 text-sm font-mono tabular-nums"
                      />
                      <input
                        type="number"
                        value={pt.y}
                        onChange={(e) =>
                          setTablePoints((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, y: e.target.value } : row)),
                          )
                        }
                        className="bg-[var(--bg)] border border-[var(--line)] rounded-[8px] px-2.5 py-1.5 text-sm font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setTablePoints((prev) =>
                            prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev,
                          )
                        }
                        className="p-1 text-[var(--muted)] hover:text-[var(--err)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setRegMode('linear')}
                    className={`flex-1 py-1.5 rounded-[8px] text-xs font-bold border ${
                      regMode === 'linear'
                        ? 'bg-[var(--brand)] text-white border-[var(--brand)]'
                        : 'border-[var(--line)]'
                    }`}
                  >
                    y₁ ~ mx₁ + b
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegMode('quadratic')}
                    className={`flex-1 py-1.5 rounded-[8px] text-xs font-bold border ${
                      regMode === 'quadratic'
                        ? 'bg-[var(--brand)] text-white border-[var(--brand)]'
                        : 'border-[var(--line)]'
                    }`}
                  >
                    y₁ ~ ax₁² + bx₁ + c
                  </button>
                </div>

                {regressionModel && (
                  <div className="rounded-[12px] border border-[var(--brand)]/30 bg-[var(--tint)] p-3 text-xs font-mono grid gap-1">
                    {regMode === 'linear' ? (
                      <>
                        <b>
                          y = {formatNum(regressionModel.linear.m)}x +{' '}
                          {formatNum(regressionModel.linear.b)}
                        </b>
                        <span>
                          m = {formatNum(regressionModel.linear.m)}, b ={' '}
                          {formatNum(regressionModel.linear.b)}
                        </span>
                        <span>R² = {regressionModel.linear.r2.toFixed(4)}</span>
                      </>
                    ) : regressionModel.quad ? (
                      <>
                        <b>
                          y = {formatNum(regressionModel.quad.a)}x² +{' '}
                          {formatNum(regressionModel.quad.b)}x +{' '}
                          {formatNum(regressionModel.quad.c)}
                        </b>
                        <span>R² = {regressionModel.quad.r2.toFixed(4)}</span>
                      </>
                    ) : (
                      <span>Kvadratik regressiya uchun kamida 3 ta nuqta kiriting.</span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Panel: Interactive Coordinate Canvas */}
          <div className="relative bg-white min-h-[340px] sm:min-h-[400px]">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              onMouseDown={(e) => {
                dragRef.current = {
                  dragging: true,
                  x: e.clientX,
                  y: e.clientY,
                  cx: viewport.cx,
                  cy: viewport.cy,
                };
              }}
              onMouseMove={(e) => {
                if (!dragRef.current.dragging) return;
                const dx = (e.clientX - dragRef.current.x) / viewport.scale;
                const dy = (e.clientY - dragRef.current.y) / viewport.scale;
                setViewport((v) => ({
                  ...v,
                  cx: dragRef.current.cx - dx,
                  cy: dragRef.current.cy + dy,
                }));
              }}
              onMouseUp={() => {
                dragRef.current.dragging = false;
              }}
              onMouseLeave={() => {
                dragRef.current.dragging = false;
              }}
              className="w-full h-full block cursor-grab active:cursor-grabbing"
              style={{ minHeight: compact ? '300px' : '400px' }}
            />

            {/* Zoom & Reset Controls */}
            <div className="absolute right-3 top-3 flex flex-col gap-1.5 bg-white/95 border border-[#DFDAEE] rounded-[12px] p-1.5 shadow-sm">
              <button
                type="button"
                aria-label="Yaqinlashtirish"
                onClick={() => setViewport((v) => ({ ...v, scale: Math.min(120, v.scale * 1.25) }))}
                className="w-8 h-8 rounded-[8px] grid place-items-center text-[#150F26] hover:bg-[#F0ECFA]"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Uzoqlashtirish"
                onClick={() => setViewport((v) => ({ ...v, scale: Math.max(10, v.scale / 1.25) }))}
                className="w-8 h-8 rounded-[8px] grid place-items-center text-[#150F26] hover:bg-[#F0ECFA]"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Markazga qaytarish"
                onClick={() => setViewport({ cx: 0, cy: 0, scale: 34 })}
                className="w-8 h-8 rounded-[8px] grid place-items-center text-[#150F26] hover:bg-[#F0ECFA]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Selected Key Point Readout */}
            {selectedPoint && (
              <div className="absolute left-3 bottom-3 bg-[#150F26] text-white px-3 py-1.5 rounded-[10px] text-xs font-mono font-bold shadow">
                {selectedPoint.label}
              </div>
            )}
            {!selectedPoint && tab === 'graph' && keyPoints.length > 0 && (
              <div className="absolute left-3 bottom-3 bg-white/95 border border-[#DFDAEE] text-[#5B5374] px-3 py-1.5 rounded-[10px] text-[11px] font-semibold">
                Kulrang nuqtani bosing — ildiz, vertex yoki kesishish koordinatasini ko‘rasiz
              </div>
            )}
          </div>
        </div>
      )}

      {/* SCIENTIFIC CALCULATOR */}
      {tab === 'scientific' && (
        <div className="p-5 grid gap-4 max-w-[560px]">
          <div className="flex items-center justify-between gap-2">
            <b className="text-sm">Ilmiy Kalkulyator</b>
            <button
              type="button"
              onClick={() => setDegMode((d) => !d)}
              className="px-3 py-1 rounded-[8px] bg-[var(--tint)] text-[var(--brand)] text-xs font-extrabold"
            >
              {degMode ? 'DEG (Gradus)' : 'RAD (Radian)'}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={sciInput}
              onChange={(e) => setSciInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') evaluateScientific();
              }}
              placeholder="Masalan: (3^2 + 4^2)^(1/2) yoki sin(30)"
              className="flex-1 bg-[var(--bg)] text-[var(--ink)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5 font-mono text-sm font-bold"
            />
            <button
              type="button"
              onClick={evaluateScientific}
              className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-extrabold text-sm"
            >
              = Hisoblash
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[
              'sin(',
              'cos(',
              'tan(',
              'sqrt(',
              'abs(',
              'log(',
              'ln(',
              '^2',
              '^',
              'pi',
              '7',
              '8',
              '9',
              '/',
              '(',
              '4',
              '5',
              '6',
              '*',
              ')',
              '1',
              '2',
              '3',
              '-',
              'ans',
              '0',
              '.',
              '+',
              'C',
              '=',
            ].map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'C') setSciInput('');
                  else if (key === '=') evaluateScientific();
                  else setSciInput((prev) => prev + key);
                }}
                className={`py-2.5 rounded-[10px] font-mono font-bold text-sm border transition ${
                  key === '='
                    ? 'bg-[var(--brand)] text-white border-[var(--brand)]'
                    : 'bg-[var(--bg)] border-[var(--line)] hover:bg-[var(--tint)]'
                }`}
              >
                {key}
              </button>
            ))}
          </div>

          {sciHistory.length > 0 && (
            <div className="border-t border-[var(--line)] pt-3 grid gap-1.5">
              {sciHistory.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs font-mono bg-[var(--bg)] border border-[var(--line)] rounded-[10px] px-3 py-2"
                >
                  <span className="text-[var(--muted)] truncate">{item.expr}</span>
                  <b className="text-[var(--brand)] tabular-nums">= {item.result}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SAT REFERENCE SHEET */}
      {tab === 'formulas' && (
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--bg)] p-4">
            <b className="block text-[var(--brand)] mb-2">Geometriya va Hajmlar (SAT Reference)</b>
            <ul className="grid gap-1.5 m-0 pl-4 list-disc text-xs sm:text-sm font-mono">
              <li>Aylana yuzi: A = πr² · Uzunligi: C = 2πr</li>
              <li>To‘g‘ri burchakli uchburchak: a² + b² = c²</li>
              <li>30°-60°-90° uchburchak: x, x√3, 2x</li>
              <li>45°-45°-90° uchburchak: s, s, s√2</li>
              <li>Silindr hajmi: V = πr²h · Konus: V = (1/3)πr²h</li>
              <li>Shar hajmi: V = (4/3)πr³ · Piramida: V = (1/3)lwh</li>
            </ul>
          </div>
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--bg)] p-4">
            <b className="block text-[var(--brand)] mb-2">Algebra va Trigonometriya Lifehacklari</b>
            <ul className="grid gap-1.5 m-0 pl-4 list-disc text-xs sm:text-sm font-mono">
              <li>Kvadrat formula: x = (-b ± √(b² - 4ac)) / 2a</li>
              <li>Diskriminant D = b² - 4ac (D &gt; 0: 2 ta, D = 0: 1 ta, D &lt; 0: 0 ta)</li>
              <li>Ildizlar yig‘indisi: -b/a · Ko‘paytmasi: c/a</li>
              <li>Parabola uchi (Vertex): h = -b / (2a)</li>
              <li>sin(A) = cos(90° - A) (to‘ldiruvchi burchaklar)</li>
              <li>Aylana tenglamasi: (x - h)² + (y - k)² = r²</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
