// Times how long it takes to produce one accepted puzzle per tier, to decide whether
// on-the-fly generation is viable or puzzles should be pre-baked.

import { generateGraded } from "./generatePuzzles.mjs";

const samples = Number(process.argv[2] ?? 5);

for (const name of ["easy", "medium", "hard", "expert"]) {
  const times = [];
  let attempts = 0;
  for (let n = 0; n < samples; n++) {
    const start = performance.now();
    const result = generateGraded(name, Math.random);
    times.push(performance.now() - start);
    attempts += result.attempts;
  }
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(
    `${name.padEnd(7)} mean ${mean.toFixed(0).padStart(6)} ms   median ${times[Math.floor(times.length / 2)].toFixed(0).padStart(6)} ms   worst ${times.at(-1).toFixed(0).padStart(6)} ms   ${(attempts / samples).toFixed(1)} attempts/puzzle`,
  );
}
