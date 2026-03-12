#!/usr/bin/env bun
import { run } from "../src/index.ts";

run(process.argv).catch((err) => {
  console.error(err);
  process.exit(1);
});
