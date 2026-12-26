import { useEffect, useState } from "react";
import api from "../services/api";

export default function InningsSummary() {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const response = await api.get("/matches/demo/summary");
        if (active) setSummary(response.data.summary);
      } catch (error) {
        console.error("Summary error:", error);
      }
    };

    load();
    const interval = setInterval(load, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (!summary) return null;

  return (
    <section aria-live="polite" className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-5">
      <h3 className="font-semibold">
        Innings {summary.innings} summary · Match {summary.cycle_number}
      </h3>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-gray-200">
        {summary.highlights.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
