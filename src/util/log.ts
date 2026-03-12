import chalk from "chalk";

export function success(msg: string): void {
  console.log(chalk.green("✔") + " " + msg);
}

export function info(msg: string): void {
  console.log(chalk.blue("ℹ") + " " + msg);
}

export function warn(msg: string): void {
  console.log(chalk.yellow("⚠") + " " + msg);
}

export function error(msg: string): void {
  console.log(chalk.red("✖") + " " + msg);
}

export function dim(msg: string): string {
  return chalk.dim(msg);
}

export function bold(msg: string): string {
  return chalk.bold(msg);
}

export function heading(msg: string): void {
  console.log();
  console.log(chalk.bold.underline(msg));
  console.log();
}

export function table(rows: [string, string][], indent = 2): void {
  const maxKey = Math.max(...rows.map(([k]) => k.length));
  for (const [key, value] of rows) {
    console.log(" ".repeat(indent) + chalk.cyan(key.padEnd(maxKey + 2)) + value);
  }
}

export function bullet(msg: string, indent = 2): void {
  console.log(" ".repeat(indent) + chalk.dim("•") + " " + msg);
}
