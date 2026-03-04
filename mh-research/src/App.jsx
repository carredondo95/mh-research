import { useState } from "react";
import { supabase } from "./supabase.js";

const PHQ9_DEMO = [
  "Poco interés o placer en hacer las cosas",
  "Sentirse decaído/a, deprimido/a o sin esperanza",
];

const GAD7_DEMO = [
  "Sentirse nervioso/a, ansioso/a o con los nervios de punta",
  "No poder dejar de preocuparse o no poder controlar la preocupación",
];

const LIKERT = [
  { label: "Para nada", value: 0 },
  { label: "Varios días", value: 1 },
  { label: "Más de la mitad", value: 2 },
  { label: "Casi todos los días", value: 3 },
];

const RISK_THRESHOLD = 6;

const C = {
  bg: "#f5f0eb", surface: "#ffffff", border: "#e2d9cf",
  accent: "#2d6a4f", accentLight: "#d8f3dc", accentText: "#1b4332",
  muted: "#8a7968", mutedLight: "#f0ebe4", text: "#2c2416",
  textSoft: "#6b5d4f", risk: "#c1121f", riskLight: "#fff5f5",
  riskBorder: "#ffc9c9", green: "#52b788", yellow: "#e9c46a",
  orange: "#f4a261", red: "#e63946",
};

const S = {
  app: { minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'Georgia', serif", display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 16px 64px" },
  wrap: { width: "100%", maxWidth: "600px" },
  tag: { fontSize: "10px", letterSpacing: "3px", textTransform: "uppercase", color: C.accent, fontFamily: "monospace", marginBottom: "8px" },
  h1: { fontSize: "26px", fontWeight: "bold", color: C.text, marginBottom: "10px", lineHeight: 1.3 },
  sub: { fontSize: "13px", color: C.textSoft, lineHeight: 1.8 },
  card: { background: C.surface, border: "1px solid " + C.border, borderRadius: "14px", padding: "28px", marginBottom: "14px", boxShadow: "0 2px 8px #0000000a" },
  label: { display: "block", fontSize: "11px", color: C.muted, fontFamily: "monospace", letterSpacing: "1px", marginBottom: "6px" },
  input: { width: "100%", padding: "11px 14px", background: C.mutedLight, border: "1px solid " + C.border, borderRadius: "8px", color: C.text, fontSize: "14px", fontFamily: "Georgia, serif", boxSizing: "border-box", outline: "none" },
  sectionLabel: { fontSize: "10px", letterSpacing: "3px", textTransform: "uppercase", color: C.accent, fontFamily: "monospace", marginBottom: "16px", paddingBottom: "10px", borderBottom: "1px solid " + C.border },
  qCard: { background: C.mutedLight, border: "1px solid " + C.border, borderRadius: "8px", padding: "18px", marginBottom: "10px" },
  qText: { fontSize: "14px", color: C.textSoft, marginBottom: "14px", lineHeight: 1.6 },
  grid: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "6px" },
  optBtn: (sel) => ({ padding: "10px 4px", borderRadius: "8px", border: "1px solid", borderColor: sel ? C.accent : C.border, background: sel ? C.accentLight : C.surface, color: sel ? C.accentText : C.muted, cursor: "pointer", fontSize: "10px", textAlign: "center", lineHeight: 1.4, fontFamily: "Georgia, serif", transition: "all 0.15s", fontWeight: sel ? "bold" : "normal" }),
  btn: (disabled) => ({ width: "100%", padding: "14px", background: disabled ? C.border : C.accent, border: "none", borderRadius: "10px", color: disabled ? C.muted : "white", fontSize: "13px", fontFamily: "monospace", letterSpacing: "1px", cursor: disabled ? "not-allowed" : "pointer", fontWeight: "bold", transition: "all 0.2s" }),
  progress: { height: "4px", background: C.border, borderRadius: "2px", marginBottom: "28px", overflow: "hidden" },
  fill: (p) => ({ height: "100%", width: p + "%", background: C.accent, borderRadius: "2px", transition: "width 0.4s ease" }),
};

function scaleColor(score) {
  if (score <= 2) return C.green;
  if (score <= 4) return C.yellow;
  if (score <= 5) return C.orange;
  return C.red;
}
function scaleLevel(score) {
  if (score <= 2) return "Mínimo";
  if (score <= 4) return "Leve";
  if (score <= 5) return "Moderado";
  return "Alto";
}

function QuestionBlock({ questions, answers, setAnswers, sectionLabel }) {
  return (
    <div style={S.card}>
      <div style={S.sectionLabel}>{sectionLabel}</div>
      {questions.map((q, i) => (
        <div key={i} style={S.qCard}>
          <div style={S.qText}>
            <span style={{ color: C.accent, fontFamily: "monospace", marginRight: "6px" }}>{i + 1}.</span>{q}
          </div>
          <div style={S.grid}>
            {LIKERT.map(opt => (
              <button key={opt.value} style={S.optBtn(answers[i] === opt.value)}
                onClick={() => { const n = [...answers]; n[i] = opt.value; setAnswers(n); }}>
                <div style={{ fontWeight: "bold", fontSize: "14px", marginBottom: "2px" }}>{opt.value}</div>
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [step, setStep] = useState("intro");
  const [age, setAge] = useState("");
  const [phq, setPhq] = useState([null, null]);
  const [gad, setGad] = useState([null, null]);
  const [saved, setSaved] = useState(null); // null=pending, true=ok, false=error

  const allAnswered = phq.every(v => v !== null) && gad.every(v => v !== null);
  const phqScore = phq.reduce((a, b) => a + (b ?? 0), 0);
  const gadScore = gad.reduce((a, b) => a + (b ?? 0), 0);
  const phqRisk = phqScore >= RISK_THRESHOLD;
  const gadRisk = gadScore >= RISK_THRESHOLD;
  const anyRisk = phqRisk || gadRisk;

  const answered = [...phq, ...gad].filter(v => v !== null).length;
  const progress = step === "form" ? (answered / 4) * 100 : step === "result" ? 100 : 0;

  async function handleSubmit() {
    const entry = {
      age: age || "N/A",
      phq9_q1: phq[0], phq9_q2: phq[1],
      phq9_score: phqScore, phq9_risk: phqRisk,
      gad7_q1: gad[0], gad7_q2: gad[1],
      gad7_score: gadScore, gad7_risk: gadRisk,
    };
    try {
      const { error } = await supabase.from("responses").insert([entry]);
      setSaved(error ? false : true);
    } catch {
      setSaved(false);
    }
    setStep("result");
  }

  function reset() {
    setStep("intro"); setAge("");
    setPhq([null, null]); setGad([null, null]); setSaved(null);
  }

  if (step === "intro") return (
    <div style={S.app}>
      <div style={S.wrap}>
        <div style={S.card}>
          <div style={S.tag}>Demo · Salud Mental</div>
          <div style={S.h1}>Cuestionario de Bienestar</div>
          <p style={S.sub}>
            Responde con sinceridad cómo te has sentido durante las <strong>últimas 2 semanas</strong>.
            Es confidencial y toma menos de 2 minutos.
          </p>
        </div>
        <div style={S.card}>
          <label style={S.label}>Tu edad</label>
          <input style={S.input} value={age} onChange={e => setAge(e.target.value)}
            placeholder="Ej: 28" type="number" min="10" max="99" />
        </div>
        <button style={S.btn(!age)} onClick={() => age && setStep("form")}>COMENZAR →</button>
      </div>
    </div>
  );

  if (step === "form") return (
    <div style={S.app}>
      <div style={S.wrap}>
        <div style={S.progress}><div style={S.fill(progress)} /></div>
        <p style={{ fontSize: "12px", color: C.muted, fontFamily: "monospace", marginBottom: "20px", textAlign: "center" }}>
          Durante las últimas 2 semanas, ¿con qué frecuencia te ha molestado lo siguiente?
        </p>
        <QuestionBlock questions={PHQ9_DEMO} answers={phq} setAnswers={setPhq} sectionLabel="PHQ-9 · Depresión" />
        <QuestionBlock questions={GAD7_DEMO} answers={gad} setAnswers={setGad} sectionLabel="GAD-7 · Ansiedad" />
        <button style={S.btn(!allAnswered)} onClick={() => allAnswered && handleSubmit()}>
          ENVIAR Y VER RESULTADOS →
        </button>
        {!allAnswered && (
          <p style={{ textAlign: "center", fontSize: "11px", color: C.muted, marginTop: "10px", fontFamily: "monospace" }}>
            Responde todas las preguntas para continuar.
          </p>
        )}
      </div>
    </div>
  );

  if (step === "result") return (
    <div style={S.app}>
      <div style={S.wrap}>
        <div style={S.progress}><div style={S.fill(100)} /></div>

        {anyRisk ? (
          <div style={{ background: C.riskLight, border: "2px solid " + C.riskBorder, borderRadius: "14px", padding: "28px", marginBottom: "14px", textAlign: "center" }}>
            <div style={{ fontSize: "38px", marginBottom: "10px" }}>🧠</div>
            <div style={{ fontSize: "22px", fontWeight: "bold", color: C.risk, marginBottom: "12px" }}>Ve a terapia</div>
            <div style={{ fontSize: "14px", color: "#7b1c1c", lineHeight: 1.8, marginBottom: "16px" }}>
              Tus respuestas indican que podrías beneficiarte de apoyo psicológico profesional.
              Hablar con un especialista puede marcar una gran diferencia en tu bienestar.
              <br /><strong>No tienes que atravesar esto solo/a.</strong>
            </div>
            <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap", marginBottom: "16px" }}>
              {phqRisk && <span style={{ background: "#ffe5e5", color: C.risk, border: "1px solid " + C.riskBorder, borderRadius: "6px", padding: "4px 14px", fontSize: "12px", fontFamily: "monospace" }}>⚠ PHQ-9 elevado</span>}
              {gadRisk && <span style={{ background: "#ffe5e5", color: C.risk, border: "1px solid " + C.riskBorder, borderRadius: "6px", padding: "4px 14px", fontSize: "12px", fontFamily: "monospace" }}>⚠ GAD-7 elevado</span>}
            </div>
            <div style={{ borderTop: "1px solid " + C.riskBorder, paddingTop: "16px", fontSize: "13px", color: "#7b1c1c", lineHeight: 2, fontFamily: "monospace" }}>
              📞 Línea de crisis (RD): <strong>809-200-0911</strong><br />
              📞 SERSAME: <strong>809-788-4141</strong>
            </div>
          </div>
        ) : (
          <div style={{ background: C.accentLight, border: "1px solid #95d5b2", borderRadius: "14px", padding: "24px", marginBottom: "14px", textAlign: "center" }}>
            <div style={{ fontSize: "32px", marginBottom: "8px" }}>🌿</div>
            <div style={{ fontSize: "18px", fontWeight: "bold", color: C.accentText, marginBottom: "6px" }}>Tus resultados lucen bien</div>
            <div style={{ fontSize: "13px", color: C.accentText, lineHeight: 1.7 }}>
              No se detectaron señales de alerta por el momento. Recuerda cuidar tu bienestar emocional día a día.
            </div>
          </div>
        )}

        <div style={S.card}>
          <div style={S.tag}>Puntajes</div>
          <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
            {[
              { label: "PHQ-9 · Depresión", score: phqScore },
              { label: "GAD-7 · Ansiedad", score: gadScore },
            ].map(({ label, score }) => (
              <div key={label} style={{ background: scaleColor(score) + "18", border: "1px solid " + scaleColor(score) + "50", borderRadius: "10px", padding: "16px", flex: 1, textAlign: "center" }}>
                <div style={{ fontSize: "10px", color: C.muted, fontFamily: "monospace", letterSpacing: "1px", marginBottom: "4px" }}>{label}</div>
                <div style={{ fontSize: "36px", fontWeight: "bold", color: scaleColor(score), lineHeight: 1, marginBottom: "2px" }}>{score}</div>
                <div style={{ fontSize: "13px", fontWeight: "bold", color: scaleColor(score) }}>{scaleLevel(score)}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ ...S.card, fontSize: "11px", color: C.muted, lineHeight: 1.9, fontFamily: "monospace" }}>
          {saved === true && "✓ Respuestas guardadas correctamente."}
          {saved === false && "⚠ No se pudieron guardar las respuestas."}
          {saved === null && "..."}<br />
          Estos resultados son orientativos y no constituyen un diagnóstico clínico.
        </div>

        <button style={S.btn(false)} onClick={reset}>NUEVA RESPUESTA</button>
      </div>
    </div>
  );
}
