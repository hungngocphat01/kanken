import type { Task } from "./study";

export type Stroke = {
  points: [number, number, number, number][];
  pen: boolean;
};

// Keep raw pointer samples outside Svelte's reactive state.
export class Attempt {
  ink: Stroke[][];
  order = $state<number[]>([]);
  revealed = $state(false);
  answers = $state<boolean[]>([]);
  constructor(task: Task) {
    this.ink = task.ids.map(() => []);
  }
}
