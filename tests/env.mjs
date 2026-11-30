import { readFileSync, existsSync } from "node:fs";

/** Reads .env.local and .env.test.local into one object for the test scripts. */
export function loadEnv() {
  const env = { ...process.env };
  for (const file of [".env.local", ".env.test.local"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (match) env[match[1]] = match[2];
    }
  }
  if (!env.DEMO_PASSWORD) throw new Error("Set DEMO_PASSWORD in .env.test.local");
  return env;
}
