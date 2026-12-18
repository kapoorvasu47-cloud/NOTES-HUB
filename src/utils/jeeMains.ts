export type JeeSubject = 'physics' | 'chemistry' | 'maths' | 'constants';

export interface JeeFormulaCard {
  id: string;
  subject: JeeSubject;
  chapter: string;
  weightage: 'High Yield' | 'Core' | 'Essential';
  formulas: string[];
}

export interface JeeExamPreset {
  id: string;
  label: string;
  durationSec: number;
  mode: 'countdown' | 'stopwatch';
  description: string;
}

export interface JeeScoreState {
  correct: number;
  wrong: number;
  skipped: number;
}

export interface JeeTagPreset {
  id: string;
  label: string;
  color: string;
}

export const JEE_EXAM_PRESETS: JeeExamPreset[] = [
  {
    id: 'full-mock',
    label: 'Full Mock (3h)',
    durationSec: 180 * 60,
    mode: 'countdown',
    description: 'NTA JEE Main full 3-hour paper simulation',
  },
  {
    id: 'subject-sprint',
    label: '1-Subject (1h)',
    durationSec: 60 * 60,
    mode: 'countdown',
    description: 'Single-subject timed practice (Phy / Chem / Math)',
  },
  {
    id: 'pyq-set',
    label: 'PYQ Set (30m)',
    durationSec: 30 * 60,
    mode: 'countdown',
    description: '15–20 Previous Year Questions speed drill',
  },
  {
    id: 'stopwatch',
    label: 'Free Stopwatch',
    durationSec: 0,
    mode: 'stopwatch',
    description: 'Track time spent while solving chapter exercises',
  },
];

export const JEE_TAG_PRESETS: JeeTagPreset[] = [
  { id: 'pyq', label: 'PYQ Must Revise', color: '#FEF08A' },
  { id: 'concept', label: 'Concept Gap', color: '#BFDBFE' },
  { id: 'silly', label: 'Silly Mistake (-1)', color: '#FECACA' },
  { id: 'formula', label: 'Key Formula', color: '#BBF7D0' },
];

export const JEE_FORMULA_BANK: JeeFormulaCard[] = [
  {
    id: 'phy-electrostatics',
    subject: 'physics',
    chapter: 'Electrostatics & Capacitance',
    weightage: 'High Yield',
    formulas: [
      'F = k·q₁q₂ / r²   (k = 1 / 4πε₀ ≈ 9×10⁹ N·m²/C²)',
      'Gauss Law: ∮ E·dA = q_in / ε₀',
      'Potential due to dipole: V = (k·p·cosθ) / r²',
      'Capacitor Energy: U = ½CV² = Q²/(2C) = ½QV',
      'Parallel Plate w/ Dielectric: C = Kε₀A / d',
    ],
  },
  {
    id: 'phy-current-mag',
    subject: 'physics',
    chapter: 'Current, Magnetism & EMI',
    weightage: 'High Yield',
    formulas: [
      'Drift Velocity: v_d = I / (n·e·A)   |   R = ρL / A',
      'Biot-Savart: dB = (μ₀/4π) · (I dl × r̂) / r²',
      'Solenoid Field: B = μ₀·n·I   |   Wire: B = μ₀I / (2πr)',
      'Lorentz Force: F = q(E + v × B)   |   R = mv / (qB)',
      'Faraday Law: ε = -dΦ/dt   |   Motional EMF: ε = B·l·v',
    ],
  },
  {
    id: 'phy-mechanics',
    subject: 'physics',
    chapter: 'Rotational Motion & Gravitation',
    weightage: 'High Yield',
    formulas: [
      'Torque & Angular Momentum: τ = Iα = dL/dt   |   L = r × p',
      'Parallel Axis Theorem: I = I_cm + M·d²',
      'Rolling on Incline: a = g·sinθ / (1 + I/(MR²))',
      'Orbital Speed: v₀ = √(GM/r)   |   Escape: v_e = √(2GM/R)',
      'Gravitational Potential Inside Sphere: V = -GM(3R² - r²)/(2R³)',
    ],
  },
  {
    id: 'phy-thermo-optics',
    subject: 'physics',
    chapter: 'Thermodynamics, KTG & Optics',
    weightage: 'High Yield',
    formulas: [
      'First Law: ΔQ = ΔU + ΔW   |   C_p - C_v = R',
      'RMS Speed: v_rms = √(3RT/M)   |   PV^γ = const (Adiabatic)',
      'Carnot Efficiency: η = 1 - T_c / T_h',
      'Lens Maker: 1/f = (μ - 1)(1/R₁ - 1/R₂)',
      'YDSE Fringe Width: β = λD / d   |   Path Diff Δx = d·sinθ',
    ],
  },
  {
    id: 'phy-modern',
    subject: 'physics',
    chapter: 'Modern Physics & Semiconductors',
    weightage: 'High Yield',
    formulas: [
      'Photoelectric Eqn: K_max = hν - φ = hc/λ - φ',
      'de Broglie Wavelength: λ = h / p = 12.27 / √V  Å (electrons)',
      'Bohr Radius & Energy: r_n = 0.529·n²/Z Å   |   E_n = -13.6·Z²/n² eV',
      'Radioactive Decay: N = N₀·e^(-λt)   |   t₁/₂ = ln(2)/λ',
      'Binding Energy: ΔE = Δm·931.5 MeV',
    ],
  },
  {
    id: 'chem-physical',
    subject: 'chemistry',
    chapter: 'Thermodynamics, Equilibrium & Kinetics',
    weightage: 'High Yield',
    formulas: [
      'Gibbs Energy: ΔG = ΔH - TΔS = -RT ln(K_eq) = -nFE°_cell',
      'Nernst Eqn (298K): E = E° - (0.0591/n) log₁₀(Q)',
      'First Order Kinetics: k = (2.303/t) log([A]₀/[A])   |   t₁/₂ = 0.693/k',
      'Arrhenius Eqn: k = A·e^(-E_a / RT)',
      'Colligative: ΔT_b = i·K_b·m   |   π = i·C·R·T',
    ],
  },
  {
    id: 'chem-atomic-bonding',
    subject: 'chemistry',
    chapter: 'Atomic Structure & Chemical Bonding',
    weightage: 'Core',
    formulas: [
      'Heisenberg: Δx · Δp ≥ h / (4π)',
      'Radial Nodes = n - l - 1   |   Angular Nodes = l',
      'Bond Order = ½ (N_b - N_a)   |   μ = q · d (Debye)',
      'VSEPR Hybridization: H = ½ (V + M - C + A)',
      'CFSE Octahedral: Δ_o = (-0.4·t₂g + 0.6·e_g)Δ_o',
    ],
  },
  {
    id: 'chem-organic',
    subject: 'chemistry',
    chapter: 'GOC, Carbonyls & Key Name Reactions',
    weightage: 'High Yield',
    formulas: [
      'Stability Order: +M > Hyperconjugation > +I  (Carbocation & Alkene)',
      'SN1 (3° > 2° > 1°, racemization)  vs  SN2 (1° > 2° > 3°, inversion)',
      'Aldol Cond: α-H aldehyde/ketone + dil. NaOH → β-hydroxy carbonyl',
      'Cannizzaro: No α-H aldehyde + conc. NaOH → Alcohol + Acid Salt',
      'Reimer-Tiemann: Phenol + CHCl₃ + KOH → Salicylaldehyde',
    ],
  },
  {
    id: 'math-calculus',
    subject: 'maths',
    chapter: 'Limits, Differentiation & Integration',
    weightage: 'High Yield',
    formulas: [
      'Leibniz Rule: d/dx ∫[g(x) to h(x)] f(t)dt = f(h(x))h′(x) - f(g(x))g′(x)',
      'King Property: ∫[a to b] f(x)dx = ∫[a to b] f(a+b-x)dx',
      '∫ e^x [f(x) + f′(x)] dx = e^x · f(x) + C',
      'Linear Diff Eqn: dy/dx + Py = Q  ⇒  IF = e^(∫P dx)',
      'Standard Limit: lim(x→0) (1 + x)^(1/x) = e',
    ],
  },
  {
    id: 'math-conics',
    subject: 'maths',
    chapter: 'Straight Lines, Circles & Conic Sections',
    weightage: 'High Yield',
    formulas: [
      'Parabola y² = 4ax: Focus (a,0), Tangent y = mx + a/m',
      'Ellipse x²/a² + y²/b² = 1: e = √(1 - b²/a²), LR = 2b²/a',
      'Hyperbola x²/a² - y²/b² = 1: e = √(1 + b²/a²), Tangent y = mx ± √(a²m² - b²)',
      'Pair of Tangents: T² = S · S₁',
      'Distance Point to Line: |ax₁ + by₁ + c| / √(a² + b²)',
    ],
  },
  {
    id: 'math-algebra-vectors',
    subject: 'maths',
    chapter: 'Vectors, 3D Geometry, Matrices & Prob',
    weightage: 'High Yield',
    formulas: [
      'Shortest Distance Skew Lines: |(a₂ - a₁)·(b₁ × b₂)| / |b₁ × b₂|',
      'Vector Triple Product: a × (b × c) = (a·c)b - (a·b)c',
      'Matrix Adjoint: A · adj(A) = |A|I   |   |adj(A)| = |A|^(n-1)',
      'Bayes Theorem: P(E_i|A) = P(E_i)P(A|E_i) / Σ P(E_j)P(A|E_j)',
      'Binomial Variance: μ = np,  σ² = npq',
    ],
  },
  {
    id: 'const-si',
    subject: 'constants',
    chapter: 'JEE Exam SI Constants Quick Card',
    weightage: 'Essential',
    formulas: [
      'Planck Constant h = 6.626 × 10⁻³⁴ J·s   (hc ≈ 12400 eV·Å)',
      'Speed of Light c = 3 × 10⁸ m/s   |   e = 1.602 × 10⁻¹⁹ C',
      'Gas Constant R = 8.314 J/(mol·K) = 0.0821 L·atm/(mol·K) ≈ 2 cal/(mol·K)',
      'Avogadro N_A = 6.022 × 10²³ mol⁻¹   |   F = 96485 C/mol',
      'Coulomb k = 9×10⁹ N·m²/C²   |   ε₀ = 8.85×10⁻¹² C²/(N·m²)',
      'Boltzmann k_B = 1.38×10⁻²³ J/K   |   G = 6.67×10⁻¹¹ N·m²/kg²',
    ],
  },
];

export function computeJeeScore(score: JeeScoreState): {
  marks: number;
  attempted: number;
  accuracyPct: number;
} {
  const attempted = score.correct + score.wrong;
  const marks = score.correct * 4 - score.wrong;
  const accuracyPct = attempted > 0 ? Math.round((score.correct / attempted) * 100) : 0;
  return { marks, attempted, accuracyPct };
}

export function formatExamClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function filterJeeFormulaCards(
  query: string,
  subject: JeeSubject | 'all'
): JeeFormulaCard[] {
  const q = query.trim().toLowerCase();
  return JEE_FORMULA_BANK.filter((card) => {
    if (subject !== 'all' && card.subject !== subject) return false;
    if (!q) return true;
    if (card.chapter.toLowerCase().includes(q)) return true;
    return card.formulas.some((f) => f.toLowerCase().includes(q));
  });
}

export function formatJeeFormulaCardForPage(card: JeeFormulaCard): string {
  return `${card.chapter}\n${card.formulas.map((f, i) => `${i + 1}. ${f}`).join('\n')}`;
}
