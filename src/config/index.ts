import path from "node:path";

export interface AppConfig {
  readonly puzzlesDir: string;
  readonly databasePath: string;
  readonly photosDir: string | null;
}

export function loadConfig(env: Record<string, string | undefined> = process.env, cwd = process.cwd()): AppConfig {
  return {
    get puzzlesDir() {
      return path.resolve(cwd, env.PUZZLES_DIR || "data/puzzles");
    },
    get databasePath() {
      return path.resolve(cwd, env.DATABASE_PATH || "data/progress.db");
    },
    get photosDir() {
      return env.PHOTOS_DIR ? path.resolve(cwd, env.PHOTOS_DIR) : null;
    },
  };
}
