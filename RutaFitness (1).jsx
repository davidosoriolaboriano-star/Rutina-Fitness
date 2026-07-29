import React, { useState, useMemo } from "react";
import {
  Flame,
  Ruler,
  CalendarDays,
  UtensilsCrossed,
  Info,
  Dumbbell,
  Activity,
  Droplet,
  Timer,
  Footprints,
  Music,
  BedDouble,
} from "lucide-react";

const PACE_OPTIONS = [
  { id: 0.25, label: "Suave", sub: "0.25 kg / sem" },
  { id: 0.5, label: "Recomendado", sub: "0.5 kg / sem" },
  { id: 0.75, label: "Firme", sub: "0.75 kg / sem" },
  { id: 1, label: "Máximo", sub: "1.0 kg / sem" },
];

const MEALS = [
  { key: "desayuno", label: "Desayuno", share: 0.48 },
  { key: "almuerzo", label: "Almuerzo", share: 0.34 },
  { key: "cena", label: "Cena", share: 0.18 },
];

// gender-specific relationship between cm de cintura, kg y semanas (fórmula "David")
const WAIST_RATIO = {
  hombre: { kgPerCm: 0.2 },
  mujer: { kgPerCm: 0.155 },
};
const KCAL_PER_KG = 7000; // 0.5 kg ≈ 3500 kcal
const NEAT_FACTOR = 1.2; // gasto base por moverte en tu día a día, sin contar el ejercicio que registras

// MET aproximados (Compendio de Actividades Físicas) para estimar kcal quemadas: MET x kg x horas
const MET = {
  run: 7, // caminadora / trote
  weights: 5, // pesas
  dance: 5.5, // baile
};

// alimentos de referencia (macros aproximados por 100 g, o por unidad)
const FOOD_DB = {
  huevo: { label: "Huevo entero", protPerUnit: 6 },
  avena: { label: "Avena en hojuelas", carbPer100: 67 },
  pollo: { label: "Pechuga de pollo cocida", protPer100: 31 },
  arroz: { label: "Arroz blanco cocido", carbPer100: 28 },
  pescado: { label: "Filete de pescado blanco", protPer100: 23 },
  camote: { label: "Camote / papa cocida", carbPer100: 20 },
};

function round(n, d = 0) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export default function RutaFitness() {
  const [gender, setGender] = useState("hombre");
  const [weight, setWeight] = useState(68);
  const [height, setHeight] = useState(169);
  const [age, setAge] = useState(29);
  const [waistGoal, setWaistGoal] = useState(10);
  const [pace, setPace] = useState(0.5);

  const [runMin, setRunMin] = useState(30);
  const [weightsMin, setWeightsMin] = useState(20);
  const [danceMin, setDanceMin] = useState(0);

  const restDay = () => {
    setRunMin(0);
    setWeightsMin(0);
    setDanceMin(0);
  };

  const data = useMemo(() => {
    const w = Number(weight) || 0;
    const h = Number(height) || 0;
    const a = Number(age) || 0;
    const rMin = Number(runMin) || 0;
    const wMin = Number(weightsMin) || 0;
    const dMin = Number(danceMin) || 0;

    const bmr =
      gender === "hombre"
        ? 66 + 13.7 * w + 5 * h - 6.75 * a
        : 655 + 9.6 * w + 1.8 * h - 4.7 * a;

    // kcal quemadas en tus actividades de hoy: MET x peso(kg) x horas
    const runKcal = MET.run * w * (rMin / 60);
    const weightsKcal = MET.weights * w * (wMin / 60);
    const danceKcal = MET.dance * w * (dMin / 60);
    const exerciseKcal = runKcal + weightsKcal + danceKcal;
    const totalExerciseMinutes = rMin + wMin + dMin;

    const neat = bmr * NEAT_FACTOR; // gasto base del día, aunque no entrenes
    const tdee = neat + exerciseKcal;

    // objetivo de cintura
    const ratio = WAIST_RATIO[gender].kgPerCm;
    const kgToLose = waistGoal * ratio;
    const totalDeficitNeeded = kgToLose * KCAL_PER_KG;

    // ritmo elegido -> déficit diario, nunca por debajo del TMB
    const weeklyDeficitTarget = pace * KCAL_PER_KG;
    const rawDailyDeficit = weeklyDeficitTarget / 7;
    let dailyTarget = tdee - rawDailyDeficit;
    let cappedAtBmr = false;
    if (dailyTarget < bmr) {
      dailyTarget = bmr;
      cappedAtBmr = true;
    }
    const actualDailyDeficit = tdee - dailyTarget;
    const weeksToGoal =
      actualDailyDeficit > 0 ? totalDeficitNeeded / (actualDailyDeficit * 7) : Infinity;
    const kgPerWeekResult = (actualDailyDeficit * 7) / KCAL_PER_KG;

    // macros: proteína y grasa por kg de peso, carbohidrato llena el resto
    const proteinG = 1.75 * w;
    const fatG = 0.65 * w;
    const fixedKcal = proteinG * 4 + fatG * 9;
    const carbsKcal = Math.max(dailyTarget - fixedKcal, 0);
    const carbsG = carbsKcal / 4;

    const meals = MEALS.map((m) => ({
      ...m,
      kcal: dailyTarget * m.share,
      carbs: carbsG * m.share,
      fat: fatG * m.share,
      protein: proteinG * m.share,
    }));

    // agua diaria: base por kg + extra por minutos de ejercicio de hoy
    const baseWaterMl = w * 35;
    const extraWaterMl = (totalExerciseMinutes / 60) * 600;
    const waterLiters = (baseWaterMl + extraWaterMl) / 1000;

    // sugerencias de comida por macro objetivo (aproximado)
    const desayuno = meals[0];
    const almuerzo = meals[1];
    const cena = meals[2];

    const foodPlan = {
      desayuno: {
        protein: `${round(desayuno.protein / FOOD_DB.huevo.protPerUnit)} huevos enteros`,
        carbs: `${round((desayuno.carbs / FOOD_DB.avena.carbPer100) * 100)} g de avena en hojuelas`,
        extra: "+ una fruta y café o infusión sin azúcar",
      },
      almuerzo: {
        protein: `${round((almuerzo.protein / FOOD_DB.pollo.protPer100) * 100)} g de pechuga de pollo`,
        carbs: `${round((almuerzo.carbs / FOOD_DB.arroz.carbPer100) * 100)} g de arroz blanco cocido`,
        extra: "+ verduras o ensalada al gusto (casi sin límite)",
      },
      cena: {
        protein: `${round((cena.protein / FOOD_DB.pescado.protPer100) * 100)} g de pescado o pollo`,
        carbs: `${round((cena.carbs / FOOD_DB.camote.carbPer100) * 100)} g de camote o papa cocida`,
        extra: "+ verduras salteadas o al vapor",
      },
    };

    const fatTipTbsp = round(fatG / 14, 1); // 1 cda aceite de oliva ≈ 14 g de grasa

    return {
      bmr,
      neat,
      tdee,
      runKcal,
      weightsKcal,
      danceKcal,
      exerciseKcal,
      totalExerciseMinutes,
      kgToLose,
      totalDeficitNeeded,
      dailyTarget,
      actualDailyDeficit,
      weeksToGoal,
      kgPerWeekResult,
      cappedAtBmr,
      proteinG,
      fatG,
      carbsG,
      meals,
      waterLiters,
      foodPlan,
      fatTipTbsp,
    };
  }, [gender, weight, height, age, waistGoal, pace, runMin, weightsMin, danceMin]);

  return (
    <div className="rf-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');
        .rf-root {
          --bg: #1F2328;
          --panel: #262B31;
          --panel-2: #2E343B;
          --text: #ECE7DD;
          --muted: #9AA3AB;
          --accent: #FF6A39;
          --accent-2: #64B6AC;
          --danger: #E0785A;
          --border: #3A4048;
          background: var(--bg);
          color: var(--text);
          font-family: 'Inter', sans-serif;
          min-height: 100%;
          padding: 28px 18px 40px;
          border-radius: 12px;
        }
        .rf-root * { box-sizing: border-box; }
        .rf-display { font-family: 'Oswald', sans-serif; letter-spacing: 0.02em; }
        .rf-wrap { max-width: 980px; margin: 0 auto; }
        .rf-header { display: flex; align-items: center; gap: 14px; margin-bottom: 4px; }
        .rf-eyebrow { color: var(--accent); font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; font-weight: 600; }
        .rf-title { font-size: 34px; font-weight: 700; margin: 2px 0 0; }
        .rf-sub { color: var(--muted); font-size: 14px; margin-top: 6px; max-width: 620px; line-height: 1.5; }
        .rf-grid { display: grid; grid-template-columns: 340px 1fr; gap: 20px; margin-top: 26px; }
        @media (max-width: 760px) { .rf-grid { grid-template-columns: 1fr; } }
        .rf-card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 20px; }
        .rf-card + .rf-card { margin-top: 18px; }
        .rf-section-label { display:flex; align-items:center; gap:8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; color: var(--muted); font-weight: 700; margin-bottom: 14px; }
        .rf-field { margin-bottom: 16px; }
        .rf-field label { display:block; font-size: 12px; color: var(--muted); margin-bottom: 6px; font-weight: 600; }
        .rf-field input[type="number"] {
          width: 100%; background: var(--panel-2); border: 1px solid var(--border); border-radius: 7px;
          padding: 9px 10px; color: var(--text); font-size: 15px; font-family: 'Inter', sans-serif;
        }
        .rf-field input[type="number"]:focus, .rf-toggle button:focus-visible, .rf-pill:focus-visible, .rf-rest-btn:focus-visible {
          outline: 2px solid var(--accent-2); outline-offset: 1px;
        }
        .rf-toggle { display: flex; gap: 8px; }
        .rf-toggle button {
          flex: 1; padding: 9px 8px; border-radius: 7px; border: 1px solid var(--border);
          background: var(--panel-2); color: var(--muted); font-size: 13px; font-weight: 600; cursor: pointer;
        }
        .rf-toggle button.active { background: var(--accent); border-color: var(--accent); color: #1F2328; }
        .rf-select-desc { font-size: 11.5px; color: var(--muted); margin-top: 5px; }
        .rf-pace { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
        .rf-pill {
          border: 1px solid var(--border); background: var(--panel-2); border-radius: 7px; padding: 8px 6px;
          text-align: center; cursor: pointer; color: var(--muted);
        }
        .rf-pill.active { border-color: var(--accent-2); background: rgba(100,182,172,0.14); color: var(--text); }
        .rf-pill-label { font-size: 12.5px; font-weight: 700; }
        .rf-pill-sub { font-size: 10.5px; margin-top: 2px; }
        .rf-stat-row { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
        .rf-stat { background: var(--panel-2); border: 1px solid var(--border); border-radius: 8px; padding: 14px 16px; }
        .rf-stat-label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; }
        .rf-stat-value { font-size: 26px; font-weight: 700; margin-top: 4px; }
        .rf-stat-unit { font-size: 13px; color: var(--muted); font-weight: 500; margin-left: 4px; }
        .rf-hero { display: flex; align-items: center; justify-content: space-between; background: linear-gradient(135deg, rgba(255,106,57,0.14), rgba(100,182,172,0.08)); border: 1px solid var(--border); border-radius: 10px; padding: 20px 22px; margin-bottom: 18px; }
        .rf-hero-num { font-size: 44px; font-weight: 700; line-height: 1; }
        .rf-hero-label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.12em; font-weight: 700; margin-bottom: 6px; }
        .rf-hero-desc { font-size: 12.5px; color: var(--muted); margin-top: 8px; max-width: 320px; line-height: 1.5; }
        .rf-table { width: 100%; border-collapse: collapse; margin-top: 6px; }
        .rf-table th { text-align: left; font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; padding: 6px 8px; border-bottom: 1px solid var(--border); }
        .rf-table td { padding: 10px 8px; font-size: 13.5px; border-bottom: 1px solid var(--border); }
        .rf-table tr:last-child td { border-bottom: none; font-weight: 700; }
        .rf-badge { display: inline-flex; align-items: center; gap: 6px; background: rgba(224,120,90,0.15); color: var(--danger); padding: 6px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; margin-top: 12px; }
        .rf-tips { display: flex; gap: 10px; align-items: flex-start; font-size: 13px; color: var(--muted); line-height: 1.55; margin-top: 4px; }
        .rf-tips ul { margin: 6px 0 0; padding-left: 18px; }
        .rf-tips li { margin-bottom: 6px; }
        .rf-foot { font-size: 11.5px; color: var(--muted); margin-top: 22px; text-align: center; line-height: 1.6; }
        .rf-meal-block { border: 1px solid var(--border); border-radius: 8px; padding: 12px 14px; background: var(--panel-2); margin-top: 10px; }
        .rf-meal-block h4 { margin: 0 0 6px; font-size: 13px; font-weight: 700; }
        .rf-meal-block p { margin: 2px 0; font-size: 13px; color: var(--muted); }
        .rf-water-row { display: flex; align-items: center; gap: 16px; }
        .rf-water-num { font-size: 40px; font-weight: 700; font-family: 'Oswald', sans-serif; color: var(--accent-2); }
        .rf-stat-desc { font-size: 11px; color: var(--muted); margin-top: 4px; line-height: 1.4; }
        .rf-flow { display: flex; flex-direction: column; }
        .rf-flow-step { display: flex; gap: 14px; position: relative; padding-bottom: 22px; }
        .rf-flow-step:last-child { padding-bottom: 0; }
        .rf-flow-num {
          width: 26px; height: 26px; border-radius: 50%; background: var(--panel-2); border: 1px solid var(--border);
          display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700;
          color: var(--accent-2); flex-shrink: 0; z-index: 1;
        }
        .rf-flow-step:not(:last-child)::before {
          content: ""; position: absolute; left: 13px; top: 26px; bottom: 0; width: 1px; background: var(--border);
        }
        .rf-flow-body { flex: 1; }
        .rf-flow-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
        .rf-flow-label { font-size: 13.5px; font-weight: 700; }
        .rf-flow-value { font-size: 20px; font-weight: 700; font-family: 'Oswald', sans-serif; white-space: nowrap; }
        .rf-flow-desc { font-size: 12.5px; color: var(--muted); margin-top: 2px; line-height: 1.5; }
        .rf-flow-result {
          margin-top: 4px; background: rgba(100,182,172,0.12); border: 1px solid var(--accent-2); border-radius: 8px;
          padding: 14px 16px;
        }
        .rf-flow-result-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--accent-2); font-weight: 700; margin-bottom: 6px; }
        .rf-flow-result-num { font-size: 26px; font-weight: 700; font-family: 'Oswald', sans-serif; }
        .rf-flow-result-desc { font-size: 12.5px; color: var(--muted); margin-top: 4px; line-height: 1.5; }
        .rf-act-field { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
        .rf-act-icon { width: 34px; height: 34px; border-radius: 8px; background: var(--panel-2); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .rf-act-field label { flex: 1; font-size: 13px; color: var(--text); font-weight: 600; }
        .rf-act-field input { width: 76px; background: var(--panel-2); border: 1px solid var(--border); border-radius: 7px; padding: 8px 8px; color: var(--text); font-size: 14px; text-align: center; font-family: 'Inter', sans-serif; }
        .rf-rest-btn {
          width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 10px;
          border-radius: 7px; border: 1px dashed var(--border); background: transparent; color: var(--muted);
          font-size: 12.5px; font-weight: 600; cursor: pointer; margin-top: 4px;
        }
        .rf-rest-btn:hover { border-color: var(--accent-2); color: var(--text); }
        .rf-burn-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 12px; }
      `}</style>

      <div className="rf-wrap">
        <div className="rf-header">
          <Dumbbell size={26} color="var(--accent)" />
          <div>
            <div className="rf-eyebrow">Calculadora de ruta fitness</div>
            <div className="rf-title rf-display">Tu plan diario, calculado</div>
          </div>
        </div>
        <p className="rf-sub">
          Ingresa tus datos y lo que realmente hiciste hoy (caminadora, pesas, baile). Todo se
          recalcula al instante: calorías, macros, agua y cuántas semanas te faltan para tu meta.
        </p>

        <div className="rf-grid">
          {/* COLUMNA IZQUIERDA: INPUTS */}
          <div>
            <div className="rf-card">
              <div className="rf-section-label"><Activity size={14} /> Tus datos</div>

              <div className="rf-field">
                <label>Sexo</label>
                <div className="rf-toggle">
                  <button
                    className={gender === "hombre" ? "active" : ""}
                    onClick={() => setGender("hombre")}
                  >
                    Hombre
                  </button>
                  <button
                    className={gender === "mujer" ? "active" : ""}
                    onClick={() => setGender("mujer")}
                  >
                    Mujer
                  </button>
                </div>
              </div>

              <div className="rf-field">
                <label>Peso (kg)</label>
                <input
                  type="number"
                  value={weight}
                  min={30}
                  max={250}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>

              <div className="rf-field">
                <label>Altura (cm)</label>
                <input
                  type="number"
                  value={height}
                  min={120}
                  max={230}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </div>

              <div className="rf-field" style={{ marginBottom: 0 }}>
                <label>Edad (años)</label>
                <input
                  type="number"
                  value={age}
                  min={14}
                  max={90}
                  onChange={(e) => setAge(e.target.value)}
                />
              </div>
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><Timer size={14} /> Lo que hiciste hoy</div>

              <div className="rf-act-field">
                <div className="rf-act-icon"><Footprints size={16} color="var(--accent)" /></div>
                <label htmlFor="rf-run">Caminadora / trote (min)</label>
                <input
                  id="rf-run"
                  type="number"
                  min={0}
                  max={240}
                  value={runMin}
                  onChange={(e) => setRunMin(e.target.value)}
                />
              </div>

              <div className="rf-act-field">
                <div className="rf-act-icon"><Dumbbell size={16} color="var(--accent)" /></div>
                <label htmlFor="rf-weights">Pesas (min)</label>
                <input
                  id="rf-weights"
                  type="number"
                  min={0}
                  max={240}
                  value={weightsMin}
                  onChange={(e) => setWeightsMin(e.target.value)}
                />
              </div>

              <div className="rf-act-field" style={{ marginBottom: 4 }}>
                <div className="rf-act-icon"><Music size={16} color="var(--accent)" /></div>
                <label htmlFor="rf-dance">Baile (min)</label>
                <input
                  id="rf-dance"
                  type="number"
                  min={0}
                  max={240}
                  value={danceMin}
                  onChange={(e) => setDanceMin(e.target.value)}
                />
              </div>

              <button className="rf-rest-btn" onClick={restDay}>
                <BedDouble size={14} /> Hoy no hice nada de ejercicio
              </button>
              <div className="rf-select-desc" style={{ marginTop: 8 }}>
                Edítalo cada día: si descansas, pon todo en 0 y tu meta calórica se ajusta sola.
              </div>
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><Ruler size={14} /> Meta de cintura</div>
              <div className="rf-field">
                <label>Cuántos cm quieres bajar</label>
                <input
                  type="number"
                  value={waistGoal}
                  min={0}
                  max={40}
                  onChange={(e) => setWaistGoal(e.target.value)}
                />
              </div>
              <div className="rf-field" style={{ marginBottom: 0 }}>
                <label>Ritmo de pérdida</label>
                <div className="rf-pace">
                  {PACE_OPTIONS.map((p) => (
                    <div
                      key={p.id}
                      tabIndex={0}
                      role="button"
                      className={`rf-pill ${pace === p.id ? "active" : ""}`}
                      onClick={() => setPace(p.id)}
                      onKeyDown={(e) => e.key === "Enter" && setPace(p.id)}
                    >
                      <div className="rf-pill-label">{p.label}</div>
                      <div className="rf-pill-sub">{p.sub}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: RESULTADOS */}
          <div>
            <div className="rf-hero">
              <div>
                <div className="rf-hero-label">Meta calórica diaria</div>
                <div className="rf-hero-num rf-display">
                  {round(data.dailyTarget)} <span style={{ fontSize: 18, color: "var(--muted)" }}>kcal</span>
                </div>
                <div className="rf-hero-desc">
                  Esto es lo que te conviene comer hoy para bajar al ritmo que elegiste, según lo que
                  entrenaste hoy y sin pasar tu metabolismo basal.
                </div>
                {data.cappedAtBmr && (
                  <div className="rf-badge">
                    <Info size={13} /> Ajustado a tu TMB — no bajamos de tu metabolismo basal
                  </div>
                )}
              </div>
              <Flame size={40} color="var(--accent)" />
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><Flame size={14} /> Tu quema de hoy</div>
              <div className="rf-burn-row">
                <div className="rf-stat">
                  <div className="rf-stat-label">Caminadora</div>
                  <div className="rf-stat-value rf-display">{round(data.runKcal)}<span className="rf-stat-unit">kcal</span></div>
                  <div className="rf-stat-desc">{runMin || 0} min</div>
                </div>
                <div className="rf-stat">
                  <div className="rf-stat-label">Pesas</div>
                  <div className="rf-stat-value rf-display">{round(data.weightsKcal)}<span className="rf-stat-unit">kcal</span></div>
                  <div className="rf-stat-desc">{weightsMin || 0} min</div>
                </div>
                <div className="rf-stat">
                  <div className="rf-stat-label">Baile</div>
                  <div className="rf-stat-value rf-display">{round(data.danceKcal)}<span className="rf-stat-unit">kcal</span></div>
                  <div className="rf-stat-desc">{danceMin || 0} min</div>
                </div>
              </div>
              <div className="rf-stat-desc" style={{ fontSize: 12.5 }}>
                {data.totalExerciseMinutes > 0
                  ? `Hoy quemaste ${round(data.exerciseKcal)} kcal extra entrenando (${data.totalExerciseMinutes} min en total), sobre tu gasto base.`
                  : "Hoy no registraste ejercicio — tu meta se calcula solo con tu gasto base del día."}
              </div>
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><Flame size={14} /> Cómo se arma tu balance del día</div>
              <div className="rf-flow">
                <div className="rf-flow-step">
                  <div className="rf-flow-num">1</div>
                  <div className="rf-flow-body">
                    <div className="rf-flow-top">
                      <div className="rf-flow-label">Lo que comes al día</div>
                      <div className="rf-flow-value rf-display">{round(data.dailyTarget)} kcal</div>
                    </div>
                    <div className="rf-flow-desc">Es tu meta calórica: lo que planeas consumir siguiendo este plan.</div>
                  </div>
                </div>
                <div className="rf-flow-step">
                  <div className="rf-flow-num">2</div>
                  <div className="rf-flow-body">
                    <div className="rf-flow-top">
                      <div className="rf-flow-label">Tu cuerpo gasta sin hacer nada</div>
                      <div className="rf-flow-value rf-display">{round(data.bmr)} kcal</div>
                    </div>
                    <div className="rf-flow-desc">Es tu TMB: lo que quemas solo por respirar, hacer digestión y mantenerte con vida, aunque no te muevas.</div>
                  </div>
                </div>
                <div className="rf-flow-step">
                  <div className="rf-flow-num">3</div>
                  <div className="rf-flow-body">
                    <div className="rf-flow-top">
                      <div className="rf-flow-label">Gastas más según lo que hiciste hoy</div>
                      <div className="rf-flow-value rf-display">{round(data.tdee)} kcal</div>
                    </div>
                    <div className="rf-flow-desc">
                      Tu TMB × {NEAT_FACTOR} por moverte en tu día a día ({round(data.neat)} kcal), más lo que quemaste
                      entrenando hoy ({round(data.exerciseKcal)} kcal) = tu gasto total de hoy.
                    </div>
                  </div>
                </div>
                <div className="rf-flow-step">
                  <div className="rf-flow-num">4</div>
                  <div className="rf-flow-body">
                    <div className="rf-flow-result">
                      <div className="rf-flow-result-title">Resultado de hoy</div>
                      <div className="rf-flow-result-num">
                        Gastas {round(data.tdee)} y comes {round(data.dailyTarget)} → déficit de {round(data.actualDailyDeficit)} kcal
                      </div>
                      <div className="rf-flow-result-desc">
                        Ese déficit, sostenido toda la semana ({round(data.actualDailyDeficit * 7)} kcal), equivale a perder
                        aproximadamente <strong style={{ color: "var(--text)" }}>{round(data.kgPerWeekResult, 2)} kg esta semana</strong>.
                        {" "}(cada 0.5 kg de grasa ≈ 3500 kcal). Si hoy descansaste, el déficit baja un poco — es normal, lo importante es el promedio de la semana.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><CalendarDays size={14} /> Tiempo estimado a tu meta</div>
              <div className="rf-stat-row">
                <div className="rf-stat">
                  <div className="rf-stat-label">Peso a perder</div>
                  <div className="rf-stat-value rf-display">{round(data.kgToLose, 1)}<span className="rf-stat-unit">kg</span></div>
                  <div className="rf-stat-desc">Para bajar {waistGoal} cm de cintura, tu cuerpo necesita perder aprox. esta cantidad de grasa.</div>
                </div>
                <div className="rf-stat">
                  <div className="rf-stat-label">Semanas estimadas</div>
                  <div className="rf-stat-value rf-display">
                    {Number.isFinite(data.weeksToGoal) ? round(data.weeksToGoal, 1) : "—"}
                    <span className="rf-stat-unit">sem</span>
                  </div>
                  <div className="rf-stat-desc">Si mantienes un ritmo parecido al de hoy, en este tiempo llegas a tu meta de cintura.</div>
                </div>
              </div>
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><Droplet size={14} /> Agua diaria recomendada</div>
              <div className="rf-water-row">
                <Droplet size={34} color="var(--accent-2)" />
                <div>
                  <span className="rf-water-num">{round(data.waterLiters, 1)}</span>
                  <span style={{ fontSize: 14, color: "var(--muted)", marginLeft: 6 }}>litros / día</span>
                </div>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 10, lineHeight: 1.5 }}>
                Calculado con ~35 ml por kg de peso, más un extra según los minutos que entrenaste hoy.
                Repártela durante el día; si hace mucho calor o sudas más, súmale un poco más.
              </p>
            </div>

            <div className="rf-card">
              <div className="rf-section-label"><UtensilsCrossed size={14} /> Ruta de comidas del día</div>
              <table className="rf-table">
                <thead>
                  <tr>
                    <th>Comida</th>
                    <th>Kcal</th>
                    <th>Carbs (g)</th>
                    <th>Grasa (g)</th>
                    <th>Proteína (g)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.meals.map((m) => (
                    <tr key={m.key}>
                      <td>{m.label}</td>
                      <td>{round(m.kcal)}</td>
                      <td>{round(m.carbs)}</td>
                      <td>{round(m.fat)}</td>
                      <td>{round(m.protein)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>Total</td>
                    <td>{round(data.dailyTarget)}</td>
                    <td>{round(data.carbsG)}</td>
                    <td>{round(data.fatG)}</td>
                    <td>{round(data.proteinG)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="rf-meal-block">
                <h4>Desayuno — ejemplo</h4>
                <p>{data.foodPlan.desayuno.protein}</p>
                <p>{data.foodPlan.desayuno.carbs}</p>
                <p>{data.foodPlan.desayuno.extra}</p>
              </div>
              <div className="rf-meal-block">
                <h4>Almuerzo — ejemplo</h4>
                <p>{data.foodPlan.almuerzo.protein}</p>
                <p>{data.foodPlan.almuerzo.carbs}</p>
                <p>{data.foodPlan.almuerzo.extra}</p>
              </div>
              <div className="rf-meal-block">
                <h4>Cena — ejemplo</h4>
                <p>{data.foodPlan.cena.protein}</p>
                <p>{data.foodPlan.cena.carbs}</p>
                <p>{data.foodPlan.cena.extra}</p>
              </div>
              <div className="rf-meal-block">
                <h4>Grasas del día</h4>
                <p>≈ {data.fatTipTbsp} cucharadas de aceite de oliva (o su equivalente en palta, frutos secos o el aceite propio de tus alimentos)</p>
              </div>

              <div className="rf-tips">
                <Info size={15} style={{ marginTop: 2, flexShrink: 0 }} />
                <div>
                  Ideas para llegar a estos números sin pasar hambre:
                  <ul>
                    <li>Las cantidades de alimentos son aproximadas; usa una app como FatSecret para ajustar porciones reales.</li>
                    <li>Cambia parte del carbohidrato por verduras y frutos secos con fibra, que llenan más por menos calorías.</li>
                    <li>Puedes rotar las fuentes de proteína y carbohidrato (huevo, pollo, pescado, legumbres, quinua, avena) manteniendo cantidades similares.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rf-foot">
          Cálculos basados en Harris-Benedict, el gasto por MET de cada actividad (caminadora, pesas, baile)
          y estimaciones estándar de hidratación. Esta es una guía general, no un plan médico o nutricional
          personalizado — para condiciones de salud específicas, consulta con un profesional.
        </div>
      </div>
    </div>
  );
}
